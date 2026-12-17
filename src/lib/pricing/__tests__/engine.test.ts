import { describe, expect, it } from "vitest";
import {
  COST_ENGINE_VERSION,
  MODEL_PRICING_CATALOG,
  PROVIDERS,
  PRICING_CATALOG_VERSION,
  CostEngineError,
  analyzeWorkload,
  analyzeWorkloadLine,
  calculateBaselineMonthlyCost,
  findModelById,
  getAvailableModels,
  getModelsByProvider,
  getUnavailableModels,
} from "@/lib/pricing";
import type { WorkloadLineInput } from "@/types/workload";

function makeLine(
  overrides: Partial<WorkloadLineInput> = {},
): WorkloadLineInput {
  return {
    id: "line-1",
    label: "Support Chat",
    provider: "openai",
    modelId: "gpt-4o",
    requestsPerMonth: 100_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 200,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0,
    batchEligibleShare: 0,
    inferredFields: [],
    ...overrides,
  };
}

describe("Pricing Catalog Integrity", () => {
  it("covers all six required providers with flagship, mid_tier, and smallest entries", () => {
    for (const provider of PROVIDERS) {
      const models = getModelsByProvider(provider);
      const tiers = new Set(models.map((m) => m.tier));
      expect(tiers.has("flagship")).toBe(true);
      expect(tiers.has("mid_tier")).toBe(true);
      expect(tiers.has("smallest")).toBe(true);
    }
  });

  it("includes official source metadata on every record and excludes unavailable models from recommendations", () => {
    for (const record of MODEL_PRICING_CATALOG) {
      expect(record.currency).toBe("USD");
      expect(record.pricingUnit).toBe("per_1m_tokens");
      expect(record.sourceUrl).toMatch(/^https:\/\//);
      expect(record.dateVerified).toBe(PRICING_CATALOG_VERSION);
    }

    const availableIds = new Set(getAvailableModels().map((m) => m.id));
    const unavailable = getUnavailableModels();
    expect(unavailable.length).toBeGreaterThanOrEqual(3);
    for (const model of unavailable) {
      expect(availableIds.has(model.id)).toBe(false);
    }
  });
});

describe("Deterministic Cost Engine", () => {
  it("1. calculates exact basic input/output baseline cost", () => {
    const gpt4o = findModelById("gpt-4o", "openai");
    expect(gpt4o?.availability).toBe("available");
    if (!gpt4o || gpt4o.availability !== "available") return;

    // 100,000 reqs * 1,000 input = 100M input tokens * $2.50 = $250.00
    // 100,000 reqs * 200 output  = 20M output tokens * $10.00 = $200.00
    const baseline = calculateBaselineMonthlyCost(gpt4o, 100_000, 1_000, 200);
    expect(baseline.inputUsd).toBeCloseTo(250, 6);
    expect(baseline.outputUsd).toBeCloseTo(200, 6);
    expect(baseline.totalUsd).toBeCloseTo(450, 6);

    const analysis = analyzeWorkloadLine(makeLine());
    expect(analysis.currentMonthlyUsd).toBeCloseTo(450, 4);
  });

  it("2. enforces quality-constrained model downgrade without downgrading below requirement", () => {
    // Balanced output Frontier code generation: DeepSeek-V4-Pro ($211.20) is cheapest Tier 3 vs Opus 5.5 ($800)
    const frontierLine = makeLine({
      provider: "anthropic",
      modelId: "claude-opus-5-5",
      taskType: "code_generation",
      qualityRequirement: "must_stay_frontier",
    });
    const frontierResult = analyzeWorkloadLine(frontierLine);
    expect(frontierResult.recommendedModelId).toBe("deepseek-v4-pro");
    expect(frontierResult.levers.downgradeUsd).toBeCloseTo(800 - 211.2, 4);

    // Input-heavy Frontier task (10,000 in / 50 out): GPT-5 ($1.25/$10 = $1300) beats DeepSeek-V4-Pro ($1.32/$3.96 = $1339.80)
    const inputHeavyFrontier = analyzeWorkloadLine(
      makeLine({
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        avgInputTokens: 10_000,
        avgOutputTokens: 50,
        taskType: "rag_qa",
        qualityRequirement: "must_stay_frontier",
      }),
    );
    expect(inputHeavyFrontier.recommendedModelId).toBe("gpt-5");
    expect(inputHeavyFrontier.levers.downgradeUsd).toBeGreaterThan(0);

    // Already on cheapest Economy model (Ministral 3 3B for balanced tokens) -> zero downgrade savings
    const economyLine = makeLine({
      provider: "mistral",
      modelId: "ministral-3b-latest",
      avgInputTokens: 1_000,
      avgOutputTokens: 1_000,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
    });
    const economyResult = analyzeWorkloadLine(economyLine);
    expect(economyResult.recommendedModelId).toBe("ministral-3b-latest");
    expect(economyResult.levers.downgradeUsd).toBe(0);
  });

  it("3. applies prompt caching using provider-specific read/write rates and skips unsupported models", () => {
    // Input-heavy workload (2,000 in / 100 out) keeps GPT-5 Nano as cheapest Economy model:
    // 200M input * $0.05 = $10.00, 10M output * $0.40 = $4.00 -> baseline $14.00
    // 80% repeated prefix (160M), 90% cache hit:
    //   40M non-prefix * $0.05  = $2.00
    //   144M cache hit * $0.005 = $0.72
    //   16M cache write * $0.05 = $0.80
    //   Post-cache input = $3.52 -> caching savings = $10.00 - $3.52 = $6.48
    const cachedResult = analyzeWorkloadLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-5-nano",
        avgInputTokens: 2_000,
        avgOutputTokens: 100,
        taskType: "chat",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.8,
      }),
    );
    expect(cachedResult.recommendedModelId).toBe("gpt-5-nano");
    expect(cachedResult.levers.downgradeUsd).toBe(0);
    expect(cachedResult.levers.cachingUsd).toBeCloseTo(6.48, 4);

    // Ministral 3 3B has null cachePricing -> caching savings must be 0
    const noCacheModelResult = analyzeWorkloadLine(
      makeLine({
        provider: "mistral",
        modelId: "ministral-3b-latest",
        avgInputTokens: 1_000,
        avgOutputTokens: 1_000,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.8,
      }),
    );
    expect(noCacheModelResult.recommendedModelId).toBe("ministral-3b-latest");
    expect(noCacheModelResult.levers.cachingUsd).toBe(0);
  });

  it("4. applies batch pricing on eligible share and marks unsupported batch models as 0", () => {
    // GPT-5 Nano (2,000 in / 100 out): $14.00 baseline; 50% batch eligible at 50% off -> $3.50 batch savings
    const batchResult = analyzeWorkloadLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-5-nano",
        avgInputTokens: 2_000,
        avgOutputTokens: 100,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        batchEligibleShare: 0.5,
      }),
    );
    expect(batchResult.recommendedModelId).toBe("gpt-5-nano");
    expect(batchResult.levers.batchUsd).toBeCloseTo(3.5, 4);

    // DeepSeek-V4-Pro has no 24h Batch API (batchPricing: null) -> 0 batch savings when kept
    const deepseekNoBatch = analyzeWorkloadLine(
      makeLine({
        provider: "deepseek",
        modelId: "deepseek-v4-pro",
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        batchEligibleShare: 1.0,
      }),
    );
    expect(deepseekNoBatch.recommendedModelId).toBe("deepseek-v4-pro");
    expect(deepseekNoBatch.levers.batchUsd).toBe(0);
  });

  it("5. applies smart routing split only when target model is Tier 2 or Tier 3", () => {
    // Input-heavy Frontier chat -> GPT-5 target (Tier 3), routing shifts 20% easy requests toward Economy tier
    const frontierChat = analyzeWorkloadLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-5",
        avgInputTokens: 10_000,
        avgOutputTokens: 50,
        taskType: "chat",
        qualityRequirement: "must_stay_frontier",
      }),
    );
    expect(frontierChat.recommendedModelId).toBe("gpt-5");
    expect(frontierChat.routingAssumedSplit).toBe(0.2);
    expect(frontierChat.levers.routingUsd).toBeGreaterThan(0);

    // Already Tier 1 (cheapest_that_works) -> routing must be 0
    const economyChat = analyzeWorkloadLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-5-nano",
        avgInputTokens: 2_000,
        avgOutputTokens: 100,
        taskType: "chat",
        qualityRequirement: "cheapest_that_works",
      }),
    );
    expect(economyChat.levers.routingUsd).toBe(0);
    expect(economyChat.routingAssumedSplit).toBe(0);
  });

  it("6. applies Meterline 20% committed-capacity discount on remaining post-routing list spend", () => {
    // GPT-5 Nano (2,000 in / 100 out) with 0% cache, 0% batch, 0% routing:
    // C4 = $14.00 -> 20% committed = $2.80 -> final = $11.20
    const result = analyzeWorkloadLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-5-nano",
        avgInputTokens: 2_000,
        avgOutputTokens: 100,
        taskType: "chat",
        qualityRequirement: "cheapest_that_works",
      }),
    );
    expect(result.currentMonthlyUsd).toBeCloseTo(14, 4);
    expect(result.levers.committedCapacityUsd).toBeCloseTo(2.8, 4);
    expect(result.optimisedMonthlyUsd).toBeCloseTo(11.2, 4);
  });

  it("7. handles zero traffic cleanly and rejects invalid, unknown, or unavailable inputs", () => {
    const zeroResult = analyzeWorkload([makeLine({ requestsPerMonth: 0 })]);
    expect(zeroResult.engineVersion).toBe(COST_ENGINE_VERSION);
    expect(zeroResult.currentMonthlySpendUsd).toBe(0);
    expect(zeroResult.optimisedMonthlySpendUsd).toBe(0);
    expect(zeroResult.monthlySavingsUsd).toBe(0);
    expect(zeroResult.annualSavingsUsd).toBe(0);

    expect(() => analyzeWorkload([])).toThrowError(CostEngineError);

    expect(() =>
      analyzeWorkloadLine(makeLine({ requestsPerMonth: -5 })),
    ).toThrowError(CostEngineError);

    expect(() =>
      analyzeWorkloadLine(makeLine({ repeatedPrefixShare: 1.5 })),
    ).toThrowError(CostEngineError);

    expect(() =>
      analyzeWorkloadLine(makeLine({ modelId: "non-existent-model" })),
    ).toThrowError(CostEngineError);

    // Unavailable Groq Llama 3.3 70B must be rejected, never silently approximated
    expect(() =>
      analyzeWorkloadLine(
        makeLine({
          provider: "groq",
          modelId: "llama-3.3-70b-versatile",
        }),
      ),
    ).toThrowError(/unavailable public pricing/i);
  });

  it("8. never double-counts levers across downgrade, caching, batching, routing, and committed capacity", () => {
    // Compare GPT-4o (2,000 in / 100 out => $600) downgraded to GPT-5 Nano ($14)
    const noPrefixOrBatch = analyzeWorkloadLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-4o",
        avgInputTokens: 2_000,
        avgOutputTokens: 100,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0,
        batchEligibleShare: 0,
      }),
    );

    const withPrefixAndBatch = analyzeWorkloadLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-4o",
        avgInputTokens: 2_000,
        avgOutputTokens: 100,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.8,
        batchEligibleShare: 1.0,
      }),
    );

    expect(withPrefixAndBatch.recommendedModelId).toBe("gpt-5-nano");

    // Downgrade savings remain identical ($600 - $14 = $586)
    expect(withPrefixAndBatch.levers.downgradeUsd).toBeCloseTo(
      noPrefixOrBatch.levers.downgradeUsd,
      4,
    );
    expect(withPrefixAndBatch.levers.downgradeUsd).toBeCloseTo(586, 4);

    // Caching savings apply ONLY on target model GPT-5 Nano ($6.48), NEVER on replaced GPT-4o
    expect(withPrefixAndBatch.levers.cachingUsd).toBeCloseTo(6.48, 4);

    // Batch savings apply ONLY on remaining post-cache cost C2 ($14 - $6.48 = $7.52 -> 50% = $3.76)
    expect(withPrefixAndBatch.levers.batchUsd).toBeCloseTo(3.76, 4);

    // Routing is 0 since target is already Tier 1
    expect(withPrefixAndBatch.levers.routingUsd).toBe(0);

    // Committed capacity is 20% of remaining C4 ($3.76 * 0.20 = $0.752)
    expect(withPrefixAndBatch.levers.committedCapacityUsd).toBeCloseTo(
      0.752,
      4,
    );

    // Exact accounting reconciliation invariant
    const leverSum =
      withPrefixAndBatch.levers.downgradeUsd +
      withPrefixAndBatch.levers.cachingUsd +
      withPrefixAndBatch.levers.batchUsd +
      withPrefixAndBatch.levers.routingUsd +
      withPrefixAndBatch.levers.committedCapacityUsd;

    expect(withPrefixAndBatch.monthlySavingsUsd).toBeCloseTo(leverSum, 4);
    expect(
      withPrefixAndBatch.currentMonthlyUsd -
        withPrefixAndBatch.optimisedMonthlyUsd,
    ).toBeCloseTo(withPrefixAndBatch.monthlySavingsUsd, 4);
    expect(withPrefixAndBatch.optimisedMonthlyUsd).toBeCloseTo(3.008, 4);
    expect(withPrefixAndBatch.monthlySavingsUsd).toBeLessThan(
      withPrefixAndBatch.currentMonthlyUsd,
    );
  });

  it("9. aggregates multi-line workloads and generates top 3 model options", () => {
    const report = analyzeWorkload([
      makeLine({
        id: "support-bot",
        label: "Support Bot",
        provider: "openai",
        modelId: "gpt-4o",
        requestsPerMonth: 40_000,
        avgInputTokens: 1_800,
        avgOutputTokens: 350,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.65,
        batchEligibleShare: 0,
      }),
      makeLine({
        id: "ticket-tagger",
        label: "Nightly Ticket Tagger",
        provider: "anthropic",
        modelId: "claude-sonnet-5-5",
        requestsPerMonth: 200_000,
        avgInputTokens: 450,
        avgOutputTokens: 40,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.5,
        batchEligibleShare: 1,
      }),
    ]);

    expect(report.lines).toHaveLength(2);
    expect(report.lines[0]?.topOptions?.length).toBe(3);
    expect(report.annualSavingsUsd).toBeCloseTo(
      report.monthlySavingsUsd * 12,
      2,
    );
    expect(report.currentMonthlySpendUsd).toBeGreaterThan(
      report.optimisedMonthlySpendUsd,
    );
  });
});
