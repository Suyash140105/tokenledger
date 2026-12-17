# MODEL_TIERS.md

Quality tier placements per task type used by TokenLedger (`src/lib/pricing/quality-tiers.ts`). Recommendations only consider models whose verified task tier meets or exceeds the user's selected quality requirement (`must_stay_frontier` ≥ 3, `good_enough` ≥ 2, `cheapest_that_works` ≥ 1).

---

## Tier Definitions

- **Tier 3 — Frontier (`must_stay_frontier`)**: Top composite reasoning, coding, and long-horizon agent performance on public leaderboards.
- **Tier 2 — Strong (`good_enough`)**: High-efficiency production models balancing speed, accuracy, and tool reliability.
- **Tier 1 — Economy (`cheapest_that_works`)**: Lowest-cost compact models suitable for bounded extraction, short summaries, simple Q&A, or easy-request routing.

---

## Public Benchmark & Documentation Sources

1. **Artificial Analysis Intelligence Index** — https://artificialanalysis.ai/ (composite reasoning, coding, and scientific evaluations)
2. **SWE-bench Verified** — https://www.swebench.com/ (real-world multi-file software engineering issue resolution)
3. **LiveCodeBench** — https://livecodebench.github.io/ (contamination-free algorithmic coding problems)
4. **Chatbot Arena / LMSYS Text Arena** — https://arena.ai/ (blind human preference Elo for chat & instruction following)
5. **Official Provider Model Docs**:
   - OpenAI Models: https://platform.openai.com/docs/models
   - Anthropic Claude Overview: https://platform.claude.com/docs/en/about-claude/models/overview
   - Google Gemini Models: https://ai.google.dev/gemini-api/docs/models
   - Mistral Models: https://docs.mistral.ai/getting-started/models/models_overview/
   - DeepSeek API Models: https://api-docs.deepseek.com/
   - Groq Supported Models: https://console.groq.com/docs/models

---

## Quality Tiers by Task Type

### 1. Chat (`chat`)
- **Frontier (Tier 3):** `claude-opus-5-5`, `gemini-4-carbon`, `gpt-5`, `gpt-4.1`, `deepseek-v4-pro` (top LMSYS Arena & Artificial Analysis composite tiers)
- **Strong (Tier 2):** `claude-sonnet-5-5`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `gpt-5-mini`, `gpt-4o`, `mistral-large-latest`, `deepseek-flash`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`
- **Economy (Tier 1):** `mistral-small-latest`, `gpt-5-nano`, `claude-haiku-5-5`, `gemini-2.5-flash-lite`, `openai/gpt-oss-20b`, `ministral-3b-latest`

### 2. Classification & Extraction (`classification_extraction`)
- **Frontier (Tier 3):** `claude-opus-5-5`, `gemini-4-carbon`, `gpt-5`, `gpt-4.1`, `deepseek-v4-pro`, `mistral-large-latest`
- **Strong (Tier 2):** `claude-sonnet-5-5`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `gpt-5-mini`, `gpt-4o`, `deepseek-flash`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `mistral-small-latest`
- **Economy (Tier 1):** `gpt-5-nano`, `claude-haiku-5-5`, `gemini-2.5-flash-lite`, `openai/gpt-oss-20b`, `ministral-3b-latest`

### 3. Summarisation (`summarisation`)
- **Frontier (Tier 3):** `claude-opus-5-5`, `gemini-4-carbon`, `gpt-5`, `gpt-4.1`, `deepseek-v4-pro`, `mistral-large-latest`
- **Strong (Tier 2):** `claude-sonnet-5-5`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `gpt-5-mini`, `gpt-4o`, `deepseek-flash`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `mistral-small-latest`
- **Economy (Tier 1):** `gpt-5-nano`, `claude-haiku-5-5`, `gemini-2.5-flash-lite`, `openai/gpt-oss-20b`, `ministral-3b-latest`

### 4. Code Generation (`code_generation`)
- **Frontier (Tier 3):** `claude-opus-5-5`, `gpt-5`, `gemini-4-carbon`, `deepseek-v4-pro`, `gpt-4.1` (leaders on SWE-bench Verified & LiveCodeBench)
- **Strong (Tier 2):** `claude-sonnet-5-5`, `gpt-5-mini`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `mistral-large-latest`, `deepseek-flash`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `gpt-4o`
- **Economy (Tier 1):** `gpt-5-nano`, `claude-haiku-5-5`, `gemini-2.5-flash-lite`, `mistral-small-latest`, `openai/gpt-oss-20b`, `ministral-3b-latest`

### 5. RAG / Q&A (`rag_qa`)
- **Frontier (Tier 3):** `claude-opus-5-5`, `gemini-4-carbon`, `gpt-5`, `gpt-4.1`, `deepseek-v4-pro`
- **Strong (Tier 2):** `claude-sonnet-5-5`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `gpt-5-mini`, `gpt-4o`, `mistral-large-latest`, `deepseek-flash`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`
- **Economy (Tier 1):** `mistral-small-latest`, `gpt-5-nano`, `claude-haiku-5-5`, `gemini-2.5-flash-lite`, `openai/gpt-oss-20b`, `ministral-3b-latest`

