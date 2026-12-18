import { createHash } from "node:crypto";
import {
  createDrizzleIntakeGuardStore,
  type IntakeGuardStore,
} from "@/db/queries/security";
import { getServerEnv } from "@/lib/env";

/**
 * Conservative pricing ceiling for `gemini-3.8-flash` (post-intro standard rate:
 * $1.50/1M input, $7.50/1M output — see PRICING_SOURCES.md) used to enforce
 * the hard $5.00/day LLM spend cap with zero undercounting.
 *
 * 1 USD = 1,000,000 micro-USD.
 */
export const GEMINI_INTAKE_INPUT_USD_PER_1M = 1.5;
export const GEMINI_INTAKE_OUTPUT_USD_PER_1M = 7.5;
export const SYSTEM_PROMPT_OVERHEAD_TOKENS = 1200;
export const MAX_OUTPUT_TOKENS_RESERVE = 1500;
export const CHARS_PER_TOKEN_CONSERVATIVE = 3;
export const MICRO_USD_PER_USD = 1_000_000;

export type IntakeGuardErrorCode =
  | "INPUT_TOO_LONG"
  | "RATE_LIMITED"
  | "DAILY_CAP_EXCEEDED"
  | "GUARD_UNAVAILABLE";

export class IntakeGuardError extends Error {
  readonly code: IntakeGuardErrorCode;
  readonly statusCode: number;
  readonly retryAfterSeconds?: number;

