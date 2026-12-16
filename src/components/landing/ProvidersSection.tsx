import { Badge } from "@/components/ui/Badge";
import { SectionHeading } from "@/components/ui/SectionHeading";

const PROVIDERS = [
  {
    name: "OpenAI",
    tiers: "Flagship · Mid-tier · Smallest",
    capabilities: "Prompt caching · 24h Batch API",
  },
  {
    name: "Anthropic",
    tiers: "Flagship · Mid-tier · Smallest",
    capabilities: "Cache write/read · 24h Batch API",
  },
  {
    name: "Google Gemini",
    tiers: "Flagship · Mid-tier · Smallest",
    capabilities: "Context caching · Batch mode",
  },
  {
    name: "Mistral",
    tiers: "Flagship · Mid-tier · Smallest",
    capabilities: "Commercial & European endpoints",
  },
  {
    name: "DeepSeek",
    tiers: "Reasoning · Chat · Lightweight",
    capabilities: "Context cache hit/miss pricing",
  },
  {
    name: "Hosted Open-Weight",
    tiers: "Llama 70B+ · Mid · Fast 8B",
    capabilities: "Groq / Together low-latency serving",
  },
] as const;

export function ProvidersSection() {
  return (
    <section
      id="providers"
      className="border-y border-[#e2e8f0] bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div
          id="how-it-works"
          className="grid gap-12 lg:grid-cols-12 lg:items-start"
        >
          <div className="space-y-6 lg:col-span-5">
            <SectionHeading
              eyebrow="Multi-Provider Coverage"
              title="Six provider ecosystems, three quality tiers each."
              description="Every price traces to an official provider pricing page with a verification date. Every model placement maps to public benchmarks—never guesswork."
            />

            <ol className="space-y-4 border-l-2 border-[#e2e8f0] pl-5">
              <li>
                <p className="text-sm font-semibold text-[#0b1220]">
                  1. Describe in plain English or fill the ledger
                </p>
                <p className="mt-1 text-sm text-[#475569]">
                  Paste a messy Slack note or fill each workload line manually.
                  Inferred values are clearly flagged for your review before
                  running math.
                </p>
              </li>
              <li>
                <p className="text-sm font-semibold text-[#0b1220]">
                  2. Inspect deterministic per-line savings
                </p>
                <p className="mt-1 text-sm text-[#475569]">
                  Compare top three model options per line, trade-offs, and a
                  lever contribution chart. If you are already efficient, we
                  say so honestly.
                </p>
              </li>
              <li>
                <p className="text-sm font-semibold text-[#0b1220]">
                  3. Save or share a sanitized report URL
                </p>
                <p className="mt-1 text-sm text-[#475569]">
                  Shareable reports strip email and company name while keeping
                  models, volumes, and savings ready for Slack or team review.
                </p>
              </li>
            </ol>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {PROVIDERS.map((provider) => (
              <div
                key={provider.name}
                className="rounded-xl border border-[#e2e8f0] bg-[#faf9f6] p-5 transition-colors hover:border-[#cbd5e1]"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#0b1220]">
                    {provider.name}
                  </h3>
                  <Badge variant="neutral">Verified</Badge>
                </div>
                <p className="mt-2 font-mono text-xs font-medium text-[#334155]">
                  {provider.tiers}
                </p>
                <p className="mt-1 text-xs text-[#475569]">
                  {provider.capabilities}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