### 6. Agentic / Multi-Step (`agentic_multistep`)
- **Frontier (Tier 3):** `claude-opus-5-5`, `gpt-5`, `gemini-4-carbon`, `deepseek-v4-pro` (strictest tier for multi-turn tool use and bash/terminal reliability)
- **Strong (Tier 2):** `claude-sonnet-5-5`, `gpt-5-mini`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `gpt-4.1`, `gpt-4o`, `mistral-large-latest`, `deepseek-flash`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`
- **Economy (Tier 1):** `gpt-5-nano`, `claude-haiku-5-5`, `gemini-2.5-flash-lite`, `mistral-small-latest`, `openai/gpt-oss-20b`, `ministral-3b-latest`

---

## Where Engineering Judgment Was Required

1. **Mistral Large 4 (`mistral-large-latest`) across tasks:** Artificial Analysis composite scores (~26) and Terminal/Coding benchmarks place Mistral Large 4 behind `claude-opus-5-5`, `gpt-5`, and `gemini-4-carbon` on complex multi-file coding and agentic tool loops, while it excels at throughput and structured multilingual text. Accordingly, it is Tier 3 for `classification_extraction` and `summarisation`, and Tier 2 (`Strong`) for `code_generation` and `agentic_multistep`.
2. **Legacy models (`gpt-4o`, `gpt-4.1`) on `agentic_multistep`:** Ranked as Tier 2 (`Strong`) for long-horizon agentic tasks relative to current-generation `gpt-5`, `claude-opus-5-5`, and `gemini-4-carbon`, ensuring `must_stay_frontier` users migrate to stronger *and* cheaper `gpt-5` rather than remaining on legacy pricing.
3. **Mistral Small 4 (`mistral-small-latest`) on structured classification/summarisation:** Elevated to Tier 2 (`Strong`) for `classification_extraction` and `summarisation`, while kept at Tier 1 (`Economy`) for open-ended `chat`, `rag_qa`, `code_generation`, and `agentic_multistep`.
4. **Routing easy-traffic split assumptions:** Splits (`15%–40%` depending on task, capped at `10%–20%` when `must_stay_frontier` is selected) represent conservative production shares of greetings, boilerplate, and unambiguous single-step inputs; when a workload already selects `cheapest_that_works`, routing savings are strictly `$0` to avoid double-counting against Step 1 downgrade.
5. **Unavailable models (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant` on Groq; DeepSeek 3rd tier):** Excluded from all calculations and recommendations because public self-serve rates are not published as of 2026-12-17.

---

## Cost Calculation Order (Zero Double-Counting)

Every workload line runs through the exact sequence below, where each lever operates strictly on the **remaining cost** left by the previous step:

1. **Baseline (`C0`):** Uncached synchronous monthly spend on the user's current model.
2. **Model Downgrade (`C1`):** Lowest-baseline-cost available model meeting the task's minimum quality tier. `downgradeUsd = C0 - C1`.
3. **Prompt Caching (`C2`):** Applied **only on the target model** from Step 1 (never the replaced model), assuming a 90% warm cache-hit rate on `repeatedPrefixShare` and accounting for cache-write fees on the 10% refresh portion. `cachingUsd = C1 - C2`.
4. **Batch Pricing (`C3`):** Applied to `batchEligibleShare` of the **post-cache** cost `C2` when the target model publishes Batch API rates (respecting `stacksWithBatch` so non-stackable providers never double-discount). `batchUsd = C2 - C3`.
5. **Smart Routing (`C4`):** Applied only if the post-downgrade target model is Tier 2 or Tier 3 and a strictly cheaper Tier 1 model exists, shifting only the task-specific easy-request share of remaining cost `C3`. `routingUsd = C3 - C4`.
6. **Meterline Committed Capacity (`C5`):** Flat 20% discount applied strictly to remaining list spend `C4`. `committedCapacityUsd = 0.20 * C4`.

Invariant: `C0 - C5 = downgradeUsd + cachingUsd + batchUsd + routingUsd + committedCapacityUsd`.
