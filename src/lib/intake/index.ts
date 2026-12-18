export {
  GEMINI_INTAKE_MODEL,
  GEMINI_INTAKE_RESPONSE_SCHEMA,
  buildIntakeSystemPrompt,
} from "./prompt";

export {
  INTAKE_TRACKABLE_FIELDS,
  PlainEnglishIntakeRequestSchema,
  GeminiExtractedLineSchema,
  GeminiIntakeResponseSchema,
  normalizeExtractedWorkloadLines,
  type IntakeTrackableField,
  type GeminiExtractedLine,
  type GeminiIntakeResponse,
  type NormalizedIntakeResult,
} from "./schema";

export {
  parseAndValidateGeminiOutput,
  extractWorkloadWithGemini,
  type IntakeFailureReason,
  type GeminiIntakeResult,
} from "./gemini-client";
