import type { QualityRequirement, TaskType } from "@/types/workload";
import type { QualityTierLabel, QualityTierRank } from "./types";

export interface TaskTierPlacement {
  rank: QualityTierRank;
  tradeOff: string;
  sourceNote: string;
}

/**
 * Quality tier placement per task type for every available model in catalog.ts.
 *
 * Ranks:
 * - 3 = Frontier (meets "must_stay_frontier")
 * - 2 = Strong   (meets "good_enough")
 * - 1 = Economy  (meets "cheapest_that_works")
 */
const DEFAULT_TIER_BY_MODEL: Record<string, QualityTierRank> = {
  "claude-opus-5-5": 3,
  "gemini-4-carbon": 3,
  "gpt-5": 3,
  "gpt-4.1": 3,
  "deepseek-v4-pro": 3,
  "gpt-4o": 2,
  "claude-sonnet-5-5": 2,
  "gemini-4-hydrogen": 2,
  "gemini-3.8-flash": 2,
  "gpt-5-mini": 2,
  "mistral-large-latest": 2,
  "deepseek-flash": 2,
  "openai/gpt-oss-120b": 2,
  "qwen/qwen3.8-27b": 2,
  "mistral-small-latest": 1,
  "gpt-5-nano": 1,
  "claude-haiku-5-5": 1,
  "gemini-2.5-flash-lite": 1,
  "openai/gpt-oss-20b": 1,
  "ministral-3b-latest": 1,
};

/**
 * Task-specific overrides where benchmark evidence elevates or restricts a model.
 * See MODEL_TIERS.md for full benchmark references and judgment notes.
 */
const TASK_OVERRIDES: Partial<
  Record<TaskType, Record<string, QualityTierRank>>
> = {
  classification_extraction: {
    // Bounded taxonomy tagging / JSON extraction reaches near-ceiling on strong mid-tiers
    "mistral-small-latest": 2,
    "gpt-5-mini": 2,
    "gemini-3.8-flash": 2,
    "deepseek-flash": 2,
    "mistral-large-latest": 3,
  },
  summarisation: {
    "mistral-large-latest": 3,
    "mistral-small-latest": 2,
  },
  code_generation: {
    // Mistral Large 4 trades complex multi-file coding depth for speed/cost per AA & Terminal benchmarks
    "mistral-large-latest": 2,
    "qwen/qwen3.8-27b": 2,
    "gpt-4.1": 3,
    "gpt-4o": 2,
  },
  agentic_multistep: {
    // Long-horizon tool use requires strict frontier reliability
    "gpt-4.1": 2,
    "gpt-4o": 2,
    "mistral-large-latest": 2,
  },
};

const MODEL_TRADEOFF_NOTES: Record<string, string> = {
  "claude-opus-5-5": "Top SWE-bench & agentic reasoning accuracy at flagship price.",
  "gemini-4-carbon": "Frontier reasoning with 1M context and 95% implicit cache savings.",
  "gpt-5": "Strongest price-to-frontier ratio among OpenAI flagship models.",
  "gpt-4.1": "Legacy 1M-context flagship; superseded in value by GPT-5.",
  "gpt-4o": "Legacy multimodal model; higher input price than GPT-5.",
  "claude-sonnet-5-5": "High coding & tool reliability at half Opus 5.5 cost.",
  "gemini-4-hydrogen": "Balanced Gemini 4 tier with 95% implicit cache discount.",
  "gemini-3.8-flash": "Low-latency workhorse (intro rate valid through Dec 31, 2026).",
  "gpt-5-mini": "Strong general reasoning with 90% automatic caching and batch support.",
  "mistral-large-latest": "High token throughput & European option; trails Opus/GPT-5 on deep SWE tasks.",
  "deepseek-flash": "Very low cost with 98% cache-hit discount; peak rates assumed.",
  "deepseek-v4-pro": "Near-frontier open-weight reasoning at lower cost than Western flagships.",
  "openai/gpt-oss-120b": "Ultra-fast LPU open-weight serving; no Batch API discount.",
  "qwen/qwen3.8-27b": "Preview mid-weight model on Groq; no batch or cache discount verified.",
  "mistral-small-latest": "Low-cost structured extraction and batchable mid/small workloads.",
  "gpt-5-nano": "Lowest OpenAI per-token rate with caching and 50% batch discount.",
  "claude-haiku-5-5": "Fast Anthropic economy tier (<=100K prompt pricing tier).",
  "gemini-2.5-flash-lite": "Lowest-cost Gemini tier with 90% cache read & 50% batch discounts.",
  "openai/gpt-oss-20b": "Ultra-low-latency small open-weight tier on Groq.",
  "ministral-3b-latest": "Ultra-lightweight 3B edge model; best for simple tagging/routing.",
};

