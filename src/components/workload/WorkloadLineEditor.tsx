"use client";

import * as React from "react";
import { Copy, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import type { ProviderId } from "@/lib/pricing";
import {
  getAvailableModelsForProvider,
  PROVIDER_OPTIONS,
  QUALITY_REQUIREMENT_OPTIONS,
  TASK_TYPE_OPTIONS,
  type LineFieldErrorMap,
  type WorkloadLineDraft,
} from "@/lib/workload/form-state";

interface WorkloadLineEditorProps {
  index: number;
  line: WorkloadLineDraft;
  canRemove: boolean;
  errors: LineFieldErrorMap;
  onChange: (updated: WorkloadLineDraft) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function FieldHeader({
  htmlFor,
  label,
  isInferred,
}: {
  htmlFor: string;
  label: string;
  isInferred: boolean;
}) {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {isInferred ? <Badge variant="amber">Inferred</Badge> : null}
    </div>
  );
}

const selectClasses =
  "flex h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-sm text-[#0b1220] transition-colors hover:border-[#94a3b8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] focus-visible:ring-offset-1";

export function WorkloadLineEditor({
  index,
  line,
  canRemove,
  errors,
  onChange,
  onDuplicate,
  onRemove,
}: WorkloadLineEditorProps) {
  const availableModels = getAvailableModelsForProvider(line.provider);
  const selectedModel = availableModels.find((m) => m.id === line.modelId);

  const isInferred = (field: string) => line.inferredFields.includes(field);

  function updateField<K extends keyof WorkloadLineDraft>(
    field: K,
    value: WorkloadLineDraft[K],
    clearInferredKeys: string[] = [field],
  ) {
    const nextInferred = line.inferredFields.filter(
      (f) => !clearInferredKeys.includes(f),
    );
    onChange({
      ...line,
      [field]: value,
      inferredFields: nextInferred,
    });
  }

  function handleProviderChange(newProvider: ProviderId) {
    const providerModels = getAvailableModelsForProvider(newProvider);
    const defaultModel =
      providerModels.find((m) => m.tier === "mid_tier") ?? providerModels[0];

    const nextInferred = line.inferredFields.filter(
      (f) => f !== "provider" && f !== "modelId",
    );

    onChange({
      ...line,
      provider: newProvider,
      modelId: defaultModel ? defaultModel.id : "",
      inferredFields: nextInferred,
    });
  }

  return (
    <Card className="border-[#cbd5e1] bg-white">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-[#f1f5f9] bg-[#f8fafc] py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0b1220] font-mono text-xs font-semibold text-white">
            {index + 1}
          </span>
          <span className="text-sm font-semibold text-[#0b1220]">
            {line.label.trim() || `Workload Line ${index + 1}`}
          </span>
          {line.inferredFields.length > 0 ? (
            <Badge variant="amber">
              {line.inferredFields.length} inferred{" "}
              {line.inferredFields.length === 1 ? "field" : "fields"}
            </Badge>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDuplicate}
            aria-label={`Duplicate workload line ${index + 1}`}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Duplicate
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onRemove}
            disabled={!canRemove}
            aria-label={`Remove workload line ${index + 1}`}
            className="text-[#991b1b] hover:bg-[#fef2f2] hover:text-[#7f1d1d]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Remove
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Label */}
          <div>
            <FieldHeader
              htmlFor={`${line.id}-label`}
              label="Workload label"
              isInferred={isInferred("label")}
            />
            <Input
              id={`${line.id}-label`}
              value={line.label}
              onChange={(e) => updateField("label", e.target.value)}
              hasError={Boolean(errors.label)}
              placeholder="e.g., Customer Support Bot"
              aria-invalid={Boolean(errors.label)}
              aria-describedby={
                errors.label ? `${line.id}-label-err` : undefined
              }
            />
            {errors.label ? (
              <p
                id={`${line.id}-label-err`}
                className="mt-1 text-xs text-[#dc2626]"
              >
                {errors.label}
              </p>
            ) : null}
          </div>

          {/* Provider */}
          <div>
            <FieldHeader
              htmlFor={`${line.id}-provider`}
              label="Current provider"
              isInferred={isInferred("provider")}
            />
            <select
              id={`${line.id}-provider`}
              value={line.provider}
              onChange={(e) => handleProviderChange(e.target.value as ProviderId)}
              className={`${selectClasses} ${
                isInferred("provider") ? "ring-1 ring-[#f59e0b]" : ""
              }`}
            >
              {PROVIDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Exact Model */}
          <div>
            <FieldHeader
              htmlFor={`${line.id}-model`}
              label="Current model"
              isInferred={isInferred("modelId")}
            />
            <select
              id={`${line.id}-model`}
              value={line.modelId}
              onChange={(e) => updateField("modelId", e.target.value)}
              className={`${selectClasses} ${
                errors.modelId
                  ? "border-[#dc2626]"
                  : isInferred("modelId")
                    ? "ring-1 ring-[#f59e0b]"
                    : ""
              }`}
              aria-invalid={Boolean(errors.modelId)}
            >
              {availableModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.displayName} ({model.id}) — ${model.inputPer1M}/${model.outputPer1M}
                </option>
              ))}
            </select>
            {selectedModel ? (
              <p className="mt-1 font-mono text-[11px] text-[#64748b]">
                Verified rate: ${selectedModel.inputPer1M}/1M in · $
                {selectedModel.outputPer1M}/1M out
              </p>
            ) : null}
            {errors.modelId ? (
              <p className="mt-1 text-xs text-[#dc2626]">{errors.modelId}</p>
            ) : null}
          </div>
        </div>

        {/* Volume & Tokens */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <FieldHeader
              htmlFor={`${line.id}-requests`}
              label="Requests / month"
              isInferred={isInferred("requestsPerMonth")}
            />
            <Input
              id={`${line.id}-requests`}
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={line.requestsPerMonth}
              onChange={(e) => updateField("requestsPerMonth", e.target.value)}
              hasError={Boolean(errors.requestsPerMonth)}
              className={`tabular-nums ${
                isInferred("requestsPerMonth") ? "ring-1 ring-[#f59e0b]" : ""
              }`}
              aria-invalid={Boolean(errors.requestsPerMonth)}
              aria-describedby={
                errors.requestsPerMonth ? `${line.id}-req-err` : undefined
              }
            />
            {errors.requestsPerMonth ? (
              <p
                id={`${line.id}-req-err`}
                className="mt-1 text-xs text-[#dc2626]"
              >
                {errors.requestsPerMonth}
              </p>
            ) : null}
          </div>

          <div>
            <FieldHeader
              htmlFor={`${line.id}-input-tokens`}
              label="Avg input tokens / req"
              isInferred={isInferred("avgInputTokens")}
            />
            <Input
              id={`${line.id}-input-tokens`}
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={line.avgInputTokens}
              onChange={(e) => updateField("avgInputTokens", e.target.value)}
              hasError={Boolean(errors.avgInputTokens)}
              className={`tabular-nums ${
                isInferred("avgInputTokens") ? "ring-1 ring-[#f59e0b]" : ""
              }`}
              aria-invalid={Boolean(errors.avgInputTokens)}
              aria-describedby={
                errors.avgInputTokens ? `${line.id}-in-err` : undefined
              }
            />
            {errors.avgInputTokens ? (
              <p
                id={`${line.id}-in-err`}
                className="mt-1 text-xs text-[#dc2626]"
              >
                {errors.avgInputTokens}
              </p>
            ) : null}
          </div>

          <div>
            <FieldHeader
              htmlFor={`${line.id}-output-tokens`}
              label="Avg output tokens / req"
              isInferred={isInferred("avgOutputTokens")}
            />
            <Input
              id={`${line.id}-output-tokens`}
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={line.avgOutputTokens}
              onChange={(e) => updateField("avgOutputTokens", e.target.value)}
              hasError={Boolean(errors.avgOutputTokens)}
              className={`tabular-nums ${
                isInferred("avgOutputTokens") ? "ring-1 ring-[#f59e0b]" : ""
              }`}
              aria-invalid={Boolean(errors.avgOutputTokens)}
              aria-describedby={
                errors.avgOutputTokens ? `${line.id}-out-err` : undefined
              }
            />
            {errors.avgOutputTokens ? (
              <p
                id={`${line.id}-out-err`}
                className="mt-1 text-xs text-[#dc2626]"
              >
                {errors.avgOutputTokens}
              </p>
            ) : null}
          </div>
        </div>

        {/* Task Type & Quality Requirement */}
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <FieldHeader
              htmlFor={`${line.id}-task`}
              label="Task type"
              isInferred={isInferred("taskType")}
            />
            <select
              id={`${line.id}-task`}
              value={line.taskType}
              onChange={(e) =>
                updateField("taskType", e.target.value as WorkloadLineDraft["taskType"])
              }
              className={`${selectClasses} ${
                isInferred("taskType") ? "ring-1 ring-[#f59e0b]" : ""
              }`}
            >
              {TASK_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-[#64748b]">
              {
                TASK_TYPE_OPTIONS.find((opt) => opt.value === line.taskType)
                  ?.hint
              }
            </p>
          </div>

          <div>
            <FieldHeader
              htmlFor={`${line.id}-quality`}
              label="Quality requirement"
              isInferred={isInferred("qualityRequirement")}
            />
            <select
              id={`${line.id}-quality`}
              value={line.qualityRequirement}
              onChange={(e) =>
                updateField(
                  "qualityRequirement",
                  e.target.value as WorkloadLineDraft["qualityRequirement"],
                )
              }
              className={`${selectClasses} ${
                isInferred("qualityRequirement") ? "ring-1 ring-[#f59e0b]" : ""
              }`}
            >
              {QUALITY_REQUIREMENT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-[#64748b]">
              {
                QUALITY_REQUIREMENT_OPTIONS.find(
                  (opt) => opt.value === line.qualityRequirement,
                )?.hint
              }
            </p>
          </div>
        </div>

        {/* Caching & Batch Shares */}
        <div className="grid gap-5 rounded-lg border border-[#e2e8f0] bg-[#faf9f6] p-4 md:grid-cols-2">
          <div>
            <FieldHeader
              htmlFor={`${line.id}-prefix-share`}
              label="Repeated input prefix share (Caching)"
              isInferred={isInferred("repeatedPrefixShare")}
            />
            <div className="flex items-center gap-3">
              <input
                id={`${line.id}-prefix-share`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={line.repeatedPrefixPercent}
                onChange={(e) =>
                  updateField(
                    "repeatedPrefixPercent",
                    Number(e.target.value),
                    ["repeatedPrefixShare"],
                  )
                }
                className="h-2 w-full cursor-pointer accent-[#047857]"
              />
              <span className="w-14 text-right font-mono text-sm font-semibold tabular-nums text-[#0b1220]">
                {line.repeatedPrefixPercent}%
              </span>
            </div>
            <p className="mt-1 text-xs text-[#64748b]">
              Share of prompt tokens that is static system prompt or shared
              context.
            </p>
          </div>

          <div>
            <FieldHeader
              htmlFor={`${line.id}-batch-share`}
              label="24h batch-eligible share (Batch API)"
              isInferred={isInferred("batchEligibleShare")}
            />
            <div className="flex items-center gap-3">
              <input
                id={`${line.id}-batch-share`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={line.batchEligiblePercent}
                onChange={(e) =>
                  updateField(
                    "batchEligiblePercent",
                    Number(e.target.value),
                    ["batchEligibleShare"],
                  )
                }
                className="h-2 w-full cursor-pointer accent-[#047857]"
              />
              <span className="w-14 text-right font-mono text-sm font-semibold tabular-nums text-[#0b1220]">
                {line.batchEligiblePercent}%
              </span>
            </div>
            <p className="mt-1 text-xs text-[#64748b]">
              Share of requests that can run asynchronously within 24 hours.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
