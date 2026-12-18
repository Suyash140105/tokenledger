import { describe, expect, it } from "vitest";
import {
  computeWorkloadVolumeStats,
  createDefaultWorkloadLine,
  parsePersistedWorkbenchState,
  validateWorkloadDrafts,
  workloadLineToDraft,
} from "@/lib/workload/form-state";

describe("Workload Form Validation & Transformations", () => {
  it("transforms WorkloadLineInput to WorkloadLineDraft and back accurately", () => {
    const draft = workloadLineToDraft({
      id: "line-9",
      label: "Support Bot",
      provider: "anthropic",
      modelId: "claude-sonnet-5-5",
      requestsPerMonth: 40_000,
      avgInputTokens: 1_800,
      avgOutputTokens: 350,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.65,
      batchEligibleShare: 0.25,
      inferredFields: ["avgInputTokens", "repeatedPrefixShare"],
    });

    expect(draft.repeatedPrefixPercent).toBe(65);
    expect(draft.batchEligiblePercent).toBe(25);
    expect(draft.inferredFields).toEqual([
      "avgInputTokens",
      "repeatedPrefixShare",
    ]);

    const validation = validateWorkloadDrafts([draft]);
    expect(validation.isValid).toBe(true);
    expect(validation.validLines[0]).toMatchObject({
      provider: "anthropic",
      modelId: "claude-sonnet-5-5",
      requestsPerMonth: 40_000,
      repeatedPrefixShare: 0.65,
      batchEligibleShare: 0.25,
    });
  });

  it("validates invalid numeric fields, empty labels, and unavailable models with inline errors", () => {
    const badDraft = {
      ...createDefaultWorkloadLine(1),
      label: "   ",
      requestsPerMonth: "-10",
      avgInputTokens: "0",
      avgOutputTokens: "12.5",
      modelId: "llama-3.3-70b-versatile",
    };

    const result = validateWorkloadDrafts([badDraft]);
    expect(result.isValid).toBe(false);
    expect(result.totalErrorCount).toBe(5);
    expect(result.errorsByLineId[badDraft.id]?.label).toBeDefined();
    expect(result.errorsByLineId[badDraft.id]?.requestsPerMonth).toBeDefined();
    expect(result.errorsByLineId[badDraft.id]?.avgInputTokens).toBeDefined();
    expect(result.errorsByLineId[badDraft.id]?.avgOutputTokens).toBeDefined();
    expect(result.errorsByLineId[badDraft.id]?.modelId).toBeDefined();
  });

  it("parses valid persisted localStorage payloads and safely rejects corrupted ones", () => {
    const defaultLine = createDefaultWorkloadLine(1);
    const validRaw = JSON.stringify({
      plainEnglishText: "40k chats per month",
      lines: [defaultLine],
    });

    const restored = parsePersistedWorkbenchState(validRaw);
    expect(restored?.plainEnglishText).toBe("40k chats per month");
    expect(restored?.lines).toHaveLength(1);

    expect(parsePersistedWorkbenchState("invalid-json")).toBeNull();
    expect(parsePersistedWorkbenchState(JSON.stringify({ lines: [] }))).toBeNull();
  });

  it("computes monthly token volume aggregates across multiple lines", () => {
    const line1 = createDefaultWorkloadLine(1);
    const line2 = {
      ...createDefaultWorkloadLine(2),
      requestsPerMonth: "100000",
      avgInputTokens: "500",
      avgOutputTokens: "100",
    };

    const stats = computeWorkloadVolumeStats([line1, line2]);
    // line1: 40k req, 60M in, 12M out; line2: 100k req, 50M in, 10M out
    expect(stats.totalRequests).toBe(140_000);
    expect(stats.totalInputTokensMillions).toBeCloseTo(110, 6);
    expect(stats.totalOutputTokensMillions).toBeCloseTo(22, 6);
  });
});