export interface RoutingSplitConfig {
  defaultEasyShare: number;
  frontierCappedEasyShare: number;
  rationale: string;
}

/**
 * Explicit easy-request routing splits by task type (only applied when the
 * post-downgrade target model is Tier 2 or Tier 3 and a cheaper Tier 1 model exists).
 */
export const ROUTING_SPLITS_BY_TASK: Record<TaskType, RoutingSplitConfig> = {
  chat: {
    defaultEasyShare: 0.35,
    frontierCappedEasyShare: 0.2,
    rationale:
      "35% of production chat turns are greetings, FAQs, or short clarifications safe for a small model (capped at 20% when frontier quality is required).",
  },
  classification_extraction: {
    defaultEasyShare: 0.4,
    frontierCappedEasyShare: 0.2,
    rationale:
      "40% of extraction/classification payloads match clear high-confidence patterns routable to an economy tier (capped at 20% for strict frontier).",
  },
  summarisation: {
    defaultEasyShare: 0.3,
    frontierCappedEasyShare: 0.15,
    rationale:
      "30% of summaries involve short, single-source documents where economy models retain high fidelity (capped at 15% for frontier).",
  },
  rag_qa: {
    defaultEasyShare: 0.3,
    frontierCappedEasyShare: 0.15,
    rationale:
      "30% of RAG queries are direct single-chunk factual lookups resolvable by a small model (capped at 15% for frontier).",
  },
  code_generation: {
    defaultEasyShare: 0.15,
    frontierCappedEasyShare: 0.1,
    rationale:
      "15% of coding prompts are boilerplate, docstrings, or formatting edits; complex multi-file logic stays on the primary tier.",
  },
  agentic_multistep: {
    defaultEasyShare: 0.15,
    frontierCappedEasyShare: 0.1,
    rationale:
      "15% of agentic turns are simple JSON parameter formatting or final phrasing; planning steps stay on the primary tier.",
  },
};

export function getMinTierRankForRequirement(
  requirement: QualityRequirement,
): QualityTierRank {
  switch (requirement) {
    case "must_stay_frontier":
      return 3;
    case "good_enough":
      return 2;
    case "cheapest_that_works":
      return 1;
  }
}

export function getModelTierForTask(
  modelId: string,
  taskType: TaskType,
): QualityTierRank {
  const override = TASK_OVERRIDES[taskType]?.[modelId];
  if (override !== undefined) {
    return override;
  }
  return DEFAULT_TIER_BY_MODEL[modelId] ?? 1;
}

export function qualityRankToLabel(rank: QualityTierRank): QualityTierLabel {
  switch (rank) {
    case 3:
      return "Frontier";
    case 2:
      return "Strong";
    case 1:
      return "Economy";
  }
}

export function getModelTradeOffNote(modelId: string): string {
  return (
    MODEL_TRADEOFF_NOTES[modelId] ??
    "Verified per-token pricing from official provider documentation."
  );
}

export function getAssumedRoutingSplit(
  taskType: TaskType,
  requirement: QualityRequirement,
): { share: number; rationale: string } {
  const config = ROUTING_SPLITS_BY_TASK[taskType];
  if (requirement === "cheapest_that_works") {
    return {
      share: 0,
      rationale:
        "Workload already allows Economy-tier models directly via downgrade; no secondary routing split needed.",
    };
  }
  if (requirement === "must_stay_frontier") {
    return {
      share: config.frontierCappedEasyShare,
      rationale: config.rationale,
    };
  }
  return {
    share: config.defaultEasyShare,
    rationale: config.rationale,
  };
}
