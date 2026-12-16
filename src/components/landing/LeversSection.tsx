import { Cpu, Database, Clock, GitBranch, Percent } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { SectionHeading } from "@/components/ui/SectionHeading";

const LEVERS = [
  {
    step: "01",
    title: "Model Downgrade",
    icon: Cpu,
    rule: "Match task type & quality tier first",
    detail:
      "Selects the lowest-cost model whose documented benchmark tier satisfies your quality bar (must stay frontier, good enough, or cheapest that works).",
  },
  {
    step: "02",
    title: "Prompt Caching",
    icon: Database,
    rule: "Applied on the target model only",
    detail:
      "Computes cache-write and cache-read pricing on your repeated system-prompt prefix using the recommended model—never double-counted on the old model.",
  },
  {
    step: "03",
    title: "Batch Pricing",
    icon: Clock,
    rule: "Eligible 24h async traffic",
    detail:
      "Applies provider batch discounts strictly to the percentage of requests that can wait up to 24 hours, after model selection and caching.",
  },
  {
    step: "04",
    title: "Smart Routing",
    icon: GitBranch,
    rule: "Easy-request traffic split",
    detail:
      "Models sending routine, low-complexity prompts to a small tier while keeping hard queries on your primary tier, with explicit split assumptions.",
  },
  {
    step: "05",
    title: "Committed Capacity",
    icon: Percent,
    rule: "Meterline flat 20% layer",
    detail:
      "Applies Meterline's flat 20% committed-use discount cleanly on top of remaining optimised list spend—surfaced prominently when savings exceed $1,000/mo.",
  },
] as const;

export function LeversSection() {
  return (
    <section id="levers" className="py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="Ordered Cost Engine"
            title="Five levers. Zero double-counting."
            description="Saving 50% on a model you just recommended replacing isn't real savings. TokenLedger applies optimization levers in strict sequence so every dollar reconciles."
          />
          <div className="rounded-lg border border-[#e2e8f0] bg-white px-4 py-2.5 font-mono text-xs text-[#334155]">
            Order: <span className="font-semibold text-[#0b1220]">01 → 02 → 03 → 04 → 05</span>
          </div>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {LEVERS.map((lever) => {
            const Icon = lever.icon;
            return (
              <Card
                key={lever.step}
                className="flex flex-col justify-between transition-colors hover:border-[#cbd5e1]"
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#047857]">
                      LEVER {lever.step}
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f1f5f9] text-[#0b1220]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                  <CardTitle className="pt-2 text-lg">{lever.title}</CardTitle>
                  <p className="font-mono text-xs text-[#475569]">
                    {lever.rule}
                  </p>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-[#475569]">
                    {lever.detail}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
