# GEMINI.md — TokenLedger (Meterline LLM Cost Optimizer)

Authoritative engineering instructions for all coding sessions on this repository. The product specification is defined in `Credex-Assignment.pdf` at the repository root.

---

## 1. Project Context

- **Product Name:** **TokenLedger** (by **Meterline**, a fictional company selling committed-use LLM API capacity at a 20% discount and operating a smart routing gateway).
- **Mission:** A free, no-login developer-finance web tool that analyzes multi-line LLM API workloads, computes deterministic cost savings across model downgrades, prompt caching, batch pricing, routing, and committed capacity, captures qualified leads after showing value, and generates shareable public report URLs with dynamic Open Graph cards.
- **Target Audience:** Engineering leads, founders, and CTOs managing growing production LLM API bills.

---

## 2. Fixed Technology Stack

Do not replace or add major frameworks without a compelling technical justification:

- **Framework:** Next.js (App Router) + React + TypeScript (`strict: true`)
- **Styling:** Tailwind CSS (custom developer-finance design system; no prebuilt dashboard templates or website builders)
- **Database:** Neon PostgreSQL (`@neondatabase/serverless`) + Drizzle ORM (`drizzle-orm` / `drizzle-kit`)
- **Validation:** Zod (all API payloads, environment variables, form inputs, and LLM structured outputs)
- **LLM Integration:** Google Gemini API via **server-side routes only** (only for plain-English workload intake)
- **Charts:** Recharts
- **Transactional Email:** Resend
- **Testing:** Vitest
- **CI/CD:** GitHub Actions (`.github/workflows/ci.yml`) + Vercel deployment

---

## 3. Directory Structure

Maintain strict separation between UI, deterministic domain math, database access, and server-side AI intake:

```text
src/
├── app/                  # Next.js App Router pages, layouts, metadata, and API route handlers
│   ├── api/              # Server-side endpoints (intake, reports, leads, health)
│   └── r/[slug]/         # Public shareable report route + dynamic OG image (future phase)
├── components/
│   ├── ui/               # Reusable design-system primitives (Button, Card, Input, Badge, etc.)
│   ├── layout/           # AppShell, Header, Footer, navigation
│   └── landing/          # Landing page sections and interactive previews
├── db/
│   ├── index.ts          # Neon + Drizzle client singleton (server-only)
│   ├── schema.ts         # Drizzle table definitions (reports, leads, future rate-limit/usage tables)
│   └── queries/          # Typed database query helpers
├── lib/
│   ├── env.ts            # Zod-validated server/client environment accessors
│   ├── utils.ts          # Shared pure utilities (cn, formatting, currency/token helpers)
│   ├── pricing/          # Deterministic pricing catalog & lever math (no AI)
│   ├── intake/           # Server-side Gemini structured intake & fallback logic
│   └── security/         # Rate limiting, input bounds, daily LLM spend cap guards
└── types/                # Shared TypeScript domain interfaces & Zod schemas
```

---

## 4. Critical Engineering & AI Rules

1. **Deterministic Financial Math Only:**
   - **NEVER** use an LLM for cost calculations, model rankings, or savings recommendations.
   - The LLM is used **exclusively** for plain-English workload extraction (MVP Feature 2).
   - Every LLM extraction must be validated against a strict Zod schema on the server, surfaced to the user for review/editing with inferred fields clearly marked, and gracefully fall back to the manual form on timeout, error, or invalid JSON.

2. **No Invented Data & Traceable Sources:**
   - **NEVER** invent model pricing, benchmarks, or customer interviews.
   - Every model price must trace to an official pricing page and verification date in `PRICING_SOURCES.md`.
   - Every model quality-tier placement per task type must trace to a public benchmark, leaderboard, or provider doc in `MODEL_TIERS.md`.
   - Levers must never double-count savings (document exact order of operations: e.g., model downgrade → prompt caching on target model → batch pricing on eligible remaining share → routing split → Meterline 20% committed capacity discount).

3. **Security & Cost Safety:**
   - **NEVER** expose API keys (`GEMINI_API_KEY`, `DATABASE_URL`, `RESEND_API_KEY`, etc.) to client components or `NEXT_PUBLIC_*` variables.
   - **NEVER** commit `.env` or real credentials. Keep `.env.example` updated with variable names only.
   - Validate all external and user inputs with Zod at API boundaries.
   - Enforce IP rate limiting, maximum input lengths, and a **hard $5/day spend cap** on the Gemini API key.

4. **Frontend Quality & Accessibility:**
   - Handle loading, error, empty, and success states explicitly.
   - Persist workload form state across page reloads (`localStorage`).
   - Target Lighthouse mobile scores: Performance ≥ 85, Accessibility ≥ 90, Best Practices ≥ 90.
   - Maintain WCAG AA contrast, semantic HTML, focus rings, and full keyboard navigation.

5. **Honesty in Results:**
   - Savings > \$1,000/month: surface Meterline committed-capacity / routing call-to-action prominently.
   - Savings < \$50/month or already-efficient setup: state so honestly without fabricating savings, and offer a price-drop alert signup.
   - Public report URLs (`/r/[slug]`) must strip email and company name while preserving models, volumes, and savings.

---

## 5. Testing, CI & Verification Discipline

- Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` after every implementation phase.
- Minimum **8 automated Vitest tests** required before submission:
  - At least **5 tests** on the deterministic cost engine (including proof that levers are not double-counted).
  - At least **2 tests** on validating LLM intake output and fallback behavior.
- Never claim a command or check passes without executing it after the final edit and observing the output.

---

## 6. Mandatory Submission Deliverables (Repo Root)

Keep these required deliverables accurate and updated across the 6-day build window:

- Engineering: `README.md`, `ARCHITECTURE.md`, `BUILD_LOG.md` (daily entry for all 6 days), `RETRO.md`, `TESTS.md`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md`, `.github/workflows/ci.yml`
- Entrepreneurial: `GTM.md`, `UNIT_ECONOMICS.md`, `CUSTOMER_CONVERSATIONS.md` (3 real conversations), `LANDING_COPY.md`, `METRICS.md`
- Git hygiene: commits on **at least 5 distinct calendar days** using Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
