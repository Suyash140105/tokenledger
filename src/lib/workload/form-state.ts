import { z } from "zod";
import {
  findModelById,
  getAvailableModels,
  PROVIDERS,
  type AvailableModelPricingRecord,
  type ProviderId,
} from "@/lib/pricing";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  WorkloadLineInputSchema,
  type QualityRequirement,
  type TaskType,
  type WorkloadLineInput,
} from "@/types/workload";

export const WORKLOAD_STORAGE_KEY = "tokenledger.workload_workbench.v1";
export const MAX_WORKLOAD_LINES = 12;

export const TASK_TYPE_OPTIONS: readonly {
  value: TaskType;
  label: string;
  hint: string;
}[] = [
  {
    value: "chat",
    label: "Chat",
    hint: "Interactive support bots, assistants, multi-turn Q&A",
  },
  {
    value: "classification_extraction",
    label: "Classification / extraction",
    hint: "Tagging, routing, sentiment, structured JSON parsing",
  },
  {
    value: "summarisation",
    label: "Summarisation",
    hint: "Meeting digests, ticket recaps, document abstracts",
  },
  {
    value: "code_generation",
    label: "Code generation",
    hint: "PR reviews, test writing, synthesis, refactoring",
  },
  {
    value: "rag_qa",
    label: "RAG / Q&A",
    hint: "Retrieval-grounded answers over docs or knowledge bases",
  },
  {
    value: "agentic_multistep",
    label: "Agentic / multi-step",
    hint: "Tool calling, planning loops, autonomous workflows",
  },
];

export const QUALITY_REQUIREMENT_OPTIONS: readonly {
  value: QualityRequirement;
  label: string;
  hint: string;
}[] = [
  {
    value: "must_stay_frontier",
    label: "Must stay frontier",
    hint: "Highest reasoning & coding reliability",
  },
  {
    value: "good_enough",
    label: "Good enough is fine",
    hint: "Strong production balance of cost & quality",
  },
  {
    value: "cheapest_that_works",
    label: "Cheapest that works",
    hint: "Maximize savings on well-scoped tasks",
  },
];

export const PROVIDER_OPTIONS: readonly {
  value: ProviderId;
  label: string;
}[] = [
  { value: "openai", label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
  { value: "google", label: "Google Gemini" },
  { value: "mistral", label: "Mistral" },
  { value: "deepseek", label: "DeepSeek" },
  { value: "groq", label: "Groq (Open-Weight)" },
];

export interface WorkloadLineDraft {
  id: string;
  label: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixPercent: number;
  batchEligiblePercent: number;
  inferredFields: string[];
}

export type LineFieldErrorMap = Partial<
  Record<
    | "label"
    | "provider"
    | "modelId"
    | "requestsPerMonth"
    | "avgInputTokens"
    | "avgOutputTokens"
    | "taskType"
    | "qualityRequirement"
    | "repeatedPrefixPercent"
    | "batchEligiblePercent",
    string
  >
>;

export interface WorkloadValidationResult {
  isValid: boolean;
  validLines: WorkloadLineInput[];
  errorsByLineId: Record<string, LineFieldErrorMap>;
  totalErrorCount: number;
}

const PersistedDraftSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().max(120),
  provider: z.enum(PROVIDERS),
  modelId: z.string().min(1).max(120),
  requestsPerMonth: z.string().max(32),
  avgInputTokens: z.string().max(32),
  avgOutputTokens: z.string().max(32),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixPercent: z.number().min(0).max(100),
  batchEligiblePercent: z.number().min(0).max(100),
  inferredFields: z.array(z.string().max(64)).default([]),
});

export const PersistedWorkbenchStateSchema = z.object({
  plainEnglishText: z.string().max(5000),
  lines: z.array(PersistedDraftSchema).min(1).max(MAX_WORKLOAD_LINES),
});

export type PersistedWorkbenchState = z.infer<
  typeof PersistedWorkbenchStateSchema
>;

export function getAvailableModelsForProvider(
  provider: ProviderId,
): AvailableModelPricingRecord[] {
  return getAvailableModels().filter((model) => model.provider === provider);
}

let nextLineSequence = 2;

export function generateWorkloadLineId(prefix = "line"): string {
  const seq = nextLineSequence++;
  return `${prefix}-${seq}`;
}

export function createDefaultWorkloadLine(
  index = 1,
  idSuffix?: string,
): WorkloadLineDraft {
  return {
    id: idSuffix ? `line-${idSuffix}` : `line-${index}`,
    label: index === 1 ? "Primary Production Endpoint" : `Workload Line ${index}`,
    provider: "openai",
    modelId: "gpt-4o",
    requestsPerMonth: "40000",
    avgInputTokens: "1500",
    avgOutputTokens: "300",
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPercent: 40,
    batchEligiblePercent: 0,
    inferredFields: [],
  };
}

export function workloadLineToDraft(
  line: WorkloadLineInput,
): WorkloadLineDraft {
  const providerValue = (PROVIDERS as readonly string[]).includes(line.provider)
    ? (line.provider as ProviderId)
    : "openai";

  const modelsForProvider = getAvailableModelsForProvider(providerValue);
  const hasModel = modelsForProvider.some((m) => m.id === line.modelId);
  const resolvedModelId = hasModel
    ? line.modelId
    : (modelsForProvider[0]?.id ?? "gpt-4o");

  return {
    id: line.id,
    label: line.label,
    provider: providerValue,
    modelId: resolvedModelId,
    requestsPerMonth: String(line.requestsPerMonth),
    avgInputTokens: String(line.avgInputTokens),
    avgOutputTokens: String(line.avgOutputTokens),
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixPercent: Math.round(line.repeatedPrefixShare * 100),
    batchEligiblePercent: Math.round(line.batchEligibleShare * 100),
    inferredFields: [...line.inferredFields],
  };
}

function parseStrictInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num)) {
    return null;
  }
  return num;
}

export function validateSingleDraft(draft: WorkloadLineDraft): {
  parsed: WorkloadLineInput | null;
  errors: LineFieldErrorMap;
} {
  const errors: LineFieldErrorMap = {};

  if (!draft.label.trim()) {
    errors.label = "Enter a short label for this workload line.";
  }

  const modelRecord = findModelById(draft.modelId, draft.provider);
  if (!modelRecord || modelRecord.availability !== "available") {
    errors.modelId =
      "Select an available verified model from the catalog.";
  }

  const requests = parseStrictInteger(draft.requestsPerMonth);
  if (requests === null || requests < 0 || requests > 1_000_000_000) {
    errors.requestsPerMonth =
      "Enter a whole number between 0 and 1,000,000,000.";
  }

  const inputTokens = parseStrictInteger(draft.avgInputTokens);
  if (inputTokens === null || inputTokens < 1 || inputTokens > 2_000_000) {
    errors.avgInputTokens =
      "Enter a whole number between 1 and 2,000,000 tokens.";
  }

  const outputTokens = parseStrictInteger(draft.avgOutputTokens);
  if (outputTokens === null || outputTokens < 1 || outputTokens > 500_000) {
    errors.avgOutputTokens =
      "Enter a whole number between 1 and 500,000 tokens.";
  }

  if (
    !Number.isFinite(draft.repeatedPrefixPercent) ||
    draft.repeatedPrefixPercent < 0 ||
    draft.repeatedPrefixPercent > 100
  ) {
    errors.repeatedPrefixPercent = "Must be between 0% and 100%.";
  }

  if (
    !Number.isFinite(draft.batchEligiblePercent) ||
    draft.batchEligiblePercent < 0 ||
    draft.batchEligiblePercent > 100
  ) {
    errors.batchEligiblePercent = "Must be between 0% and 100%.";
  }

  if (Object.keys(errors).length > 0) {
    return { parsed: null, errors };
  }

  const schemaResult = WorkloadLineInputSchema.safeParse({
    id: draft.id,
    label: draft.label.trim(),
    provider: draft.provider,
    modelId: draft.modelId,
    requestsPerMonth: requests,
    avgInputTokens: inputTokens,
    avgOutputTokens: outputTokens,
    taskType: draft.taskType,
    qualityRequirement: draft.qualityRequirement,
    repeatedPrefixShare: Math.round(draft.repeatedPrefixPercent) / 100,
    batchEligibleShare: Math.round(draft.batchEligiblePercent) / 100,
    inferredFields: draft.inferredFields,
  });

  if (!schemaResult.success) {
    for (const issue of schemaResult.error.issues) {
      const key = issue.path[0] as keyof LineFieldErrorMap | undefined;
      if (key && !errors[key]) {
        errors[key] = issue.message;
      }
    }
    return { parsed: null, errors };
  }

  return { parsed: schemaResult.data, errors };
}

export function validateWorkloadDrafts(
  drafts: WorkloadLineDraft[],
): WorkloadValidationResult {
  const validLines: WorkloadLineInput[] = [];
  const errorsByLineId: Record<string, LineFieldErrorMap> = {};
  let totalErrorCount = 0;

  for (const draft of drafts) {
    const { parsed, errors } = validateSingleDraft(draft);
    const errorCount = Object.keys(errors).length;
    if (errorCount > 0 || !parsed) {
      errorsByLineId[draft.id] = errors;
      totalErrorCount += errorCount;
    } else {
      validLines.push(parsed);
    }
  }

  return {
    isValid: drafts.length > 0 && totalErrorCount === 0,
    validLines,
    errorsByLineId,
    totalErrorCount,
  };
}

export function parsePersistedWorkbenchState(
  rawJson: string | null,
): PersistedWorkbenchState | null {
  if (!rawJson) return null;
  try {
    const parsed: unknown = JSON.parse(rawJson);
    const validated = PersistedWorkbenchStateSchema.safeParse(parsed);
    if (!validated.success) {
      return null;
    }
    return validated.data;
  } catch {
    return null;
  }
}

export function computeWorkloadVolumeStats(drafts: WorkloadLineDraft[]): {
  totalRequests: number;
  totalInputTokensMillions: number;
  totalOutputTokensMillions: number;
} {
  let totalRequests = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  for (const draft of drafts) {
    const req = parseStrictInteger(draft.requestsPerMonth) ?? 0;
    const inp = parseStrictInteger(draft.avgInputTokens) ?? 0;
    const out = parseStrictInteger(draft.avgOutputTokens) ?? 0;
    totalRequests += req;
    totalInputTokens += req * inp;
    totalOutputTokens += req * out;
  }

  return {
    totalRequests,
    totalInputTokensMillions: totalInputTokens / 1_000_000,
    totalOutputTokensMillions: totalOutputTokens / 1_000_000,
  };
}
