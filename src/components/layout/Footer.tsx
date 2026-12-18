import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-[#e2e8f0] bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-[#0b1220]">
                TokenLedger
              </span>
              <span className="rounded border border-[#e2e8f0] bg-[#f8fafc] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#475569]">
                by Meterline
              </span>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-[#475569]">
              Deterministic LLM workload cost analysis across six providers.
              Zero login required to audit your stack.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#334155]">
              Methodology
            </p>
            <ul className="space-y-2 text-sm text-[#475569]">
              <li>
                <Link href="/#levers" className="hover:text-[#0b1220]">
                  Non-double-counted lever order
                </Link>
              </li>
              <li>
                <Link href="/#providers" className="hover:text-[#0b1220]">
                  Six-provider rate card coverage
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-[#0b1220]">
                  Data privacy &amp; accuracy FAQ
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#334155]">
              System Status
            </p>
            <p className="text-sm text-[#475569]">
              Foundation release: UI shell, Drizzle PostgreSQL schema, and
              strict validation layer.
            </p>
            <Link
              href="/api/health"
              className="inline-flex items-center gap-2 font-mono text-xs font-medium text-[#047857] hover:underline"
            >
              <span
                className="h-2 w-2 rounded-full bg-[#047857]"
                aria-hidden="true"
              />
              Inspect /api/health
            </Link>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[#f1f5f9] pt-6 text-xs text-[#64748b] sm:flex-row sm:items-center">
          <p>
            TokenLedger — built for engineering leads and CTOs managing
            production LLM API spend.
          </p>
          <p className="font-mono">
            Deterministic Math · Source-Cited Pricing · No Client Secrets
          </p>
        </div>
      </div>
    </footer>
  );
}
