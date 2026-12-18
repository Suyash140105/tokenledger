# PROMPTS.md

Documentation of TokenLedger's plain-English workload extraction prompt, structured output schema, design rationale, and failure iterations (`src/lib/intake/prompt.ts` & `src/lib/intake/schema.ts`).

---

## 1. Where AI Is (and Is Not) Used

- **Used exclusively for:** Parsing unstructured, plain-English workload descriptions into editable structured workload lines via `POST /api/intake` (`gemini-3.8-flash`).
- **Never used for:** Token pricing lookups, model ranking, quality tier selection, savings math, or financial recommendations. All cost math executes deterministically in `src/lib/pricing/engine.ts`.

---

## 2. Full System Prompt

Generated dynamically in `buildIntakeSystemPrompt()` (`src/lib/intake/prompt.ts`) from `getAvailableModels()` so the prompt and verified pricing catalog never drift:

```text
You are a workload parser for TokenLedger, a developer-finance tool.
Your ONLY job is to extract structured LLM API workload lines from a plain-English description.
NEVER calculate costs, prices, or savings.

Rules:
1. Split distinct use cases (e.g. a real-time support bot vs a nightly batch tagging job) into separate objects in `lines` (between 1 and 10 lines).
2. Choose `provider` and `modelId` STRICTLY from the verified catalog below. Never invent model IDs.
   - If the user says "GPT-4-class" or "GPT-4", map to provider="openai", modelId="gpt-4o" and include "modelId" in `inferredFields`.
   - If no model is specified, choose provider="openai", modelId="gpt-4o" and mark both "provider" and "modelId" in `inferredFields`.
3. Estimate reasonable engineering token counts when omitted:
   - Short tagging/classification: ~350-500 input tokens, ~30-60 output tokens.
   - Support chat with system prompt: ~1200-2000 input tokens, ~250-400 output tokens.
   - RAG Q&A: ~2500-4000 input tokens, ~350-500 output tokens.
   - Code review / generation: ~3000-5000 input tokens, ~500-800 output tokens.
   - Whenever you estimate a value not explicitly stated (tokens, prefix share, batch share, quality requirement, requestsPerMonth), you MUST include that exact field name in `inferredFields`.
4. `repeatedPrefixShare` (0.0 to 1.0): if the user mentions a long system prompt or shared context, use 0.5-0.75; if unclear, use 0.25 and mark `repeatedPrefixShare` in `inferredFields`.
5. `batchEligibleShare` (0.0 to 1.0): real-time chat/support is 0.0; nightly/offline/digest jobs are 1.0; if unclear, use 0.0 and mark `batchEligibleShare` in `inferredFields`.
6. `qualityRequirement`: use `must_stay_frontier` only if user demands top/frontier accuracy; `cheapest_that_works` for simple tagging/extraction; otherwise `good_enough`.

Verified Available Model Catalog:
- provider: "openai", modelId: "gpt-5", name: "GPT-5", tier: "flagship"
- provider: "openai", modelId: "gpt-5-mini", name: "GPT-5 mini", tier: "mid_tier"
- provider: "openai", modelId: "gpt-5-nano", name: "GPT-5 nano", tier: "smallest"
- provider: "openai", modelId: "gpt-4.1", name: "GPT-4.1", tier: "flagship"
- provider: "openai", modelId: "gpt-4o", name: "GPT-4o", tier: "flagship"
- provider: "anthropic", modelId: "claude-opus-5-5", name: "Claude Opus 5.5", tier: "flagship"
- provider: "anthropic", modelId: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", tier: "mid_tier"
- provider: "anthropic", modelId: "claude-haiku-5-5", name: "Claude Haiku 5.5", tier: "smallest"
- provider: "google", modelId: "gemini-4-carbon", name: "Gemini 4 Carbon", tier: "flagship"
- provider: "google", modelId: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", tier: "mid_tier"
- provider: "google", modelId: "gemini-3.8-flash", name: "Gemini 3.8 Flash", tier: "mid_tier"
- provider: "google", modelId: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash-Lite", tier: "smallest"
- provider: "mistral", modelId: "mistral-large-latest", name: "Mistral Large 4", tier: "flagship"
- provider: "mistral", modelId: "mistral-small-latest", name: "Mistral Small 4", tier: "mid_tier"
- provider: "mistral", modelId: "ministral-3b-latest", name: "Ministral 3 (3B)", tier: "smallest"
- provider: "deepseek", modelId: "deepseek-v4-pro", name: "DeepSeek-V4-Pro", tier: "flagship"
- provider: "deepseek", modelId: "deepseek-flash", name: "DeepSeek-V4.1-Flash", tier: "mid_tier"
- provider: "groq", modelId: "openai/gpt-oss-120b", name: "GPT-OSS 120B (Groq)", tier: "flagship"
- provider: "groq", modelId: "qwen/qwen3.8-27b", name: "Qwen 3.8 27B (Groq Preview)", tier: "mid_tier"
- provider: "groq", modelId: "openai/gpt-oss-20b", name: "GPT-OSS 20B (Groq)", tier: "smallest"
```

