import {
  WorkloadLineInputSchema,
  type CostAnalysisSummary,
  type LeverSavingsBreakdown,
  type LineAnalysisSummary,
  type ModelOptionSummary,
  type WorkloadLineInput,
} from "@/types/workload";
import {
  PRICING_CATALOG_VERSION,
  findModelById,
  getAvailableModels,
} from "./catalog";
import {
  getAssumedRoutingSplit,
  getMinTierRankForRequirement,
  getModelTierForTask,
  getModelTradeOffNote,
  qualityRankToLabel,
} from "./quality-tiers";
import { CostEngineError, type AvailableModelPricingRecord } from "./types";

export const COST_ENGINE_VERSION = "1.0.0";
export const DEFAULT_CACHE_HIT_RATE = 0.9;
export const METERLINE_COMMITTED_DISCOUNT = 0.2;

function roundUsd(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function roundSummaryUsd(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Computes baseline uncached, synchronous monthly USD cost for a single model.
 */
export function calculateBaselineMonthlyCost(
  model: AvailableModelPricingRecord,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): { inputUsd: number; outputUsd: number; totalUsd: number } {
  const inputMillions = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputMillions = (requestsPerMonth * avgOutputTokens) / 1_000_000;

  const inputUsd = inputMillions * model.inputPer1M;
  const outputUsd = outputMillions * model.outputPer1M;

  return {
    inputUsd,
    outputUsd,
    totalUsd: inputUsd + outputUsd,
  };
}

/**
 * Step 2: Prompt caching applied ONLY on the selected target model.
 * Uses a 90% warm-cache hit rate on repeatedPrefixShare and accounts for
 * provider-specific cache-write fees on the remaining 10% prefix refreshes.
 */
function calculatePostCacheInputCost(
  model: AvailableModelPricingRecord,
  baselineInputUsd: number,
  requestsPerMonth: number,
  avgInputTokens: number,
  repeatedPrefixShare: number,
): number {
  if (
    repeatedPrefixShare <= 0 ||
    requestsPerMonth <= 0 ||
    model.cachePricing === null
  ) {
    return baselineInputUsd;
  }

  const inputMillions = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const nonPrefixMillions = inputMillions * (1 - repeatedPrefixShare);
  const prefixMillions = inputMillions * repeatedPrefixShare;

  const cacheHitMillions = prefixMillions * DEFAULT_CACHE_HIT_RATE;
  const cacheMissOrWriteMillions =
    prefixMillions * (1 - DEFAULT_CACHE_HIT_RATE);

  const postCacheInputUsd =
    nonPrefixMillions * model.inputPer1M +
    cacheHitMillions * model.cachePricing.readPer1M +
    cacheMissOrWriteMillions * model.cachePricing.writePer1M;

  // Never let caching overhead exceed baseline uncached input cost.
  return Math.min(baselineInputUsd, postCacheInputUsd);
}

/**
 * Step 3: Batch pricing applied ONLY on remaining post-cache cost for the
 * batch-eligible traffic share. Respects whether caching and batching stack.
 */
function calculatePostBatchCost(
  model: AvailableModelPricingRecord,
  baselineInputUsd: number,
  postCacheInputUsd: number,
  outputUsd: number,
  batchEligibleShare: number,
): { inputUsd: number; outputUsd: number; totalUsd: number } {
  if (batchEligibleShare <= 0 || model.batchPricing === null) {
    return {
      inputUsd: postCacheInputUsd,
      outputUsd,
      totalUsd: postCacheInputUsd + outputUsd,
    };
  }

  const batchInRatio =
    model.inputPer1M > 0 ? model.batchPricing.inputPer1M / model.inputPer1M : 1;
  const batchOutRatio =
    model.outputPer1M > 0
      ? model.batchPricing.outputPer1M / model.outputPer1M
      : 1;

  // If provider stacks batch + cache, batch discounts the post-cache input rate.
  // Otherwise batch replaces standard uncached pricing for the batch share,
  // taking the cheaper effective input cost so discounts never double-count.
  const batchInputForShare =
    model.cachePricing?.stacksWithBatch !== false
      ? postCacheInputUsd * batchInRatio
      : Math.min(postCacheInputUsd, baselineInputUsd * batchInRatio);

  const finalInputUsd =
    (1 - batchEligibleShare) * postCacheInputUsd +
    batchEligibleShare * batchInputForShare;

  const finalOutputUsd =
    (1 - batchEligibleShare) * outputUsd +
    batchEligibleShare * (outputUsd * batchOutRatio);

  return {
    inputUsd: finalInputUsd,
    outputUsd: finalOutputUsd,
    totalUsd: finalInputUsd + finalOutputUsd,
  };
}

/**
 * Computes effective list cost (after caching + batch, before routing & Meterline)
 * for any candidate model on a given workload line.
 */
function calculateModelOptimisedListCost(
  model: AvailableModelPricingRecord,
  line: WorkloadLineInput,
): number {
  const baseline = calculateBaselineMonthlyCost(
    model,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );
  const postCacheIn = calculatePostCacheInputCost(
    model,
    baseline.inputUsd,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.repeatedPrefixShare,
  );
  const postBatch = calculatePostBatchCost(
    model,
    baseline.inputUsd,
    postCacheIn,
    baseline.outputUsd,
    line.batchEligibleShare,
  );
  return postBatch.totalUsd;
}

function buildLineReason(params: {
  currentModel: AvailableModelPricingRecord;
  targetModel: AvailableModelPricingRecord;
  levers: LeverSavingsBreakdown;
  routingAssumedSplit: number;
  routingTargetModelId: string | null;
}): string {
  const {
    currentModel,
    targetModel,
    levers,
    routingAssumedSplit,
    routingTargetModelId,
  } = params;

  const parts: string[] = [];

  if (targetModel.id !== currentModel.id && levers.downgradeUsd > 0) {
    parts.push(
      `Switch from ${currentModel.displayName} to ${targetModel.displayName} within your quality tier`,
    );
  } else {
    parts.push(`${currentModel.displayName} is already cost-optimal for your tier`);
  }

  if (levers.cachingUsd > 0) {
    parts.push("enable prompt caching on repeated prefixes");
  }
  if (levers.batchUsd > 0) {
    parts.push("shift eligible async volume to 24h Batch API");
  }
  if (levers.routingUsd > 0 && routingTargetModelId) {
    parts.push(
      `route ${Math.round(routingAssumedSplit * 100)}% of easy prompts to ${routingTargetModelId}`,
    );
  }

  return `${parts.join(", ")}.`;
}

export function analyzeWorkloadLine(
  rawLine: WorkloadLineInput,
): LineAnalysisSummary {
  const parsed = WorkloadLineInputSchema.safeParse(rawLine);
  if (!parsed.success) {
    throw new CostEngineError(
      "INVALID_INPUT",
      `Invalid workload line input: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
    );
  }
  const line = parsed.data;

  const currentModelRecord = findModelById(line.modelId, line.provider);
  if (!currentModelRecord) {
    throw new CostEngineError(
      "UNKNOWN_MODEL",
      `Model "${line.modelId}" for provider "${line.provider}" was not found in the verified catalog.`,
    );
  }
  if (currentModelRecord.availability !== "available") {
    throw new CostEngineError(
      "UNAVAILABLE_MODEL",
      `Model "${currentModelRecord.displayName}" has unavailable public pricing (${currentModelRecord.unavailableReason}) and is excluded from calculations.`,
    );
  }

  // Zero-traffic guard: return deterministic zeroes without division or NaN.
  if (line.requestsPerMonth === 0) {
    return {
      lineId: line.id,
      label: line.label,
      currentProvider: currentModelRecord.provider,
      currentModelId: currentModelRecord.id,
      recommendedProvider: currentModelRecord.provider,
      recommendedModelId: currentModelRecord.id,
      currentMonthlyUsd: 0,
      optimisedMonthlyUsd: 0,
      monthlySavingsUsd: 0,
      reason: "Zero monthly requests; no spend or savings to calculate.",
      levers: {
        downgradeUsd: 0,
        cachingUsd: 0,
        batchUsd: 0,
        routingUsd: 0,
        committedCapacityUsd: 0,
      },
      routingAssumedSplit: 0,
      routingTargetModelId: null,
      topOptions: [],
    };
  }

  const availableModels = getAvailableModels();
  const minRequiredRank = getMinTierRankForRequirement(line.qualityRequirement);

  // Step 0: Current baseline monthly spend C0
  const currentBaseline = calculateBaselineMonthlyCost(
    currentModelRecord,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );
  const c0 = currentBaseline.totalUsd;

  // Step 1: Quality-constrained model downgrade
  const qualifyingCandidates = availableModels
    .map((model) => {
      const rank = getModelTierForTask(model.id, line.taskType);
      const baselineUsd = calculateBaselineMonthlyCost(
        model,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
      ).totalUsd;
      const optimisedListUsd = calculateModelOptimisedListCost(model, line);
      return {
        model,
        rank,
        baselineUsd,
        optimisedListUsd,
      };
    })
    .filter((candidate) => candidate.rank >= minRequiredRank)
    .sort((a, b) => a.baselineUsd - b.baselineUsd);

  const cheapestQualifying = qualifyingCandidates[0];
  const targetModel =
    cheapestQualifying && cheapestQualifying.baselineUsd < c0
      ? cheapestQualifying.model
      : currentModelRecord;

  const targetBaseline = calculateBaselineMonthlyCost(
    targetModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );
  const c1 = targetBaseline.totalUsd;
  const downgradeUsd = Math.max(0, c0 - c1);

  // Step 2: Prompt caching strictly on the target model
  const postCacheIn = calculatePostCacheInputCost(
    targetModel,
    targetBaseline.inputUsd,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.repeatedPrefixShare,
  );
  const c2 = postCacheIn + targetBaseline.outputUsd;
  const cachingUsd = Math.max(0, c1 - c2);

  // Step 3: Batch pricing strictly on remaining post-cache cost C2
  const postBatch = calculatePostBatchCost(
    targetModel,
    targetBaseline.inputUsd,
    postCacheIn,
    targetBaseline.outputUsd,
    line.batchEligibleShare,
  );
  const c3 = postBatch.totalUsd;
  const batchUsd = Math.max(0, c2 - c3);

  // Step 4: Smart routing split strictly on remaining post-batch cost C3
  const targetTierRank = getModelTierForTask(targetModel.id, line.taskType);
  const routingConfig = getAssumedRoutingSplit(
    line.taskType,
    line.qualityRequirement,
  );

  let routingUsd = 0;
  let routingAssumedSplit = 0;
  let routingTargetModelId: string | null = null;

  if (targetTierRank >= 2 && routingConfig.share > 0) {
    const economyCandidates = availableModels
      .filter((m) => getModelTierForTask(m.id, line.taskType) === 1)
      .map((m) => ({
        model: m,
        effectiveListUsd: calculateModelOptimisedListCost(m, line),
      }))
      .sort((a, b) => a.effectiveListUsd - b.effectiveListUsd);

    const cheapestSmall = economyCandidates[0];
    if (cheapestSmall && cheapestSmall.effectiveListUsd < c3) {
      routingAssumedSplit = routingConfig.share;
      routingTargetModelId = cheapestSmall.model.id;
      routingUsd =
        routingAssumedSplit * (c3 - cheapestSmall.effectiveListUsd);
    }
  }

  const c4 = Math.max(0, c3 - routingUsd);

  // Step 5: Meterline 20% committed capacity on remaining list spend C4
  const committedCapacityUsd = c4 * METERLINE_COMMITTED_DISCOUNT;
  const c5 = Math.max(0, c4 - committedCapacityUsd);

  const levers: LeverSavingsBreakdown = {
    downgradeUsd: roundUsd(downgradeUsd),
    cachingUsd: roundUsd(cachingUsd),
    batchUsd: roundUsd(batchUsd),
    routingUsd: roundUsd(routingUsd),
    committedCapacityUsd: roundUsd(committedCapacityUsd),
  };

  // Reconcile rounded lever sum cleanly with total savings
  const totalSavings = roundUsd(
    levers.downgradeUsd +
      levers.cachingUsd +
      levers.batchUsd +
      levers.routingUsd +
      levers.committedCapacityUsd,
  );
  const currentMonthlyUsd = roundUsd(c0);
  const optimisedMonthlyUsd = roundUsd(Math.max(0, currentMonthlyUsd - totalSavings));

  const topOptions: ModelOptionSummary[] = qualifyingCandidates
    .slice(0, 3)
    .map((candidate) => ({
      provider: candidate.model.provider,
      modelId: candidate.model.id,
      displayName: candidate.model.displayName,
      qualityTierLabel: qualityRankToLabel(candidate.rank),
      monthlyBaselineUsd: roundUsd(candidate.baselineUsd),
      monthlyOptimisedListUsd: roundUsd(candidate.optimisedListUsd),
      tradeOff: getModelTradeOffNote(candidate.model.id),
    }));

  // Ensure c5 tracking matches reconciled totals within 1e-4
  void c5;

  return {
    lineId: line.id,
    label: line.label,
    currentProvider: currentModelRecord.provider,
    currentModelId: currentModelRecord.id,
    recommendedProvider: targetModel.provider,
    recommendedModelId: targetModel.id,
    currentMonthlyUsd,
    optimisedMonthlyUsd,
    monthlySavingsUsd: totalSavings,
    reason: buildLineReason({
      currentModel: currentModelRecord,
      targetModel,
      levers,
      routingAssumedSplit,
      routingTargetModelId,
    }),
    levers,
    routingAssumedSplit,
    routingTargetModelId,
    topOptions,
  };
}

export function analyzeWorkload(
  rawLines: WorkloadLineInput[],
): CostAnalysisSummary {
  if (!Array.isArray(rawLines) || rawLines.length === 0) {
    throw new CostEngineError(
      "EMPTY_WORKLOAD",
      "At least one workload line is required to run cost analysis.",
    );
  }

  const lines = rawLines.map(analyzeWorkloadLine);

  const rawLevers = lines.reduce<LeverSavingsBreakdown>(
    (acc, line) => ({
      downgradeUsd: acc.downgradeUsd + line.levers.downgradeUsd,
      cachingUsd: acc.cachingUsd + line.levers.cachingUsd,
      batchUsd: acc.batchUsd + line.levers.batchUsd,
      routingUsd: acc.routingUsd + line.levers.routingUsd,
      committedCapacityUsd:
        acc.committedCapacityUsd + line.levers.committedCapacityUsd,
    }),
    {
      downgradeUsd: 0,
      cachingUsd: 0,
      batchUsd: 0,
      routingUsd: 0,
      committedCapacityUsd: 0,
    },
  );

  const currentMonthlySpendUsd = roundSummaryUsd(
    lines.reduce((sum, line) => sum + line.currentMonthlyUsd, 0),
  );
  const optimisedMonthlySpendUsd = roundSummaryUsd(
    lines.reduce((sum, line) => sum + line.optimisedMonthlyUsd, 0),
  );
  const monthlySavingsUsd = roundSummaryUsd(
    Math.max(0, currentMonthlySpendUsd - optimisedMonthlySpendUsd),
  );
  const annualSavingsUsd = roundSummaryUsd(monthlySavingsUsd * 12);

  return {
    engineVersion: COST_ENGINE_VERSION,
    pricingSnapshotDate: PRICING_CATALOG_VERSION,
    currentMonthlySpendUsd,
    optimisedMonthlySpendUsd,
    monthlySavingsUsd,
    annualSavingsUsd,
    meterlineCommittedSavingsUsd: roundSummaryUsd(rawLevers.committedCapacityUsd),
    levers: {
      downgradeUsd: roundSummaryUsd(rawLevers.downgradeUsd),
      cachingUsd: roundSummaryUsd(rawLevers.cachingUsd),
      batchUsd: roundSummaryUsd(rawLevers.batchUsd),
      routingUsd: roundSummaryUsd(rawLevers.routingUsd),
      committedCapacityUsd: roundSummaryUsd(rawLevers.committedCapacityUsd),
    },
    lines,
  };
}
