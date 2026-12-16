"use client";

import * as React from "react";
import { ArrowRight, Info, Layers, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

interface SampleScenario {
  id: string;
  label: string;
  plainEnglish: string;
  lines: {
    name: string;
    taskType: string;
    quality: string;
    requestsPerMonth: string;
    tokensPerReq: string;
    prefixShare: string;
    batchShare: string;
  }[];
  primaryLevers: string[];
}

const SAMPLE_SCENARIOS: SampleScenario[] = [
  {
    id: "support-tagger",
    label: "Support Bot + Nightly Tagger",
    plainEnglish:
      '"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."',
    lines: [
      {
        name: "Customer Support Bot",
        taskType: "Chat",
        quality: "Good enough is fine",
        requestsPerMonth: "40,000 / mo",
        tokensPerReq: "1,800 in · 350 out",
        prefixShare: "65% repeated prefix",
        batchShare: "0% batchable",
      },
      {
        name: "Nightly Ticket Tagger",
        taskType: "Classification / Extraction",
        quality: "Cheapest that works",
        requestsPerMonth: "200,000 / mo",
        tokensPerReq: "450 in · 40 out",
        prefixShare: "50% repeated prefix",
        batchShare: "100% batchable (<24h)",
      },
    ],
    primaryLevers: [
      "Model downgrade on ticket tagging",
      "Prompt caching on support system prompt",
      "24h Batch API on nightly classification",
    ],
  },
  {
    id: "rag-docs",
    label: "Enterprise RAG Assistant",
    plainEnglish:
      '"Internal engineering Q&A over 120k monthly queries using a frontier model with large retrieved context chunks and shared instructions."',
    lines: [
      {
        name: "Docs & Runbook Q&A",
        taskType: "RAG / Q&A",
        quality: "Good enough is fine",
        requestsPerMonth: "120,000 / mo",
        tokensPerReq: "3,200 in · 420 out",
        prefixShare: "40% repeated prefix",
        batchShare: "10% batchable",
      },
    ],
    primaryLevers: [
      "Easy-query routing split to small model",
      "Prompt caching on shared instructions",
      "Meterline 20% committed capacity discount",
    ],
  },
  {
    id: "code-agent",
    label: "PR Review + Summariser",
    plainEnglish:
      '"Automated PR code review on 25k diffs/month where quality must stay frontier, plus weekly digest summarisation for 15k threads."',
    lines: [
      {
        name: "PR Diff Code Reviewer",
        taskType: "Code generation",
        quality: "Must stay frontier",
        requestsPerMonth: "25,000 / mo",
        tokensPerReq: "4,500 in · 600 out",
        prefixShare: "30% repeated prefix",
        batchShare: "20% batchable",
      },
      {
        name: "Digest Summariser",
        taskType: "Summarisation",
        quality: "Cheapest that works",
        requestsPerMonth: "15,000 / mo",
        tokensPerReq: "2,200 in · 280 out",
        prefixShare: "20% repeated prefix",
        batchShare: "95% batchable (<24h)",
      },
    ],
    primaryLevers: [
      "Keep frontier tier on code review",
      "Downgrade + batch async summarisation",
      "20% committed capacity on frontier spend",
    ],
  },
];

export function WorkloadPreviewCard() {
  const [selectedId, setSelectedId] = React.useState<string>(
    SAMPLE_SCENARIOS[0]!.id,
  );
  const activeScenario =
    SAMPLE_SCENARIOS.find((item) => item.id === selectedId) ??
    SAMPLE_SCENARIOS[0]!;

  return (
    <Card
      id="preview"
      className="overflow-hidden border-[#cbd5e1] bg-white shadow-[0_8px_30px_rgba(11,18,32,0.06)]"
    >
      <CardHeader className="border-b border-[#f1f5f9] bg-[#f8fafc] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#047857]" aria-hidden="true" />
            <CardTitle className="text-sm font-semibold">
              Workload Structure Preview
            </CardTitle>
          </div>
          <Badge variant="amber">
            Illustrative Preview · Engine in Phase 2
          </Badge>
        </div>
        <div
          className="mt-3 flex flex-wrap gap-2"
          role="group"
          aria-label="Sample workload scenarios"
        >
          {SAMPLE_SCENARIOS.map((scenario) => {
            const isActive = scenario.id === activeScenario.id;
            return (
              <button
                key={scenario.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setSelectedId(scenario.id)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] ${
                  isActive
                    ? "border-[#0b1220] bg-[#0b1220] text-white"
                    : "border-[#e2e8f0] bg-white text-[#475569] hover:border-[#94a3b8] hover:text-[#0b1220]"
                }`}
              >
                {scenario.label}
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="space-y-5 p-5 sm:p-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
            <Sparkles className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
            Plain-English Intake (Validated by Zod)
          </div>
          <p className="rounded-lg border border-[#e2e8f0] bg-[#faf9f6] p-3 font-mono text-xs leading-relaxed text-[#1e293b]">
            {activeScenario.plainEnglish}
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
              Extracted Workload Lines ({activeScenario.lines.length})
            </span>
            <span className="font-mono text-[11px] text-[#64748b]">
              User-editable before calculation
            </span>
          </div>

          <div className="space-y-2.5">
            {activeScenario.lines.map((line) => (
              <div
                key={line.name}
                className="rounded-lg border border-[#e2e8f0] bg-white p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#0b1220]">
                    {line.name}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="neutral">{line.taskType}</Badge>
                    <Badge variant="emerald">{line.quality}</Badge>
                  </div>
                </div>
                <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs text-[#475569] sm:grid-cols-4">
                  <div>
                    <dt className="text-[10px] uppercase text-[#64748b]">
                      Volume
                    </dt>
                    <dd className="tabular-nums font-medium text-[#0b1220]">
                      {line.requestsPerMonth}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase text-[#64748b]">
                      Avg Tokens
                    </dt>
                    <dd className="tabular-nums font-medium text-[#0b1220]">
                      {line.tokensPerReq}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase text-[#64748b]">
                      Prefix
                    </dt>
                    <dd className="tabular-nums">{line.prefixShare}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase text-[#64748b]">
                      Batch Window
                    </dt>
                    <dd className="tabular-nums">{line.batchShare}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-[#a7f3d0] bg-[#ecfdf5]/60 p-3.5">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#065f46]">
            Deterministic Levers Evaluated
          </p>
          <ul className="mt-2 space-y-1">
            {activeScenario.primaryLevers.map((lever) => (
              <li
                key={lever}
                className="flex items-center gap-2 text-xs font-medium text-[#064e3b]"
              >
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 text-[#047857]"
                  aria-hidden="true"
                />
                {lever}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-start gap-2 rounded-md bg-[#f8fafc] px-3 py-2 text-xs text-[#475569]">
          <Info
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#64748b]"
            aria-hidden="true"
          />
          <span>
            Sample structure only. Live per-token cost modeling uses
            source-verified rate cards with zero LLM arithmetic.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
