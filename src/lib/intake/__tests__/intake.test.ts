import { describe, expect, it, vi } from "vitest";
import {
  buildIntakeSystemPrompt,
  extractWorkloadWithGemini,
  normalizeExtractedWorkloadLines,
  parseAndValidateGeminiOutput,
  PlainEnglishIntakeRequestSchema,
} from "@/lib/intake";

describe("Plain-English AI Intake Schema & Prompt", () => {
  it("includes only available verified models in the system prompt", () => {
    const prompt = buildIntakeSystemPrompt();
    expect(prompt).toContain('modelId: "gpt-4o"');
    expect(prompt).toContain('modelId: "claude-sonnet-5-5"');
    expect(prompt).not.toContain('modelId: "llama-3.3-70b-versatile"');
    expect(prompt).not.toContain('modelId: "deepseek-small-unavailable"');
  });

  it("parses valid structured Gemini JSON and preserves inferredFields markers", () => {
    const rawJson = JSON.stringify({
      lines: [
        {
          label: "Customer Support Bot",
          provider: "openai",
          modelId: "gpt-4o",
          requestsPerMonth: 40000,
          avgInputTokens: 1600,
          avgOutputTokens: 320,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.65,
          batchEligibleShare: 0,
          inferredFields: [
            "modelId",
            "avgInputTokens",
            "avgOutputTokens",
            "repeatedPrefixShare",
          ],
        },
        {
          label: "Nightly Ticket Tagger",
          provider: "openai",
          modelId: "gpt-4o",
          requestsPerMonth: 200000,
          avgInputTokens: 420,
          avgOutputTokens: 40,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixShare: 0.3,
          batchEligibleShare: 1,
          inferredFields: ["avgInputTokens", "avgOutputTokens"],
        },
      ],
    });

    const parsed = parseAndValidateGeminiOutput(rawJson);
    expect(parsed).not.toBeNull();
    expect(parsed?.lines).toHaveLength(2);
    expect(parsed?.warnings).toHaveLength(0);
    expect(parsed?.lines[0]?.inferredFields).toContain("avgInputTokens");
    expect(parsed?.lines[1]?.batchEligibleShare).toBe(1);
  });

  it("handles markdown-fenced JSON and rejects malformed or schema-invalid LLM output", () => {
    const fenced = [
      "```json",
      JSON.stringify({
        lines: [
          {
            label: "Docs Q&A",
            provider: "anthropic",
            modelId: "claude-sonnet-5-5",
            requestsPerMonth: 50000,
            avgInputTokens: 2400,
            avgOutputTokens: 350,
            taskType: "rag_qa",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.4,
            batchEligibleShare: 0.1,
            inferredFields: ["avgInputTokens"],
          },
        ],
      }),
      "```",
    ].join("\n");

    const parsed = parseAndValidateGeminiOutput(fenced);
    expect(parsed?.lines[0]?.modelId).toBe("claude-sonnet-5-5");

    expect(parseAndValidateGeminiOutput("not valid json {")).toBeNull();
    expect(parseAndValidateGeminiOutput(JSON.stringify({ lines: [] }))).toBeNull();
    expect(
      parseAndValidateGeminiOutput(
        JSON.stringify({
          lines: [
            {
              label: "Bad Task",
              provider: "openai",
              modelId: "gpt-4o",
              requestsPerMonth: 1000,
              avgInputTokens: 500,
              avgOutputTokens: 100,
              taskType: "invalid_task_type",
              qualityRequirement: "good_enough",
              repeatedPrefixShare: 0.2,
              batchEligibleShare: 0,
            },
          ],
        }),
      ),
    ).toBeNull();
  });

  it("never accepts unavailable or invented models silently: normalizes and flags them inferred", () => {
    const normalized = normalizeExtractedWorkloadLines({
      lines: [
        {
          label: "Groq Legacy Runner",
          provider: "groq",
          modelId: "llama-3.3-70b-versatile",
          requestsPerMonth: 25000,
          avgInputTokens: 900,
          avgOutputTokens: 200,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.2,
          batchEligibleShare: 0,
          inferredFields: [],
        },
      ],
    });

    expect(normalized.lines[0]?.provider).toBe("groq");
    expect(normalized.lines[0]?.modelId).not.toBe("llama-3.3-70b-versatile");
    expect(normalized.lines[0]?.inferredFields).toContain("modelId");
    expect(normalized.lines[0]?.inferredFields).toContain("provider");
    expect(normalized.warnings[0]).toMatch(/no public self-serve pricing/i);
  });

  it("falls back cleanly when GEMINI_API_KEY is missing, upstream errors, or times out", async () => {
    const missingKey = await extractWorkloadWithGemini(
      "Support bot running 40k chats per month on GPT-4o.",
      { apiKey: "" },
    );
    expect(missingKey.ok).toBe(false);
    if (!missingKey.ok) {
      expect(missingKey.reason).toBe("MISSING_API_KEY");
    }

    const upstreamErrorFetch = vi.fn(async () => {
      return new Response("Server Error", { status: 500 });
    }) as unknown as typeof fetch;

    const upstreamFail = await extractWorkloadWithGemini(
      "Support bot running 40k chats per month on GPT-4o.",
      { apiKey: "test-key", fetchFn: upstreamErrorFetch },
    );
    expect(upstreamFail.ok).toBe(false);
    if (!upstreamFail.ok) {
      expect(upstreamFail.reason).toBe("UPSTREAM_ERROR");
    }

    const abortingFetch = vi.fn(async () => {
      const err = new Error("Timed out");
      err.name = "AbortError";
      throw err;
    }) as unknown as typeof fetch;

    const timeoutFail = await extractWorkloadWithGemini(
      "Support bot running 40k chats per month on GPT-4o.",
      { apiKey: "test-key", fetchFn: abortingFetch },
    );
    expect(timeoutFail.ok).toBe(false);
    if (!timeoutFail.ok) {
      expect(timeoutFail.reason).toBe("TIMEOUT");
    }
  });

  it("validates minimum input bounds and handles valid vs invalid JSON Gemini responses", async () => {
    const tooShort = PlainEnglishIntakeRequestSchema.safeParse({
      description: "hi",
    });
    expect(tooShort.success).toBe(false);

    const validResponseFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      lines: [
                        {
                          label: "Support Bot",
                          provider: "openai",
                          modelId: "gpt-4o",
                          requestsPerMonth: 40000,
                          avgInputTokens: 1500,
                          avgOutputTokens: 300,
                          taskType: "chat",
                          qualityRequirement: "good_enough",
                          repeatedPrefixShare: 0.6,
                          batchEligibleShare: 0,
                          inferredFields: ["avgInputTokens", "avgOutputTokens"],
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
          usageMetadata: {
            promptTokenCount: 450,
            candidatesTokenCount: 120,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const successResult = await extractWorkloadWithGemini(
      "Support bot on GPT-4o handling 40k chats/month with a long system prompt.",
      { apiKey: "test-key", fetchFn: validResponseFetch },
    );

    expect(successResult.ok).toBe(true);
    if (successResult.ok) {
      expect(successResult.lines).toHaveLength(1);
      expect(successResult.lines[0]?.modelId).toBe("gpt-4o");
      expect(successResult.usage?.inputTokens).toBe(450);
    }

    const invalidJsonFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: "{bad-json" }],
              },
            },
          ],
          usageMetadata: {
            promptTokenCount: 300,
            candidatesTokenCount: 25,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const invalidResult = await extractWorkloadWithGemini(
      "Support bot on GPT-4o handling 40k chats/month.",
      { apiKey: "test-key", fetchFn: invalidJsonFetch },
    );
    expect(invalidResult.ok).toBe(false);
    if (!invalidResult.ok) {
      expect(invalidResult.reason).toBe("INVALID_OUTPUT");
      expect(invalidResult.usage?.inputTokens).toBe(300);
      expect(invalidResult.usage?.outputTokens).toBe(25);
    }
  });
});
