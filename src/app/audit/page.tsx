import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { WorkloadWorkbench } from "@/components/workload/WorkloadWorkbench";

export const metadata: Metadata = {
  title: "Workload Input & AI Intake",
  description:
    "Describe your LLM API workloads in plain English or enter multi-line volumes manually across six providers.",
};

export default function AuditPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mb-8 space-y-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0b1220] focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to overview
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="emerald">Phase 3 · Workload Input &amp; AI Intake</Badge>
          <Badge variant="neutral">No Login Required</Badge>
        </div>

        <h1 className="text-3xl font-extrabold tracking-tight text-[#0b1220] sm:text-4xl">
          Configure your LLM workload
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-[#475569]">
          Use plain-English extraction to pre-fill lines quickly, or build your
          workload directly from verified provider rate cards. All edits persist
          automatically in your browser.
        </p>
      </div>

      <WorkloadWorkbench />
    </div>
  );
}
