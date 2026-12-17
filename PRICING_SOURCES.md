# PRICING_SOURCES.md

Every price in TokenLedger's deterministic cost engine (`src/lib/pricing/catalog.ts`) is verified against official provider documentation as of **2026-12-17**. Prices are in **USD per 1M tokens** (`per_1m_tokens`). Models without publicly verifiable self-serve pricing are explicitly marked `unavailable` and excluded from recommendations.

---

## OpenAI

- `gpt-5` (Flagship): input $1.25 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
  - Prompt caching: automatic write $1.25 / read $0.125 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
  - Batch API (24h): input $0.625 / output $5.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- `gpt-5-mini` (Mid-tier): input $0.25 / output $2.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
  - Prompt caching: automatic write $0.25 / read $0.025 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
  - Batch API (24h): input $0.125 / output $1.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- `gpt-5-nano` (Smallest): input $0.05 / output $0.40 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
  - Prompt caching: automatic write $0.05 / read $0.005 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
  - Batch API (24h): input $0.025 / output $0.20 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- `gpt-4.1` (Legacy Flagship baseline): input $2.00 / output $8.00 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-17
  - Prompt caching: automatic write $2.00 / read $0.50 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-17
  - Batch API (24h): input $1.00 / output $4.00 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-17
- `gpt-4o` (Legacy Flagship baseline): input $2.50 / output $10.00 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-17
  - Prompt caching: automatic write $2.50 / read $1.25 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-17
  - Batch API (24h): input $1.25 / output $5.00 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-17

---

## Anthropic

- `claude-opus-5-5` (Flagship): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Prompt caching: write (5-min TTL) $5.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Batch API (24h): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- `claude-sonnet-5-5` (Mid-tier): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Prompt caching: write (5-min TTL) $2.50 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Batch API (24h): input $1.00 / output $5.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- `claude-haiku-5-5` (Smallest, standard `<=100K` prompt tier): input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Prompt caching: write (5-min TTL) $0.125 / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Batch API (24h): input $0.05 / output $0.25 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Note: Prompts exceeding 100K tokens on `claude-haiku-5-5` bill at $0.50 input / $2.50 output on Anthropic's long-context tier.

---

## Google Gemini

- `gemini-4-carbon` (Flagship): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - Prompt caching: implicit caching, write $4.00 / read $0.20 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - Batch API (24h): input $2.00 / output $10.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- `gemini-4-hydrogen` (Mid-tier): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - Prompt caching: implicit caching, write $1.50 / read $0.075 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - Batch API (24h): input $0.75 / output $3.75 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- `gemini-3.8-flash` (Mid-tier, introductory rate through Dec 31, 2026): input $0.75 / output $3.75 per 1M tokens (standard rate $1.50 / $7.50 starting Jan 1, 2027) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - Prompt caching: write $0.75 / read $0.075 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - Batch API (24h): input $0.375 / output $1.875 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- `gemini-2.5-flash-lite` (Smallest, text/image/video tier): input $0.10 / output $0.40 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - Prompt caching: write $0.10 / read $0.01 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - Batch API (24h): input $0.05 / output $0.20 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17

---

## Mistral

- `mistral-large-latest` (Mistral Large 4, Flagship): input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
  - Prompt caching: automatic write $0.70 / read $0.07 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
  - Batch API (24h): input $0.35 / output $1.05 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
- `mistral-small-latest` (Mistral Small 4, Mid-tier): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
  - Prompt caching: **Unavailable** (not published on official pricing table; excluded from caching savings)
  - Batch API (24h): input $0.075 / output $0.30 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
- `ministral-3b-latest` (Ministral 3 3B, Smallest): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
  - Prompt caching: **Unavailable** (not published; excluded from caching savings)
  - Batch API (24h): input $0.05 / output $0.05 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17

---

## DeepSeek

- `deepseek-v4-pro` (Flagship, conservative Peak billing baseline): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
  - Prompt caching: automatic write $1.32 / read (cache hit) $0.044 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
  - Batch API: **Unavailable** (DeepSeek uses 50% off-peak UTC time windows instead of a 24h Batch API; off-peak rates are $0.66 input / $0.022 hit / $1.98 output).
- `deepseek-flash` (Mid-tier, conservative Peak billing baseline): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
  - Prompt caching: automatic write $0.30 / read (cache hit) $0.006 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
  - Batch API: **Unavailable** (off-peak rates are $0.15 input / $0.003 hit / $0.60 output).
- `deepseek-small-unavailable` (Smallest tier): **Unavailable** — DeepSeek's API documentation publishes only two active self-serve tiers (`deepseek-v4-pro` and `deepseek-flash`). Marked unavailable and excluded from recommendations.

---

## Groq (Hosted Open-Weight)

- `openai/gpt-oss-120b` (Flagship hosted open-weight): input $0.33 / output $0.71 per 1M tokens — https://groq.com/pricing — checked 2026-12-17
  - Prompt caching: automatic write $0.33 / read $0.17 per 1M tokens — https://groq.com/pricing — checked 2026-12-17
  - Batch API: **Unavailable** (Groq pricing docs do not publish a dedicated batch rate for GPT-OSS models)
- `qwen/qwen3.8-27b` (Mid-tier hosted open-weight preview): input $0.80 / output $4.00 per 1M tokens — https://groq.com/pricing — checked 2026-12-17
  - Prompt caching & Batch API: **Unavailable** (not verified in published self-serve pricing; excluded)
- `openai/gpt-oss-20b` (Smallest hosted open-weight): input $0.17 / output $0.36 per 1M tokens — https://groq.com/pricing — checked 2026-12-17
  - Prompt caching: automatic write $0.17 / read $0.09 per 1M tokens — https://groq.com/pricing — checked 2026-12-17
  - Batch API: **Unavailable**
- `llama-3.3-70b-versatile` & `llama-3.1-8b-instant` (Legacy Meta Llama on Groq): **Unavailable** — moved to Groq Enterprise / Contact Sales pricing without public self-serve per-token rates on https://groq.com/pricing — checked 2026-12-17. Explicitly excluded from recommendations.

---

## Meterline Committed Capacity Assumption

- **Committed capacity discount:** Assumed flat **20% off remaining optimised list spend** (after model downgrade, prompt caching, batch pricing, and smart routing), per Meterline's product specification.
