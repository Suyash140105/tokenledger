import { z } from "zod";

export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const SPEND_BANDS = [
  "under_500",
  "500_to_2500",
  "2500_to_10000",
  "10000_to_50000",
  "over_50000",
] as const;

export type SpendBand = (typeof SPEND_BANDS)[number];

export const INTAKE_MODES = ["manual", "plain_english"] as const;
export type IntakeMode = (typeof INTAKE_MODES)[number];

export const LEAD_INTENTS = [
  "save_report",
  "meterline_call",
  "price_alert",
] as const;
export type LeadIntent = (typeof LEAD_INTENTS)[number];

export const WorkloadLineInputSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(120),
  provider: z.string().trim().min(1).max(64),
  modelId: z.string().trim().min(1).max(120),
  requestsPerMonth: z.number().int().min(0).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(1).max(500_000),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixShare: z.number().min(0).max(1),
  batchEligibleShare: z.number().min(0).max(1),
  inferredFields: z.array(z.string().max(64)).default([]),
});

export type WorkloadLineInput = z.infer<typeof WorkloadLineInputSchema>;

export interface LeverSavingsBreakdown {
  downgradeUsd: number;
  cachingUsd: number;
  batchUsd: number;
  routingUsd: number;
  committedCapacityUsd: number;
}

export interface ModelOptionSummary {
  provider: string;
  modelId: string;
  displayName: string;
  qualityTierLabel: "Frontier" | "Strong" | "Economy";
  monthlyBaselineUsd: number;
  monthlyOptimisedListUsd: number;
  tradeOff: string;
}

export interface LineAnalysisSummary {
  lineId: string;
  label: string;
  currentProvider: string;
  currentModelId: string;
  recommendedProvider: string;
  recommendedModelId: string;
  currentMonthlyUsd: number;
  optimisedMonthlyUsd: number;
  monthlySavingsUsd: number;
  reason: string;
  levers: LeverSavingsBreakdown;
  routingAssumedSplit?: number;
  routingTargetModelId?: string | null;
  topOptions?: ModelOptionSummary[];
}

export interface CostAnalysisSummary {
  engineVersion?: string;
  pricingSnapshotDate?: string;
  currentMonthlySpendUsd: number;
  optimisedMonthlySpendUsd: number;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
  meterlineCommittedSavingsUsd: number;
  levers: LeverSavingsBreakdown;
  lines: LineAnalysisSummary[];
}

export interface PublicReportRecord {
  slug: string;
  title: string | null;
  intakeMode: IntakeMode;
  workloadLines: WorkloadLineInput[];
  analysisResult: CostAnalysisSummary;
  currentMonthlySpendUsd: string;
  optimisedMonthlySpendUsd: string;
  monthlySavingsUsd: string;
  annualSavingsUsd: string;
  pricingSnapshotDate: string;
  createdAt: Date;
}
