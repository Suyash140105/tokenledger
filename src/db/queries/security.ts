import { sql } from "drizzle-orm";
import { getDb, type Database } from "@/db";

export interface DailyBudgetSnapshot {
  budgetDate: string;
  reservedMicroUsd: number;
  spentMicroUsd: number;
  requestCount: number;
}

export interface IntakeGuardStore {
  consumeRateLimitSlot: (params: {
    bucketKey: string;
    maxRequests: number;
    windowEnd: Date;
  }) => Promise<{ allowed: boolean; requestCount: number }>;
  reserveDailyBudget: (params: {
    budgetDate: string;
    reserveMicroUsd: number;
    capMicroUsd: number;
  }) => Promise<{
    reserved: boolean;
    reservedMicroUsd: number;
    spentMicroUsd: number;
  }>;
  reconcileDailyBudget: (params: {
    budgetDate: string;
    reserveMicroUsd: number;
    actualMicroUsd: number;
  }) => Promise<void>;
  releaseDailyBudgetReservation: (params: {
    budgetDate: string;
    reserveMicroUsd: number;
  }) => Promise<void>;
  getDailyBudgetSnapshot: (
    budgetDate: string,
  ) => Promise<DailyBudgetSnapshot | null>;
}

function extractRows<T extends Record<string, unknown>>(result: unknown): T[] {
  if (
    result &&
    typeof result === "object" &&
    "rows" in result &&
    Array.isArray((result as { rows: unknown }).rows)
  ) {
    return (result as { rows: T[] }).rows;
  }
  if (Array.isArray(result)) {
    return result as T[];
  }
  return [];
}

/**
 * Creates a PostgreSQL-backed, single-statement atomic guard store using
 * Neon + Drizzle. Every check-and-mutate operation uses row-level locking via
 * INSERT ... ON CONFLICT ... DO UPDATE ... WHERE ... RETURNING so concurrent
 * serverless invocations cannot overshoot limits or caps.
 */
export function createDrizzleIntakeGuardStore(
  dbOverride?: Pick<Database, "execute">,
): IntakeGuardStore {
  const resolveDb = () => dbOverride ?? getDb();

  return {
    async consumeRateLimitSlot({ bucketKey, maxRequests, windowEnd }) {
      const db = resolveDb();
      const windowEndIso = windowEnd.toISOString();
      const result = await db.execute(sql`
        INSERT INTO intake_rate_limits (bucket_key, request_count, window_end, updated_at)
        VALUES (${bucketKey}, 1, ${windowEndIso}::timestamptz, NOW())
        ON CONFLICT (bucket_key) DO UPDATE
        SET
          request_count = intake_rate_limits.request_count + 1,
          updated_at = NOW()
        WHERE intake_rate_limits.request_count < ${maxRequests}
        RETURNING request_count
      `);

      const rows = extractRows<{ request_count: number | string }>(result);
      if (rows.length === 0) {
        return { allowed: false, requestCount: maxRequests };
      }

      return {
        allowed: true,
        requestCount: Number(rows[0]!.request_count),
      };
    },

    async reserveDailyBudget({ budgetDate, reserveMicroUsd, capMicroUsd }) {
      if (reserveMicroUsd > capMicroUsd) {
        return { reserved: false, reservedMicroUsd: 0, spentMicroUsd: 0 };
      }

      const db = resolveDb();
      const result = await db.execute(sql`
        INSERT INTO llm_daily_budgets (budget_date, reserved_micro_usd, spent_micro_usd, request_count, updated_at)
        VALUES (${budgetDate}, ${reserveMicroUsd}, 0, 1, NOW())
        ON CONFLICT (budget_date) DO UPDATE
        SET
          reserved_micro_usd = llm_daily_budgets.reserved_micro_usd + ${reserveMicroUsd},
          request_count = llm_daily_budgets.request_count + 1,
          updated_at = NOW()
        WHERE
          llm_daily_budgets.reserved_micro_usd + llm_daily_budgets.spent_micro_usd + ${reserveMicroUsd} <= ${capMicroUsd}
        RETURNING reserved_micro_usd, spent_micro_usd
      `);

      const rows = extractRows<{
        reserved_micro_usd: number | string;
        spent_micro_usd: number | string;
      }>(result);

      if (rows.length === 0) {
        return { reserved: false, reservedMicroUsd: 0, spentMicroUsd: 0 };
      }

      return {
        reserved: true,
        reservedMicroUsd: Number(rows[0]!.reserved_micro_usd),
        spentMicroUsd: Number(rows[0]!.spent_micro_usd),
      };
    },

    async reconcileDailyBudget({
      budgetDate,
      reserveMicroUsd,
      actualMicroUsd,
    }) {
      const db = resolveDb();
      await db.execute(sql`
        UPDATE llm_daily_budgets
        SET
          reserved_micro_usd = GREATEST(0, reserved_micro_usd - ${reserveMicroUsd}),
          spent_micro_usd = spent_micro_usd + ${actualMicroUsd},
          updated_at = NOW()
        WHERE budget_date = ${budgetDate}
      `);
    },

    async releaseDailyBudgetReservation({ budgetDate, reserveMicroUsd }) {
      const db = resolveDb();
      await db.execute(sql`
        UPDATE llm_daily_budgets
        SET
          reserved_micro_usd = GREATEST(0, reserved_micro_usd - ${reserveMicroUsd}),
          updated_at = NOW()
        WHERE budget_date = ${budgetDate}
      `);
    },

    async getDailyBudgetSnapshot(budgetDate) {
      const db = resolveDb();
      const result = await db.execute(sql`
        SELECT budget_date, reserved_micro_usd, spent_micro_usd, request_count
        FROM llm_daily_budgets
        WHERE budget_date = ${budgetDate}
        LIMIT 1
      `);

      const rows = extractRows<{
        budget_date: string;
        reserved_micro_usd: number | string;
        spent_micro_usd: number | string;
        request_count: number | string;
      }>(result);

      const row = rows[0];
      if (!row) return null;

      return {
        budgetDate: row.budget_date,
        reservedMicroUsd: Number(row.reserved_micro_usd),
        spentMicroUsd: Number(row.spent_micro_usd),
        requestCount: Number(row.request_count),
      };
    },
  };
}
