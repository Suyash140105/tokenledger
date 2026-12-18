"use client";

import * as React from "react";
import { AlertTriangle, Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Label, Textarea } from "@/components/ui/Input";
import type { WorkloadLineInput } from "@/types/workload";

const EXAMPLE_DESCRIPTIONS = [
  {
    label: "Support bot + ticket tagger",
    text: "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.",
  },
  {
    label: "Enterprise RAG + PR reviewer",
    text: "Internal docs Q&A on Claude Sonnet 5.5 handling 120k queries/month with a shared instruction prefix, plus an automated PR code reviewer on Claude Opus 5.5 reviewing 15k diffs/month where quality must stay frontier.",
  },
] as const;

interface IntakeSuccessBanner {
  type: "success";
  lineCount: number;
  warnings: string[];
}

interface IntakeErrorBanner {
  type: "error";
  message: string;
}

type IntakeBannerState = IntakeSuccessBanner | IntakeErrorBanner | null;

interface PlainEnglishIntakeCardProps {
  description: string;
  onDescriptionChange: (value: string) => void;
  onLinesExtracted: (lines: WorkloadLineInput[]) => void;
}

export function PlainEnglishIntakeCard({
  description,
  onDescriptionChange,
  onLinesExtracted,
}: PlainEnglishIntakeCardProps) {
  const [isExtracting, setIsExtracting] = React.useState(false);
  const [banner, setBanner] = React.useState<IntakeBannerState>(null);

  const maxChars = 2000;
  const charCount = description.length;
  const isOverLimit = charCount > maxChars;

  async function handleExtract(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = description.trim();
    if (trimmed.length < 10) {
      setBanner({
        type: "error",
        message:
          "Describe your workload in at least 10 characters, or skip straight to the manual lines below.",
      });
      return;
    }

    setIsExtracting(true);
    setBanner(null);

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: trimmed }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        lines?: WorkloadLineInput[];
        warnings?: string[];
        message?: string;
      };

      if (!response.ok || !data.ok || !Array.isArray(data.lines)) {
        setBanner({
          type: "error",
          message:
            data.message ??
            "AI intake could not parse your description right now. Please enter or edit your workload lines manually below.",
        });
        return;
      }

      onLinesExtracted(data.lines);
      setBanner({
        type: "success",
        lineCount: data.lines.length,
        warnings: Array.isArray(data.warnings) ? data.warnings : [],
      });
    } catch {
      setBanner({
        type: "error",
        message:
          "Network error reaching AI intake. You can continue entering your workload manually below.",
      });
    } finally {
      setIsExtracting(false);
    }
  }

  return (
    <Card className="border-[#cbd5e1] bg-white">
      <CardHeader className="border-b border-[#f1f5f9] bg-[#f8fafc]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#047857]" aria-hidden="true" />
            <CardTitle>Plain-English Workload Intake (Optional AI Assist)</CardTitle>
          </div>
          <Badge variant="neutral">Zod-Validated · Review Before Math</Badge>
        </div>
        <CardDescription>
          Describe your LLM workloads in ordinary language. AI only parses your
          text into editable fields below—costs are never calculated by an LLM.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-5">
        <form onSubmit={handleExtract} className="space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="plain-english-intake">
                Describe your workload(s)
              </Label>
              <span
                className={`font-mono text-xs tabular-nums ${
                  isOverLimit ? "font-semibold text-[#dc2626]" : "text-[#64748b]"
                }`}
              >
                {charCount.toLocaleString("en-US")} /{" "}
                {maxChars.toLocaleString("en-US")} chars
              </span>
            </div>

            <Textarea
              id="plain-english-intake"
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              hasError={isOverLimit}
              placeholder='Example: "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
              rows={4}
              aria-describedby="intake-helper-note"
            />
            <p id="intake-helper-note" className="text-xs text-[#64748b]">
              Mention model families, monthly request volume, system prompts, or
              whether jobs can run overnight. Any omitted figures will be marked{" "}
              <span className="font-semibold text-[#92400e]">Inferred</span> for
              your review.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#475569]">
                Try an example:
              </span>
              {EXAMPLE_DESCRIPTIONS.map((example) => (
                <button
                  key={example.label}
                  type="button"
                  onClick={() => {
                    onDescriptionChange(example.text);
                    setBanner(null);
                  }}
                  className="rounded-md border border-[#e2e8f0] bg-[#faf9f6] px-2.5 py-1 text-xs font-medium text-[#334155] transition-colors hover:border-[#94a3b8] hover:text-[#0b1220] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
                >
                  {example.label}
                </button>
              ))}
            </div>

            <Button
              type="submit"
              variant="secondary"
              size="md"
              disabled={isExtracting || isOverLimit}
            >
              {isExtracting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Extracting workload...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Extract Workload Lines
                </>
              )}
            </Button>
          </div>

          {banner?.type === "error" ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-[#fde68a] bg-[#fffbeb] p-3.5 text-sm text-[#92400e]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Manual fallback active</p>
                <p className="mt-0.5 text-xs leading-relaxed">
                  {banner.message}
                </p>
              </div>
            </div>
          ) : null}

          {banner?.type === "success" ? (
            <div
              role="status"
              className="space-y-2 rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] p-3.5 text-sm text-[#065f46]"
            >
              <p className="font-semibold">
                Extracted {banner.lineCount}{" "}
                {banner.lineCount === 1 ? "workload line" : "workload lines"}.
                Review and edit fields marked &ldquo;Inferred&rdquo; below before
                proceeding.
              </p>
              {banner.warnings.length > 0 ? (
                <ul className="list-disc space-y-1 pl-5 text-xs text-[#064e3b]">
                  {banner.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