  constructor(
    code: IntakeGuardErrorCode,
    message: string,
    statusCode: number,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "IntakeGuardError";
    this.code = code;
    this.statusCode = statusCode;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function getUtcBudgetDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getUtcHourBucket(now = new Date()): {
  bucketId: string;
  windowEnd: Date;
} {
  const bucketId = now.toISOString().slice(0, 13); // YYYY-MM-DDTHH
  const windowEnd = new Date(now);
  windowEnd.setUTCMinutes(0, 0, 0);
  windowEnd.setUTCHours(windowEnd.getUTCHours() + 1);
  return { bucketId, windowEnd };
}

export function hashClientIp(ip: string): string {
  return createHash("sha256").update(ip.trim()).digest("hex").slice(0, 32);
}

export function estimateCostMicroUsd(
  inputTokens: number,
  outputTokens: number,
): number {
  const safeIn = Math.max(0, Math.ceil(inputTokens));
  const safeOut = Math.max(0, Math.ceil(outputTokens));
  const microUsd =
    safeIn * GEMINI_INTAKE_INPUT_USD_PER_1M +
    safeOut * GEMINI_INTAKE_OUTPUT_USD_PER_1M;
  return Math.ceil(microUsd);
}

export function estimateMaxRequestCostMicroUsd(inputChars: number): number {
  const estimatedInputTokens =
    SYSTEM_PROMPT_OVERHEAD_TOKENS +
    Math.ceil(Math.max(0, inputChars) / CHARS_PER_TOKEN_CONSERVATIVE);
  return estimateCostMicroUsd(estimatedInputTokens, MAX_OUTPUT_TOKENS_RESERVE);
}

export function usdToMicroUsd(usd: number): number {
  return Math.floor(usd * MICRO_USD_PER_USD);
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local-anonymous";
}

export interface BudgetReservation {
  budgetDate: string;
  reservedMicroUsd: number;
  reservedUsd: number;
  reconcile: (
    actualInputTokens?: number,
    actualOutputTokens?: number,
  ) => Promise<void>;
  releaseOnFailure: () => Promise<void>;
}

/**
 * Persistent, atomic, fail-closed intake security guard backed by Neon PostgreSQL:
 * 1. Rejects oversized descriptions before any DB or LLM call.
 * 2. Enforces fixed-window UTC hourly per-IP rate limiting in PostgreSQL.
 * 3. Atomically reserves worst-case request cost against the UTC daily cap.
 * 4. Fails closed (503 GUARD_UNAVAILABLE) if the database is unreachable or
 *    unconfigured so Gemini is never invoked without persistent cap enforcement.
 */
export async function checkAndReserveIntakeBudget(
  ip: string,
  inputChars: number,
  options?: {
    nowMs?: number;
    maxInputChars?: number;
    maxRequestsPerHour?: number;
    dailySpendCapUsd?: number;
    store?: IntakeGuardStore;
  },
): Promise<BudgetReservation> {
  const env = getServerEnv();
  const nowMs = options?.nowMs ?? Date.now();
  const now = new Date(nowMs);
  const maxInputChars = options?.maxInputChars ?? env.LLM_MAX_INPUT_CHARS;
  const maxRequestsPerHour =
    options?.maxRequestsPerHour ?? env.RATE_LIMIT_MAX_REQUESTS_PER_HOUR;
  const dailySpendCapUsd =
    options?.dailySpendCapUsd ?? env.LLM_DAILY_SPEND_CAP_USD;

  if (inputChars > maxInputChars) {
    throw new IntakeGuardError(
      "INPUT_TOO_LONG",
      `Description exceeds the ${maxInputChars.toLocaleString("en-US")}-character limit. Shorten your text or enter lines manually.`,
      400,
    );
  }

  const store = options?.store ?? createDrizzleIntakeGuardStore();
  const { bucketId, windowEnd } = getUtcHourBucket(now);
  const bucketKey = `${hashClientIp(ip)}:${bucketId}`;

  let rateLimitResult: { allowed: boolean; requestCount: number };
  try {
    rateLimitResult = await store.consumeRateLimitSlot({
      bucketKey,
      maxRequests: maxRequestsPerHour,
      windowEnd,
    });
  } catch {
    throw new IntakeGuardError(
      "GUARD_UNAVAILABLE",
      "AI intake is temporarily unavailable because rate-limit storage could not be reached. Please enter your workload manually below.",
      503,
    );
  }

  if (!rateLimitResult.allowed) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowEnd.getTime() - nowMs) / 1000),
    );
    throw new IntakeGuardError(
      "RATE_LIMITED",
      `Hourly AI intake limit (${maxRequestsPerHour} requests/hour) reached. Please enter your workload manually or try again later.`,
      429,
      retryAfterSeconds,
    );
  }

  const budgetDate = getUtcBudgetDateKey(now);
  const reserveMicroUsd = estimateMaxRequestCostMicroUsd(inputChars);
  const capMicroUsd = usdToMicroUsd(dailySpendCapUsd);

  let budgetResult: {
    reserved: boolean;
    reservedMicroUsd: number;
    spentMicroUsd: number;
  };
  try {
    budgetResult = await store.reserveDailyBudget({
      budgetDate,
      reserveMicroUsd,
      capMicroUsd,
    });
  } catch {
    throw new IntakeGuardError(
      "GUARD_UNAVAILABLE",
      "AI intake is temporarily unavailable because daily budget enforcement storage could not be reached. Please enter your workload manually below.",
      503,
    );
  }

  if (!budgetResult.reserved) {
    throw new IntakeGuardError(
      "DAILY_CAP_EXCEEDED",
      `Daily AI intake spend cap ($${dailySpendCapUsd.toFixed(2)}/day UTC) has been reached. Please use the manual workload form below.`,
      429,
    );
  }

  let settled = false;

  return {
    budgetDate,
    reservedMicroUsd: reserveMicroUsd,
    reservedUsd: reserveMicroUsd / MICRO_USD_PER_USD,
    async reconcile(actualInputTokens?: number, actualOutputTokens?: number) {
      if (settled) return;
      settled = true;

      const actualMicroUsd =
        typeof actualInputTokens === "number" &&
        typeof actualOutputTokens === "number"
          ? estimateCostMicroUsd(actualInputTokens, actualOutputTokens)
          : reserveMicroUsd;

      await store.reconcileDailyBudget({
        budgetDate,
        reserveMicroUsd,
        actualMicroUsd,
      });
    },
    async releaseOnFailure() {
      if (settled) return;
      settled = true;
      await store.releaseDailyBudgetReservation({
        budgetDate,
        reserveMicroUsd,
      });
    },
  };
}
