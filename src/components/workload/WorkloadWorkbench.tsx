"use client";

import * as React from "react";
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  Plus,
  RotateCcw,
} from "lucide-react";
import { ResultsDashboard } from "@/components/results/ResultsDashboard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { analyzeWorkload, CostEngineError } from "@/lib/pricing";
import { formatInteger } from "@/lib/utils";
import {
  computeWorkloadVolumeStats,
  createDefaultWorkloadLine,
  generateWorkloadLineId,
  MAX_WORKLOAD_LINES,
  parsePersistedWorkbenchState,
  validateWorkloadDrafts,
  WORKLOAD_STORAGE_KEY,
  workloadLineToDraft,
  type PersistedWorkbenchState,
  type WorkloadLineDraft,
} from "@/lib/workload/form-state";
import type { CostAnalysisSummary, WorkloadLineInput } from "@/types/workload";
import { PlainEnglishIntakeCard } from "./PlainEnglishIntakeCard";
import { WorkloadLineEditor } from "./WorkloadLineEditor";

const DEFAULT_WORKBENCH_STATE: PersistedWorkbenchState = {
  plainEnglishText: "",
  lines: [createDefaultWorkloadLine(1)],
};

const listeners = new Set<() => void>();
let cachedRawStorage: string | null = null;
let cachedState: PersistedWorkbenchState = DEFAULT_WORKBENCH_STATE;

function subscribeWorkbenchStore(listener: () => void): () => void {
  listeners.add(listener);

  const handleStorageEvent = (event: StorageEvent) => {
    if (event.key === WORKLOAD_STORAGE_KEY) {
      cachedRawStorage = null;
      listener();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorageEvent);
  }

  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorageEvent);
    }
  };
}

function getWorkbenchSnapshot(): PersistedWorkbenchState {
  if (typeof window === "undefined") {
    return DEFAULT_WORKBENCH_STATE;
  }

  try {
    const raw = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
    if (raw === cachedRawStorage) {
      return cachedState;
    }

    cachedRawStorage = raw;
    const parsed = parsePersistedWorkbenchState(raw);
    cachedState = parsed ?? DEFAULT_WORKBENCH_STATE;
    return cachedState;
  } catch {
    return cachedState;
  }
}

function getServerWorkbenchSnapshot(): PersistedWorkbenchState {
  return DEFAULT_WORKBENCH_STATE;
}

function setWorkbenchState(
  updater: (prev: PersistedWorkbenchState) => PersistedWorkbenchState,
): void {
  const current = getWorkbenchSnapshot();
  const next = updater(current);
  cachedState = next;

  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(next);
      cachedRawStorage = serialized;
      window.localStorage.setItem(WORKLOAD_STORAGE_KEY, serialized);
    } catch {
      // Ignore quota/storage access failures; in-memory state still updates
    }
  }

  for (const listener of listeners) {
    listener();
  }
}

