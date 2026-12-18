import { z } from "zod";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  WorkloadLineInputSchema,
  type WorkloadLineInput,
} from "@/types/workload";
import {
  findModelById,
  getAvailableModels,
  PROVIDERS,
  type ProviderId,
} from "@/lib/pricing";

export const INTAKE_TRACKABLE_FIELDS = [
  "label",
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchEligibleShare",
] as const;

export type IntakeTrackableField = (typeof INTAKE_TRACKABLE_FIELDS)[number];

export const PlainEnglishIntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Please enter at least 10 characters describing your LLM workload.")
    .max(10_000),
});

export const GeminiExtractedLineSchema = z.object({
  label: z.string().trim().min(1).max(120),
  provider: z.string().trim().min(1).max(64),
  modelId: z.string().trim().min(1).max(120),
  requestsPerMonth: z.number().finite().min(0).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(1).max(2_000_000),
  avgOutputTokens: z.number().finite().min(1).max(500_000),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  batchEligibleShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(z.string().max(64)).default([]),
});

export const GeminiIntakeResponseSchema = z.object({
  lines: z.array(GeminiExtractedLineSchema).min(1).max(10),
});

export type GeminiExtractedLine = z.infer<typeof GeminiExtractedLineSchema>;
export type GeminiIntakeResponse = z.infer<typeof GeminiIntakeResponseSchema>;

export interface NormalizedIntakeResult {
  lines: WorkloadLineInput[];
  warnings: string[];
}

function isKnownProvider(value: string): value is ProviderId {
  return (PROVIDERS as readonly string[]).includes(value);
}

/**
 * Validates and normalizes raw LLM-extracted lines against our verified pricing
 * catalog. Never invents models or prices: if an LLM emits an unavailable or
 * unrecognized model ID, maps it to a verified catalog baseline and marks
 * provider/modelId as inferred with an explicit warning for user review.
 */
export function normalizeExtractedWorkloadLines(
  raw: GeminiIntakeResponse,
): NormalizedIntakeResult {
  const availableModels = getAvailableModels();
  const warnings: string[] = [];
  const validTrackable = new Set<string>(INTAKE_TRACKABLE_FIELDS);

  const lines: WorkloadLineInput[] = raw.lines.map((item, idx) => {
    const inferredSet = new Set(
      item.inferredFields.filter((f) => validTrackable.has(f)),
    );

    const normalizedProviderInput = item.provider.trim().toLowerCase();
    const matchedRecord = findModelById(item.modelId, normalizedProviderInput);

    let finalProvider: string;
    let finalModelId: string;

    if (matchedRecord && matchedRecord.availability === "available") {
      finalProvider = matchedRecord.provider;
      finalModelId = matchedRecord.id;
    } else {
      // Fall back to a verified available model for the requested provider (or OpenAI gpt-4o)
      // and explicitly flag provider/modelId as inferred so the user reviews it.
      const providerKey = isKnownProvider(normalizedProviderInput)
        ? normalizedProviderInput
        : "openai";
      const providerDefault =
        availableModels.find(
          (m) => m.provider === providerKey && m.tier === "mid_tier",
        ) ??
        availableModels.find((m) => m.provider === providerKey) ??
        availableModels.find((m) => m.id === "gpt-4o") ??
        availableModels[0]!;

      finalProvider = providerDefault.provider;
      finalModelId = providerDefault.id;
      inferredSet.add("provider");
      inferredSet.add("modelId");

      const reason =
        matchedRecord?.availability === "unavailable"
          ? `Model "${item.modelId}" on ${matchedRecord.providerDisplayName} has no public self-serve pricing`
          : `Model "${item.modelId}" is not in the verified catalog`;
      warnings.push(
        `Line ${idx + 1} (${item.label}): ${reason}; mapped to ${providerDefault.displayName} (${providerDefault.id}) and marked Inferred for your review.`,
      );
    }

    const candidate: WorkloadLineInput = {
      id: `intake-line-${idx + 1}`,
      label: item.label,
      provider: finalProvider,
      modelId: finalModelId,
      requestsPerMonth: Math.max(0, Math.round(item.requestsPerMonth)),
      avgInputTokens: Math.max(1, Math.round(item.avgInputTokens)),
      avgOutputTokens: Math.max(1, Math.round(item.avgOutputTokens)),
      taskType: item.taskType,
      qualityRequirement: item.qualityRequirement,
      repeatedPrefixShare: Math.min(
        1,
        Math.max(0, Math.round(item.repeatedPrefixShare * 100) / 100),
      ),
      batchEligibleShare: Math.min(
        1,
        Math.max(0, Math.round(item.batchEligibleShare * 100) / 100),
      ),
      inferredFields: Array.from(inferredSet),
    };

    return WorkloadLineInputSchema.parse(candidate);
  });

  return { lines, warnings };
}
