import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function CtaBannerSection() {
  return (
    <section className="border-t border-[#e2e8f0] bg-[#0b1220] py-14 text-white sm:py-16">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#34d399]">
            TokenLedger by Meterline
          </p>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Ready to benchmark every line of your LLM spend?
          </h2>
          <p className="text-sm leading-relaxed text-[#cbd5e1] sm:text-base">
            Foundation architecture, Neon + Drizzle schema, and design system
            are live. Next milestone: deterministic multi-provider pricing
            engine and workload builder.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link href="/audit">
            <Button variant="secondary" size="lg">
              Configure Workload Audit
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