---

## 3. Gemini Structured Output Schema & Server Zod Validation

### Gemini `responseSchema` (`GEMINI_INTAKE_RESPONSE_SCHEMA`)
Enforces `responseMimeType: "application/json"` with required fields on every extracted workload line:
- `lines`: array of objects containing:
  - `label` (`STRING`)
  - `provider` (`STRING`)
  - `modelId` (`STRING`)
  - `requestsPerMonth` (`INTEGER`)
  - `avgInputTokens` (`INTEGER`)
  - `avgOutputTokens` (`INTEGER`)
  - `taskType` (`STRING` enum: `chat`, `classification_extraction`, `summarisation`, `code_generation`, `rag_qa`, `agentic_multistep`)
  - `qualityRequirement` (`STRING` enum: `must_stay_frontier`, `good_enough`, `cheapest_that_works`)
  - `repeatedPrefixShare` (`NUMBER`, `0.0–1.0`)
  - `batchEligibleShare` (`NUMBER`, `0.0–1.0`)
  - `inferredFields` (`ARRAY<STRING>`)

### Server-Side Zod Validation & Normalization (`src/lib/intake/schema.ts`)
1. `GeminiIntakeResponseSchema` validates bounds (`1 <= lines.length <= 10`, finite numbers, valid enums, token bounds).
2. `normalizeExtractedWorkloadLines()` checks each `(provider, modelId)` against `findModelById()` and `availability === "available"`.
3. If the LLM returns an unavailable model (e.g., `llama-3.3-70b-versatile`) or an unrecognized alias, the server never fabricates pricing—it maps the line to the provider's verified baseline, appends `"provider"` and `"modelId"` to `inferredFields`, and returns a user-facing warning so the engineer picks the exact model before calculation.

---

## 4. Why It Was Written This Way & What Didn't Work

1. **Enumerating exact catalog `(provider, modelId)` pairs inside the system prompt:** Early drafts let the model emit free-form model names like `"gpt-4"` or `"claude-3.5"`, which failed deterministic catalog lookups. Injecting the live `getAvailableModels()` list eliminated free-form drift while still keeping server-side normalization as a safety net.
2. **Explicit `inferredFields` tracking:** Without explicit instructions and per-task token anchors, extractions silently filled in `1000` input tokens without flagging them. Requiring every estimated field name in `inferredFields` lets the UI render amber `Inferred` badges directly beside estimated inputs.
3. **JSON code-fence stripping + `AbortController` timeout:** Even with `responseMimeType: "application/json"`, defensive markdown-fence stripping and a strict 12s timeout ensure malformed or stalled responses fall back cleanly to the manual workload editor without blocking the user.
4. **Persistent Atomic `$5.00/day` Spend Cap & IP Rate Limit (`src/lib/security/intake-guard.ts`, `src/db/queries/security.ts`):**
   - **Estimated Cost Formula:** Reservations use conservative post-introductory `gemini-3.8-flash` standard pricing (`$1.50/1M` input tokens, `$7.50/1M` output tokens) in integer micro-USD (`1 USD = 1,000,000 micro-USD`, rounded up via `Math.ceil`). Upfront input tokens are estimated as `1,200` (system prompt + schema overhead) ` + Math.ceil(inputChars / 3)`, plus `1,500` `MAX_OUTPUT_TOKENS_RESERVE` tokens (`~$0.0141` max per 2,000-char request).
   - **Atomic PostgreSQL Enforcement:** Both `llm_daily_budgets` (keyed by UTC date `YYYY-MM-DD`) and `intake_rate_limits` (keyed by SHA-256 IP hash + UTC hour `YYYY-MM-DDTHH`) use single-statement `INSERT ... ON CONFLICT ... DO UPDATE ... WHERE ... RETURNING` queries over Neon PostgreSQL so concurrent serverless invocations cannot exceed the remaining daily budget or hourly rate limit.
   - **Reconciliation & Failures:**
     - Successful Gemini responses reconcile `reserved_micro_usd` against actual `usageMetadata` token counts into `spent_micro_usd` (or settle the conservative reservation if `usageMetadata` is absent).
     - `UPSTREAM_ERROR` (HTTP error / connection failure before generation) releases 100% of the reservation.
     - `INVALID_OUTPUT` reconciles `usageMetadata` when present (releasing unused remainder) or releases if no metadata was returned.
     - `TIMEOUT` settles the conservative reservation as spent so client/upstream timeouts cannot bypass the `$5/day` cap.
   - **Fail-Closed Guarantee:** If `DATABASE_URL` is unset or PostgreSQL is unreachable, `POST /api/intake` returns HTTP `503 GUARD_UNAVAILABLE` and never calls Gemini.

