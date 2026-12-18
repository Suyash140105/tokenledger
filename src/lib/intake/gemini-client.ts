import { getServerEnv } from "@/lib/env";
import type { WorkloadLineInput } from "@/types/workload";
import {
  buildIntakeSystemPrompt,
  GEMINI_INTAKE_MODEL,
  GEMINI_INTAKE_RESPONSE_SCHEMA,
} from "./prompt";
import {
  GeminiIntakeResponseSchema,
  normalizeExtractedWorkloadLines,
} from "./schema";

export type IntakeFailureReason =
  | "MISSING_API_KEY"
  | "TIMEOUT"
  | "UPSTREAM_ERROR"
  | "INVALID_OUTPUT";

export type GeminiIntakeResult =
  | {
      ok: true;
      lines: WorkloadLineInput[];
      warnings: string[];
      modelUsed: string;
      usage?: {
        inputTokens?: number;
        outputTokens?: number;
      };
    }
  | {
      ok: false;
      reason: IntakeFailureReason;
      message: string;
      usage?: {
        inputTokens?: number;
        outputTokens?: number;
      };
    };

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

/**
 * Pure parser/validator for raw Gemini JSON text, exported for deterministic
 * unit testing without requiring a live API key.
 */
export function parseAndValidateGeminiOutput(rawText: string): {
  lines: WorkloadLineInput[];
  warnings: string[];
} | null {
  try {
    const cleaned = stripJsonCodeFences(rawText);
    const parsedJson: unknown = JSON.parse(cleaned);
    const validated = GeminiIntakeResponseSchema.safeParse(parsedJson);
    if (!validated.success) {
      return null;
    }
    return normalizeExtractedWorkloadLines(validated.data);
  } catch {
    return null;
  }
}

export async function extractWorkloadWithGemini(
  description: string,
  options?: {
    apiKey?: string;
    fetchFn?: typeof fetch;
    timeoutMs?: number;
  },
): Promise<GeminiIntakeResult> {
  const env = getServerEnv();
  const apiKey = options?.apiKey ?? env.GEMINI_API_KEY;

  if (!apiKey) {
    return {
      ok: false,
      reason: "MISSING_API_KEY",
      message:
        "AI intake is unavailable because GEMINI_API_KEY is not configured on the server. Enter or edit your workload manually below.",
    };
  }

  const fetchImpl = options?.fetchFn ?? fetch;
  const timeoutMs = options?.timeoutMs ?? 12_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_INTAKE_MODEL}:generateContent`;

  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildIntakeSystemPrompt() }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: description }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 1500,
          responseMimeType: "application/json",
          responseSchema: GEMINI_INTAKE_RESPONSE_SCHEMA,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        reason: "UPSTREAM_ERROR",
        message: `AI intake service returned status ${response.status}. Falling back to manual workload entry.`,
      };
    }

    const payload = (await response.json()) as GeminiApiResponse;
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    const usage = payload.usageMetadata
      ? {
          inputTokens: payload.usageMetadata.promptTokenCount,
          outputTokens: payload.usageMetadata.candidatesTokenCount,
        }
      : undefined;

    if (!rawText) {
      return {
        ok: false,
        reason: "INVALID_OUTPUT",
        message:
          "AI intake returned an empty response. Please enter or adjust your workload manually below.",
        usage,
      };
    }

    const normalized = parseAndValidateGeminiOutput(rawText);
    if (!normalized) {
      return {
        ok: false,
        reason: "INVALID_OUTPUT",
        message:
          "AI intake output did not match the workload schema. Falling back to the manual form.",
        usage,
      };
    }

    return {
      ok: true,
      lines: normalized.lines,
      warnings: normalized.warnings,
      modelUsed: GEMINI_INTAKE_MODEL,
      usage,
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return {
        ok: false,
        reason: "TIMEOUT",
        message:
          "AI intake timed out before completing extraction. Please continue using the manual workload form.",
      };
    }
    return {
      ok: false,
      reason: "UPSTREAM_ERROR",
      message:
        "Unable to reach the AI intake service right now. Please continue using the manual workload form.",
    };
  } finally {
    clearTimeout(timer);
  }
}
