import { getAvailableModels } from "@/lib/pricing";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/types/workload";

export const GEMINI_INTAKE_MODEL = "gemini-3.8-flash";

export const GEMINI_INTAKE_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    lines: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          label: {
            type: "STRING",
            description: "Short name for this workload line, e.g. 'Customer Support Bot'.",
          },
          provider: {
            type: "STRING",
            description: "Provider identifier from the catalog list.",
          },
          modelId: {
            type: "STRING",
            description: "Exact modelId from the catalog list.",
          },
          requestsPerMonth: {
            type: "INTEGER",
            description: "Estimated monthly request volume as an integer.",
          },
          avgInputTokens: {
            type: "INTEGER",
            description: "Estimated average input tokens per request.",
          },
          avgOutputTokens: {
            type: "INTEGER",
            description: "Estimated average output tokens per request.",
          },
          taskType: {
            type: "STRING",
            enum: [...TASK_TYPES],
          },
          qualityRequirement: {
            type: "STRING",
            enum: [...QUALITY_REQUIREMENTS],
          },
          repeatedPrefixShare: {
            type: "NUMBER",
            description: "Fraction of input tokens that is a repeated system/context prefix, from 0.0 to 1.0.",
          },
          batchEligibleShare: {
            type: "NUMBER",
            description: "Fraction of requests that can wait up to 24 hours, from 0.0 to 1.0.",
          },
          inferredFields: {
            type: "ARRAY",
            items: { type: "STRING" },
            description:
              "List every field name that was NOT explicitly stated by the user and had to be estimated.",
          },
        },
        required: [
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
          "inferredFields",
        ],
      },
    },
  },
  required: ["lines"],
} as const;

export function buildIntakeSystemPrompt(): string {
  const catalogLines = getAvailableModels()
    .map(
      (model) =>
        `- provider: "${model.provider}", modelId: "${model.id}", name: "${model.displayName}", tier: "${model.tier}"`,
    )
    .join("\n");

  return [
    "You are a workload parser for TokenLedger, a developer-finance tool.",
    "Your ONLY job is to extract structured LLM API workload lines from a plain-English description.",
    "NEVER calculate costs, prices, or savings.",
    "",
    "Rules:",
    "1. Split distinct use cases (e.g. a real-time support bot vs a nightly batch tagging job) into separate objects in `lines` (between 1 and 10 lines).",
    "2. Choose `provider` and `modelId` STRICTLY from the verified catalog below. Never invent model IDs.",
    '   - If the user says "GPT-4-class" or "GPT-4", map to provider="openai", modelId="gpt-4o" and include "modelId" in `inferredFields`.',
    '   - If no model is specified, choose provider="openai", modelId="gpt-4o" and mark both "provider" and "modelId" in `inferredFields`.',
    "3. Estimate reasonable engineering token counts when omitted:",
    "   - Short tagging/classification: ~350-500 input tokens, ~30-60 output tokens.",
    "   - Support chat with system prompt: ~1200-2000 input tokens, ~250-400 output tokens.",
    "   - RAG Q&A: ~2500-4000 input tokens, ~350-500 output tokens.",
    "   - Code review / generation: ~3000-5000 input tokens, ~500-800 output tokens.",
    '   - Whenever you estimate a value not explicitly stated (tokens, prefix share, batch share, quality requirement, requestsPerMonth), you MUST include that exact field name in `inferredFields`.',
    "4. `repeatedPrefixShare` (0.0 to 1.0): if the user mentions a long system prompt or shared context, use 0.5-0.75; if unclear, use 0.25 and mark `repeatedPrefixShare` in `inferredFields`.",
    "5. `batchEligibleShare` (0.0 to 1.0): real-time chat/support is 0.0; nightly/offline/digest jobs are 1.0; if unclear, use 0.0 and mark `batchEligibleShare` in `inferredFields`.",
    "6. `qualityRequirement`: use `must_stay_frontier` only if user demands top/frontier accuracy; `cheapest_that_works` for simple tagging/extraction; otherwise `good_enough`.",
    "",
    "Verified Available Model Catalog:",
    catalogLines,
  ].join("\n");
}
