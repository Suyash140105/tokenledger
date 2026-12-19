import { describe, expect, it } from "vitest";
import { analyzeWorkload, analyzeWorkloadLine, CostEngineError } from "@/lib/pricing";
import {
  buildLeverChartItems,
  buildLineRecommendationDisplay,
  classifyResultsOutcome,
  formatSavingsPercent,
  HIGH_SAVINGS_THRESHOLD_USD,
  LOW_SAVINGS_THRESHOLD_USD,
  sumLeverChartItems,
} from "@/lib/results/insights";
import {
  createDefaultWorkloadLine,
  validateWorkloadDrafts,
} from "@/lib/workload/form-state";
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

describe("Results Dashboard Integration", () => {
  it("1. computes accurate display summaries and top-3 options across multiple workload lines", () => {
    const inputs: WorkloadLineInput[] = [
      makeLine({
        id: "support-bot",
        label: "Customer Support Bot",
        provider: "openai",
        modelId: "gpt-4o",
        requestsPerMonth: 60_000,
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
        batchEligibleShare: 1.0,
      }),
      makeLine({
        id: "code-reviewer",
        label: "PR Code Reviewer",
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 15_000,
        avgInputTokens: 4_000,
        avgOutputTokens: 500,
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixShare: 0.3,
        batchEligibleShare: 0.2,
      }),
    ];

    const analysis = analyzeWorkload(inputs);
    expect(analysis.lines).toHaveLength(3);
    expect(analysis.currentMonthlySpendUsd).toBeGreaterThan(
      analysis.optimisedMonthlySpendUsd,
    );
    expect(analysis.annualSavingsUsd).toBeCloseTo(
      analysis.monthlySavingsUsd * 12,
      2,
    );

    const displays = analysis.lines.map((line, i) =>
      buildLineRecommendationDisplay(line, inputs[i]),
    );

    for (const display of displays) {
      expect(display.currentModel.displayName.length).toBeGreaterThan(0);
      expect(display.recommendedModel.displayName.length).toBeGreaterThan(0);
      expect(display.line.topOptions?.length).toBe(3);
      expect(display.explanation.length).toBeGreaterThan(10);
      expect(display.savingsPercent).toBeGreaterThanOrEqual(0);
      expect(display.savingsPercent).toBeLessThanOrEqual(100);
    }

    // Confirm raw routing target model ID is replaced with display name when routing fires
    const routedDisplay = displays.find(
      (d) => d.line.routingTargetModelId !== null,
    );
    if (routedDisplay && routedDisplay.routingTargetModel) {
      expect(routedDisplay.explanation).toContain(
        routedDisplay.routingTargetModel.displayName,
      );
    }
  });

  it("2. handles zero requests cleanly and rejects negative/invalid inputs before results render", () => {
    const zeroAnalysis = analyzeWorkload([makeLine({ requestsPerMonth: 0 })]);
    const zeroOutcome = classifyResultsOutcome(zeroAnalysis);

    expect(zeroOutcome.isZeroSpend).toBe(true);
    expect(zeroOutcome.showPriceAlertAlternative).toBe(true);
    expect(zeroOutcome.showMeterlineOffer).toBe(false);
    expect(zeroOutcome.savingsPercentOfSpend).toBe(0);
    expect(formatSavingsPercent(0, 0)).toBe(0);
    expect(zeroAnalysis.lines[0]?.topOptions).toEqual([]);

    const chartItems = buildLeverChartItems(
      zeroAnalysis.levers,
      zeroAnalysis.currentMonthlySpendUsd,
    );
    expect(sumLeverChartItems(chartItems)).toBe(0);
    for (const item of chartItems) {
      expect(item.shareOfSavingsPercent).toBe(0);
      expect(item.shareOfBaselinePercent).toBe(0);
    }

    // Negative / invalid drafts are blocked by form validation
    const invalidDraft = {
      ...createDefaultWorkloadLine(1),
      requestsPerMonth: "-100",
      avgInputTokens: "0",
      avgOutputTokens: "-5",
    };
    const validation = validateWorkloadDrafts([invalidDraft]);
    expect(validation.isValid).toBe(false);
    expect(validation.errorsByLineId[invalidDraft.id]?.requestsPerMonth).toBeDefined();
    expect(validation.errorsByLineId[invalidDraft.id]?.avgInputTokens).toBeDefined();
    expect(validation.errorsByLineId[invalidDraft.id]?.avgOutputTokens).toBeDefined();

    // Direct engine guard rejects negative input
    expect(() =>
      analyzeWorkloadLine(makeLine({ requestsPerMonth: -1 })),
    ).toThrowError(CostEngineError);
  });

  it("3. classifies workloads with no available cheaper model honestly as already efficient", () => {
    const alreadyOptimal = analyzeWorkload([
      makeLine({
        id: "efficient-tagger",
        label: "Already Lean Tagger",
        provider: "mistral",
        modelId: "ministral-3b-latest",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 1_000,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0,
        batchEligibleShare: 0,
      }),
    ]);

    const outcome = classifyResultsOutcome(alreadyOptimal);
    const line = alreadyOptimal.lines[0]!;
    const display = buildLineRecommendationDisplay(line);

    expect(line.currentModelId).toBe("ministral-3b-latest");
    expect(line.recommendedModelId).toBe("ministral-3b-latest");
    expect(line.levers.downgradeUsd).toBe(0);
    expect(line.levers.cachingUsd).toBe(0);
    expect(line.levers.batchUsd).toBe(0);
    expect(line.levers.routingUsd).toBe(0);
    expect(display.hasModelChange).toBe(false);
    expect(display.hasAnyOptimizationLever).toBe(false);
    expect(outcome.isAlreadyEfficient).toBe(true);
    expect(outcome.showPriceAlertAlternative).toBe(true);
    expect(outcome.showMeterlineOffer).toBe(false);
  });

  it("4. surfaces price-alert alternative and suppresses Meterline offer when savings are below $50/month", () => {
    const lowSavingsAnalysis = analyzeWorkload([
      makeLine({
        provider: "openai",
        modelId: "gpt-5-nano",
        requestsPerMonth: 50_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 100,
        taskType: "chat",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.4,
        batchEligibleShare: 0.2,
      }),
    ]);

    const outcome = classifyResultsOutcome(lowSavingsAnalysis);
    expect(lowSavingsAnalysis.monthlySavingsUsd).toBeGreaterThan(0);
    expect(lowSavingsAnalysis.monthlySavingsUsd).toBeLessThan(
      LOW_SAVINGS_THRESHOLD_USD,
    );
    expect(outcome.isLowSavings).toBe(true);
    expect(outcome.showPriceAlertAlternative).toBe(true);
    expect(outcome.showMeterlineOffer).toBe(false);
  });

  it("5. surfaces Meterline committed-capacity offer prominently when savings exceed $1,000/month", () => {
    const highSavingsAnalysis = analyzeWorkload([
      makeLine({
        id: "frontier-chat",
        label: "High-Volume Support Chat",
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 250_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 400,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.6,
        batchEligibleShare: 0.25,
      }),
    ]);

    const outcome = classifyResultsOutcome(highSavingsAnalysis);
    expect(highSavingsAnalysis.monthlySavingsUsd).toBeGreaterThan(
      HIGH_SAVINGS_THRESHOLD_USD,
    );
    expect(outcome.isHighSavings).toBe(true);
    expect(outcome.showMeterlineOffer).toBe(true);
    expect(outcome.showPriceAlertAlternative).toBe(false);
    expect(highSavingsAnalysis.meterlineCommittedSavingsUsd).toBeGreaterThan(0);
  });

  it("6. attributes chart lever savings accurately without double counting", () => {
    const analysis = analyzeWorkload([
      makeLine({
        id: "line-a",
        label: "Support Bot",
        provider: "openai",
        modelId: "gpt-4o",
        requestsPerMonth: 120_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 300,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.7,
        batchEligibleShare: 0.15,
      }),
      makeLine({
        id: "line-b",
        label: "Nightly Classification",
        provider: "openai",
        modelId: "gpt-4o",
        requestsPerMonth: 300_000,
        avgInputTokens: 600,
        avgOutputTokens: 50,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.6,
        batchEligibleShare: 1.0,
      }),
    ]);

    const items = buildLeverChartItems(
      analysis.levers,
      analysis.currentMonthlySpendUsd,
    );
    expect(items).toHaveLength(5);

    const chartSum = sumLeverChartItems(items);
    const expectedGap =
      Math.round(
        (analysis.currentMonthlySpendUsd - analysis.optimisedMonthlySpendUsd) *
          100,
      ) / 100;

    // Lever bars reconcile to total monthly savings with at most $0.02 rounding drift across 2 lines
    expect(Math.abs(chartSum - analysis.monthlySavingsUsd)).toBeLessThanOrEqual(
      0.02,
    );
    expect(analysis.monthlySavingsUsd).toBeCloseTo(expectedGap, 2);
    expect(analysis.monthlySavingsUsd).toBeLessThan(
      analysis.currentMonthlySpendUsd,
    );

    const totalSharePct = items.reduce(
      (sum, item) => sum + item.shareOfSavingsPercent,
      0,
    );
    expect(totalSharePct).toBeCloseTo(100, 0);
  });
});
