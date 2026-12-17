export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
] as const;

export type ProviderId = (typeof PROVIDERS)[number];

export const MODEL_TIERS = ["flagship", "mid_tier", "smallest"] as const;
export type ModelTier = (typeof MODEL_TIERS)[number];

export type QualityTierRank = 1 | 2 | 3;

export type QualityTierLabel = "Economy" | "Strong" | "Frontier";

export interface CachePricingSpec {
  /** USD per 1M cached input read tokens */
  readPer1M: number;
  /** USD per 1M tokens written to prompt cache (equals base input for automatic caches) */
  writePer1M: number;
  /** Whether caching is automatic/implicit or explicit TTL */
  mode: "automatic" | "explicit_5m" | "implicit";
  /** Whether provider stacks batch discount on top of cached input pricing */
  stacksWithBatch: boolean;
  notes: string;
}

export interface BatchPricingSpec {
  /** USD per 1M batch input tokens */
  inputPer1M: number;
  /** USD per 1M batch output tokens */
  outputPer1M: number;
  /** Maximum async turnaround window in hours */
  windowHours: number;
  notes: string;
}

interface BasePricingRecord {
  id: string;
  provider: ProviderId;
  providerDisplayName: string;
  displayName: string;
  tier: ModelTier;
  lifecycleStatus: "active" | "legacy" | "preview";
  currency: "USD";
  pricingUnit: "per_1m_tokens";
  contextWindowTokens: number | null;
  sourceUrl: string;
  dateVerified: string;
  notes?: string;
}

export interface AvailableModelPricingRecord extends BasePricingRecord {
  availability: "available";
  inputPer1M: number;
  outputPer1M: number;
  cachePricing: CachePricingSpec | null;
  batchPricing: BatchPricingSpec | null;
}

export interface UnavailableModelPricingRecord extends BasePricingRecord {
  availability: "unavailable";
  inputPer1M: null;
  outputPer1M: null;
  cachePricing: null;
  batchPricing: null;
  unavailableReason: string;
}

export type ModelPricingRecord =
  | AvailableModelPricingRecord
  | UnavailableModelPricingRecord;

export type CostEngineErrorCode =
  | "EMPTY_WORKLOAD"
  | "INVALID_INPUT"
  | "UNKNOWN_MODEL"
  | "UNAVAILABLE_MODEL";

export class CostEngineError extends Error {
  readonly code: CostEngineErrorCode;

  constructor(code: CostEngineErrorCode, message: string) {
    super(message);
    this.name = "CostEngineError";
    this.code = code;
  }
}
