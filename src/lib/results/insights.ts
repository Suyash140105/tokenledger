import { findModelById } from "@/lib/pricing";
import type {
  CostAnalysisSummary,
  LeverSavingsBreakdown,
  LineAnalysisSummary,
  WorkloadLineInput,
} from "@/types/workload";

export const HIGH_SAVINGS_THRESHOLD_USD = 1_000;
export const LOW_SAVINGS_THRESHOLD_USD = 50;
const MEANINGFUL_OPTIMIZATION_EPSILON = 0.01;

export type LeverKey = keyof LeverSavingsBreakdown;

export interface LeverChartItem {
  key: LeverKey;
  label: string;
  shortLabel: string;
  amountUsd: number;
  /** Percentage of total monthly savings (0..100). */
  shareOfSavingsPercent: number;
  /** Percentage of baseline current monthly spend (0..100). */
  shareOfBaselinePercent: number;
  description: string;
  colorClass: string;
  hexColor: string;
  isCommittedDiscount: boolean;
}

export interface ResultsOutcomeClassification {
  currentMonthlySpendUsd: number;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
  savingsPercentOfSpend: number;
  listOptimizationSavingsUsd: number;
  committedCapacitySavingsUsd: number;
  hasOptimizationLevers: boolean;
  isZeroSpend: boolean;
  isHighSavings: boolean;
  isLowSavings: boolean;
  isAlreadyEfficient: boolean;
  showMeterlineOffer: boolean;
  showPriceAlertAlternative: boolean;
}

export interface ResolvedModelDisplay {
  provider: string;
  providerDisplayName: string;
  modelId: string;
  displayName: string;
}

export interface LineRecommendationDisplay {
  line: LineAnalysisSummary;
  inputLine?: WorkloadLineInput;
  currentModel: ResolvedModelDisplay;
  recommendedModel: ResolvedModelDisplay;
  routingTargetModel: ResolvedModelDisplay | null;
  hasModelChange: boolean;
  hasAnyOptimizationLever: boolean;
  savingsPercent: number;
  explanation: string;
  listOptimizationSavingsUsd: number;
}

const PROVIDER_FALLBACK_NAMES: Record<string, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq",
};

function roundPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(100, Math.round(value * 10) / 10);
}