function resetWorkbenchStore(): void {
  cachedState = DEFAULT_WORKBENCH_STATE;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(WORKLOAD_STORAGE_KEY);
      cachedRawStorage = null;
    } catch {
      // Ignore
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

export function WorkloadWorkbench() {
  const state = React.useSyncExternalStore(
    subscribeWorkbenchStore,
    getWorkbenchSnapshot,
    getServerWorkbenchSnapshot,
  );
  const { plainEnglishText, lines } = state;

  const [showValidation, setShowValidation] = React.useState(false);
  const [calculationError, setCalculationError] = React.useState<string | null>(
    null,
  );
  const [analysisState, setAnalysisState] = React.useState<{
    summary: CostAnalysisSummary;
    analyzedLines: WorkloadLineInput[];
    snapshot: string;
  } | null>(null);

  const validation = React.useMemo(
    () => validateWorkloadDrafts(lines),
    [lines],
  );
  const volumeStats = React.useMemo(
    () => computeWorkloadVolumeStats(lines),
    [lines],
  );
  const currentLinesSnapshot = React.useMemo(
    () => JSON.stringify(lines),
    [lines],
  );
  const isResultsStale =
    analysisState !== null && analysisState.snapshot !== currentLinesSnapshot;

  function handleDescriptionChange(value: string) {
    setWorkbenchState((prev) => ({
      ...prev,
      plainEnglishText: value,
    }));
  }

  function handleExtractedLines(extracted: WorkloadLineInput[]) {
    const drafts = extracted
      .slice(0, MAX_WORKLOAD_LINES)
      .map(workloadLineToDraft);
    if (drafts.length > 0) {
      setWorkbenchState((prev) => ({
        ...prev,
        lines: drafts,
      }));
      // Force explicit review & recalculation after AI extraction
      setShowValidation(true);
      setAnalysisState(null);
      setCalculationError(null);
    }
  }

  function handleAddLine() {
    if (lines.length >= MAX_WORKLOAD_LINES) return;
    const newId = generateWorkloadLineId("line");
    setWorkbenchState((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        {
          ...createDefaultWorkloadLine(prev.lines.length + 1),
          id: newId,
        },
      ],
    }));
    setCalculationError(null);
  }

  function handleDuplicateLine(index: number) {
    if (lines.length >= MAX_WORKLOAD_LINES) return;
    const source = lines[index];
    if (!source) return;
    const copy: WorkloadLineDraft = {
      ...source,
      id: generateWorkloadLineId("copy"),
      label: `${source.label} (Copy)`,
      inferredFields: [...source.inferredFields],
    };
    setWorkbenchState((prev) => ({
      ...prev,
      lines: [
        ...prev.lines.slice(0, index + 1),
        copy,
        ...prev.lines.slice(index + 1),
      ],
    }));
    setCalculationError(null);
  }

  function handleRemoveLine(id: string) {
    if (lines.length <= 1) return;
    setWorkbenchState((prev) => ({
      ...prev,
      lines: prev.lines.filter((line) => line.id !== id),
    }));
    setCalculationError(null);
  }

  function handleUpdateLine(id: string, updated: WorkloadLineDraft) {
    setWorkbenchState((prev) => ({
      ...prev,
      lines: prev.lines.map((line) => (line.id === id ? updated : line)),
    }));
    setCalculationError(null);
  }

  function handleReset() {
    resetWorkbenchStore();
    setShowValidation(false);
    setAnalysisState(null);
    setCalculationError(null);
  }

  function runCalculation(scrollToResults = true) {
    setShowValidation(true);
    setCalculationError(null);

    if (!validation.isValid) {
      return;
    }

    try {
      const summary = analyzeWorkload(validation.validLines);
      setAnalysisState({
        summary,
        analyzedLines: validation.validLines,
        snapshot: currentLinesSnapshot,
      });

      if (scrollToResults && typeof document !== "undefined") {
        window.requestAnimationFrame(() => {
          document
            .getElementById("results")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    } catch (error) {
      setCalculationError(
        error instanceof CostEngineError
          ? error.message
          : "Unable to calculate cost breakdown for the current workload inputs.",
      );
    }
  }

  return (
    <div className="space-y-8">
      <PlainEnglishIntakeCard
        description={plainEnglishText}
        onDescriptionChange={handleDescriptionChange}
        onLinesExtracted={handleExtractedLines}
      />

      <section aria-labelledby="workload-lines-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="workload-lines-heading"
              className="text-xl font-bold tracking-tight text-[#0b1220]"
            >
              Structured Workload Lines ({lines.length} / {MAX_WORKLOAD_LINES})
            </h2>
            <p className="text-sm text-[#475569]">
              Every change saves automatically in your browser. Verify all
              inferred fields before running cost calculations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset form
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleAddLine}
              disabled={lines.length >= MAX_WORKLOAD_LINES}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add workload line
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          {lines.map((line, idx) => (
            <WorkloadLineEditor
              key={line.id}
              index={idx}
              line={line}
              canRemove={lines.length > 1}
              errors={
                showValidation ? (validation.errorsByLineId[line.id] ?? {}) : {}
              }
              onChange={(updated) => handleUpdateLine(line.id, updated)}
              onDuplicate={() => handleDuplicateLine(idx)}
              onRemove={() => handleRemoveLine(line.id)}
            />
          ))}
        </div>
      </section>

      {/* Token Volume Summary & Calculate Action Bar */}
      <Card className="border-[#0b1220]/15 bg-white">
        <CardContent className="flex flex-col justify-between gap-5 p-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#475569]">
                Monthly Workload Volume Summary
              </span>
              <Badge variant={validation.isValid ? "emerald" : "amber"}>
                {validation.isValid
                  ? "Ready to Calculate"
                  : `${validation.totalErrorCount} field(s) need review`}
              </Badge>
            </div>
            <dl className="flex flex-wrap gap-x-8 gap-y-2 font-mono text-sm">
              <div>
                <dt className="text-[11px] uppercase text-[#64748b]">
                  Total Requests
                </dt>
                <dd className="font-semibold tabular-nums text-[#0b1220]">
                  {formatInteger(volumeStats.totalRequests)} / mo
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase text-[#64748b]">
                  Input Volume
                </dt>
                <dd className="font-semibold tabular-nums text-[#0b1220]">
                  {volumeStats.totalInputTokensMillions.toFixed(2)}M tokens
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase text-[#64748b]">
                  Output Volume
                </dt>
                <dd className="font-semibold tabular-nums text-[#0b1220]">
                  {volumeStats.totalOutputTokensMillions.toFixed(2)}M tokens
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => runCalculation(true)}
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              {analysisState
                ? isResultsStale
                  ? "Recalculate Cost Breakdown"
                  : "Refresh Cost Breakdown"
                : "Calculate Cost Breakdown"}
            </Button>
            <span className="text-xs text-[#64748b]">
              100% deterministic math from verified provider rate cards.
            </span>
          </div>
        </CardContent>

        {showValidation && !validation.isValid ? (
          <div
            role="alert"
            className="flex items-center gap-2 border-t border-[#fecaca] bg-[#fef2f2] px-6 py-3 text-sm text-[#991b1b]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Fix the highlighted validation errors above before calculating
              costs.
            </span>
          </div>
        ) : null}

        {calculationError ? (
          <div
            role="alert"
            className="flex items-center gap-2 border-t border-[#fecaca] bg-[#fef2f2] px-6 py-3 text-sm text-[#991b1b]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{calculationError}</span>
          </div>
        ) : null}

        {analysisState && !isResultsStale && validation.isValid ? (
          <div
            role="status"
            className="flex items-center gap-2 border-t border-[#a7f3d0] bg-[#ecfdf5] px-6 py-3 text-sm text-[#065f46]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Calculated {analysisState.summary.lines.length} workload{" "}
              {analysisState.summary.lines.length === 1 ? "line" : "lines"}{" "}
              deterministically. Scroll below to review your savings report.
            </span>
          </div>
        ) : null}
      </Card>

      {analysisState ? (
        <ResultsDashboard
          analysis={analysisState.summary}
          analyzedLines={analysisState.analyzedLines}
          isStale={isResultsStale}
          canRecalculate={validation.isValid}
          onRecalculate={() => runCalculation(false)}
        />
      ) : null}
    </div>
  );
}
