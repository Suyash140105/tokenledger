import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { WorkloadPreviewCard } from "@/components/landing/WorkloadPreviewCard";

const TRUST_SIGNALS = [
  "No login required",
  "Deterministic pricing math",
  "6 providers · 3 quality tiers",
  "Email asked only after results",
] as const;

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-[#e2e8f0] bg-[#faf9f6] py-14 sm:py-20 lg:py-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_at_top,_rgba(4,120,87,0.08),_transparent_70%)]"
      />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-6 lg:col-span-6 lg:pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="emerald">Developer-Finance Audit Tool</Badge>
              <Badge variant="neutral">Phase 1 · Foundation</Badge>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-[#0b1220] sm:text-5xl sm:leading-[1.08]">
              Stop paying frontier prices for routine LLM calls.
            </h1>

            <p className="max-w-xl text-lg leading-relaxed text-[#475569]">
              Audit multi-line AI workloads across six providers. Calculate
              deterministic savings from model downgrades, caching, batching,
              and routing with zero login required.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/audit">
                <Button variant="secondary" size="lg">
                  Start Workload Audit
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <a href="#preview">
                <Button variant="outline" size="lg">
                  Inspect Sample Audit
                </Button>
              </a>
            </div>

            <ul className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
              {TRUST_SIGNALS.map((signal) => (
                <li
                  key={signal}
                  className="flex items-center gap-2 text-sm text-[#334155]"
                >
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#047857]"
                    aria-hidden="true"
                  />
                  <span>{signal}</span>
                </li>
              ))}
            </ul>

            <div className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#047857]"
                  aria-hidden="true"
                />
                <div className="space-y-1 text-xs leading-relaxed text-[#475569]">
                  <p className="font-semibold text-[#0b1220]">
                    Mocked Social Proof (Launch Target)
                  </p>
                  <p>
                    Built for engineering leads and CTOs tired of picking one
                    model at launch and watching API invoices compound every
                    month.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <WorkloadPreviewCard />
          </div>
        </div>
      </div>
    </section>
  );
}