function roundUsdCents(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatSavingsPercent(
  savingsUsd: number,
  baselineUsd: number,
): number {
  if (!Number.isFinite(savingsUsd) || !Number.isFinite(baselineUsd) || baselineUsd <= 0) {
    return 0;
  }
  return roundPercent((savingsUsd / baselineUsd) * 100);
}

export function resolveModelDisplay(
  provider: string,
  modelId: string,
): ResolvedModelDisplay {
  const record = findModelById(modelId, provider);
  if (record) {
    return {
      provider: record.provider,
      providerDisplayName: record.providerDisplayName,
      modelId: record.id,
      displayName: record.displayName,
    };
  }
  return {
    provider,
    providerDisplayName: PROVIDER_FALLBACK_NAMES[provider] ?? provider,
    modelId,
    displayName: modelId,
  };
}

export function classifyResultsOutcome(
  analysis: CostAnalysisSummary,
): ResultsOutcomeClassification {
  const current = Math.max(0, analysis.currentMonthlySpendUsd);
  const monthlySavings = Math.max(0, analysis.monthlySavingsUsd);
  const annualSavings = Math.max(0, analysis.annualSavingsUsd);

  const listOptimizationSavingsUsd = roundUsdCents(
    Math.max(0, analysis.levers.downgradeUsd) +
      Math.max(0, analysis.levers.cachingUsd) +
      Math.max(0, analysis.levers.batchUsd) +
      Math.max(0, analysis.levers.routingUsd),
  );
  const committedCapacitySavingsUsd = roundUsdCents(
    Math.max(0, analysis.levers.committedCapacityUsd),
  );

  const isZeroSpend = current <= 0;
  const hasOptimizationLevers =
    listOptimizationSavingsUsd >= MEANINGFUL_OPTIMIZATION_EPSILON;
  const isAlreadyEfficient = !isZeroSpend && !hasOptimizationLevers;
  const isLowSavings =
    !isZeroSpend && monthlySavings < LOW_SAVINGS_THRESHOLD_USD;
  const isHighSavings =
    !isZeroSpend && monthlySavings > HIGH_SAVINGS_THRESHOLD_USD;

  return {
    currentMonthlySpendUsd: current,
    monthlySavingsUsd: monthlySavings,
    annualSavingsUsd: annualSavings,
    savingsPercentOfSpend: formatSavingsPercent(monthlySavings, current),
    listOptimizationSavingsUsd,
    committedCapacitySavingsUsd,
    hasOptimizationLevers,
    isZeroSpend,
    isHighSavings,
    isLowSavings,
    isAlreadyEfficient,
    showMeterlineOffer: isHighSavings,
    showPriceAlertAlternative: isZeroSpend || isLowSavings || isAlreadyEfficient,
  };
}

export function buildLeverChartItems(
  levers: LeverSavingsBreakdown,
  currentMonthlySpendUsd: number,
): LeverChartItem[] {
  const downgradeUsd = roundUsdCents(Math.max(0, levers.downgradeUsd));
  const cachingUsd = roundUsdCents(Math.max(0, levers.cachingUsd));
  const batchUsd = roundUsdCents(Math.max(0, levers.batchUsd));
  const routingUsd = roundUsdCents(Math.max(0, levers.routingUsd));
  const committedCapacityUsd = roundUsdCents(
    Math.max(0, levers.committedCapacityUsd),
  );

  const totalSavings = roundUsdCents(
    downgradeUsd + cachingUsd + batchUsd + routingUsd + committedCapacityUsd,
  );

  const entries: Omit<
    LeverChartItem,
    "shareOfSavingsPercent" | "shareOfBaselinePercent"
  >[] = [
    {
      key: "downgradeUsd",
      label: "Model downgrade",
      shortLabel: "Downgrade",
      amountUsd: downgradeUsd,
      description:
        "Switch to the cheapest verified model meeting your task quality tier.",
      colorClass: "bg-[#0b1220]",
      hexColor: "#0b1220",
      isCommittedDiscount: false,
    },
    {
      key: "cachingUsd",
      label: "Prompt caching",
      shortLabel: "Caching",
      amountUsd: cachingUsd,
      description:
        "Cache repeated prefixes on the target model only (never the replaced model).",
      colorClass: "bg-[#047857]",
      hexColor: "#047857",
      isCommittedDiscount: false,
    },
    {
      key: "batchUsd",
      label: "Batch processing",
      shortLabel: "Batch",
      amountUsd: batchUsd,
      description:
        "Shift 24h-flexible traffic to Batch API on remaining post-cache cost.",
      colorClass: "bg-[#0f766e]",
      hexColor: "#0f766e",
      isCommittedDiscount: false,
    },
    {
      key: "routingUsd",
      label: "Smart routing",
      shortLabel: "Routing",
      amountUsd: routingUsd,
      description:
        "Route the assumed share of easy prompts to an Economy-tier model.",
      colorClass: "bg-[#b45309]",
      hexColor: "#b45309",
      isCommittedDiscount: false,
    },
    {
      key: "committedCapacityUsd",
      label: "Meterline committed capacity (20%)",
      shortLabel: "Committed (20%)",
      amountUsd: committedCapacityUsd,
      description:
        "Flat 20% Meterline committed-use discount applied last on remaining spend.",
      colorClass: "bg-[#475569]",
      hexColor: "#475569",
      isCommittedDiscount: true,
    },
  ];

  return entries.map((entry) => ({
    ...entry,
    shareOfSavingsPercent: formatSavingsPercent(entry.amountUsd, totalSavings),
    shareOfBaselinePercent: formatSavingsPercent(
      entry.amountUsd,
      currentMonthlySpendUsd,
    ),
  }));
}

export function buildLineRecommendationDisplay(
  line: LineAnalysisSummary,
  inputLine?: WorkloadLineInput,
): LineRecommendationDisplay {
  const currentModel = resolveModelDisplay(
    line.currentProvider,
    line.currentModelId,
  );
  const recommendedModel = resolveModelDisplay(
    line.recommendedProvider,
    line.recommendedModelId,
  );
  const routingTargetModel = line.routingTargetModelId
    ? resolveModelDisplay("", line.routingTargetModelId)
    : null;

  const hasModelChange = line.currentModelId !== line.recommendedModelId;
  const listOptimizationSavingsUsd = roundUsdCents(
    Math.max(0, line.levers.downgradeUsd) +
      Math.max(0, line.levers.cachingUsd) +
      Math.max(0, line.levers.batchUsd) +
      Math.max(0, line.levers.routingUsd),
  );
  const hasAnyOptimizationLever =
    listOptimizationSavingsUsd >= MEANINGFUL_OPTIMIZATION_EPSILON;

  // Replace raw routing target ID with human-readable display name when available.
  const explanation =
    line.routingTargetModelId && routingTargetModel
      ? line.reason.replace(
          line.routingTargetModelId,
          routingTargetModel.displayName,
        )
      : line.reason;

  return {
    line,
    inputLine,
    currentModel,
    recommendedModel,
    routingTargetModel,
    hasModelChange,
    hasAnyOptimizationLever,
    savingsPercent: formatSavingsPercent(
      line.monthlySavingsUsd,
      line.currentMonthlyUsd,
    ),
    explanation,
    listOptimizationSavingsUsd,
  };
}

export function sumLeverChartItems(items: LeverChartItem[]): number {
  return roundUsdCents(items.reduce((sum, item) => sum + item.amountUsd, 0));
}
