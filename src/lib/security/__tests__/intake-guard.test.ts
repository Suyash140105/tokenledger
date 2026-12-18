import { describe, expect, it, vi } from "vitest";
import {
  createDrizzleIntakeGuardStore,
  type DailyBudgetSnapshot,
  type IntakeGuardStore,
} from "@/db/queries/security";
import {
  checkAndReserveIntakeBudget,
  estimateCostMicroUsd,
  estimateMaxRequestCostMicroUsd,
  IntakeGuardError,
  usdToMicroUsd,
} from "@/lib/security/intake-guard";

/**
 * In-test atomic store mimicking PostgreSQL row-level locking semantics across
 * async awaits so Promise.all concurrency tests prove zero budget overshoot.
 */
function createAtomicTestStore(): IntakeGuardStore & {
  rateLimits: Map<string, number>;
  budgets: Map<string, DailyBudgetSnapshot>;
} {
  const rateLimits = new Map<string, number>();
  const budgets = new Map<string, DailyBudgetSnapshot>();

  return {
    rateLimits,
    budgets,
    async consumeRateLimitSlot({ bucketKey, maxRequests }) {
      const current = rateLimits.get(bucketKey) ?? 0;
      if (current >= maxRequests) {
        return { allowed: false, requestCount: maxRequests };
      }
      const next = current + 1;
      rateLimits.set(bucketKey, next);
      await Promise.resolve();
      return { allowed: true, requestCount: next };
    },
    async reserveDailyBudget({ budgetDate, reserveMicroUsd, capMicroUsd }) {
      const existing = budgets.get(budgetDate) ?? {
        budgetDate,
        reservedMicroUsd: 0,
        spentMicroUsd: 0,
        requestCount: 0,
      };
      // Atomic check-and-update BEFORE any await (matches PostgreSQL single-statement lock)
      if (
        existing.reservedMicroUsd + existing.spentMicroUsd + reserveMicroUsd >
        capMicroUsd
      ) {
        await Promise.resolve();
        return { reserved: false, reservedMicroUsd: 0, spentMicroUsd: 0 };
      }

      const updated: DailyBudgetSnapshot = {
        budgetDate,
        reservedMicroUsd: existing.reservedMicroUsd + reserveMicroUsd,
        spentMicroUsd: existing.spentMicroUsd,
        requestCount: existing.requestCount + 1,
      };
      budgets.set(budgetDate, updated);
      await Promise.resolve();
      return {
        reserved: true,
        reservedMicroUsd: updated.reservedMicroUsd,
        spentMicroUsd: updated.spentMicroUsd,
      };
    },
    async reconcileDailyBudget({
      budgetDate,
      reserveMicroUsd,
      actualMicroUsd,
    }) {
      const row = budgets.get(budgetDate);
      if (!row) return;
      row.reservedMicroUsd = Math.max(0, row.reservedMicroUsd - reserveMicroUsd);
      row.spentMicroUsd += actualMicroUsd;
    },
    async releaseDailyBudgetReservation({ budgetDate, reserveMicroUsd }) {
      const row = budgets.get(budgetDate);
      if (!row) return;
      row.reservedMicroUsd = Math.max(0, row.reservedMicroUsd - reserveMicroUsd);
    },
    async getDailyBudgetSnapshot(budgetDate) {
      return budgets.get(budgetDate) ?? null;
    },
  };
}

describe("Persistent Atomic LLM Security Guard", () => {
  it("prevents concurrent requests from reserving more than the remaining daily budget", async () => {
    const store = createAtomicTestStore();
    const inputChars = 300;
    const perRequestMicro = estimateMaxRequestCostMicroUsd(inputChars);
    // Allow at most 3 requests worth of budget
    const capUsd = (perRequestMicro * 3.4) / 1_000_000;
    const nowMs = Date.UTC(2026, 11, 18, 10, 0, 0);

    const attempts = Array.from({ length: 10 }, (_, idx) =>
      checkAndReserveIntakeBudget(`203.0.113.${idx}`, inputChars, {
        nowMs,
        dailySpendCapUsd: capUsd,
        maxRequestsPerHour: 100,
        store,
      }),
    );

    const settled = await Promise.allSettled(attempts);
    const succeeded = settled.filter((r) => r.status === "fulfilled");
    const rejected = settled.filter((r) => r.status === "rejected");

    expect(succeeded).toHaveLength(3);
    expect(rejected).toHaveLength(7);
    for (const item of rejected) {
      if (item.status === "rejected") {
        expect(item.reason).toBeInstanceOf(IntakeGuardError);
        expect((item.reason as IntakeGuardError).code).toBe(
          "DAILY_CAP_EXCEEDED",
        );
      }
    }

    const snapshot = await store.getDailyBudgetSnapshot("2026-12-18");
    expect(snapshot?.reservedMicroUsd).toBe(perRequestMicro * 3);
    expect(snapshot?.reservedMicroUsd).toBeLessThanOrEqual(usdToMicroUsd(capUsd));
  });

  it("reconciles reservation against actual usageMetadata and releases unused reservations on failure", async () => {
    const store = createAtomicTestStore();
    const nowMs = Date.UTC(2026, 11, 18, 12, 0, 0);

    const r1 = await checkAndReserveIntakeBudget("198.51.100.1", 300, {
      nowMs,
      dailySpendCapUsd: 5,
      store,
    });

    // Actual tokens are much smaller than the worst-case 1500-output-token reserve
    await r1.reconcile(600, 120);
    const expectedActual = estimateCostMicroUsd(600, 120);

    let snapshot = await store.getDailyBudgetSnapshot("2026-12-18");
    expect(snapshot?.reservedMicroUsd).toBe(0);
    expect(snapshot?.spentMicroUsd).toBe(expectedActual);

    // Failed upstream request releases full reservation without adding to spent
    const r2 = await checkAndReserveIntakeBudget("198.51.100.1", 300, {
      nowMs,
      dailySpendCapUsd: 5,
      store,
    });
    snapshot = await store.getDailyBudgetSnapshot("2026-12-18");
    expect(snapshot?.reservedMicroUsd).toBe(r2.reservedMicroUsd);

    await r2.releaseOnFailure();
    snapshot = await store.getDailyBudgetSnapshot("2026-12-18");
    expect(snapshot?.reservedMicroUsd).toBe(0);
    expect(snapshot?.spentMicroUsd).toBe(expectedActual);
  });

  it("resets daily budget cleanly at UTC midnight boundary", async () => {
    const store = createAtomicTestStore();
    const perRequestMicro = estimateMaxRequestCostMicroUsd(300);
    const tightCapUsd = (perRequestMicro * 1.2) / 1_000_000;

    // Exhaust budget at 23:59:59 UTC on 2026-12-18
    const beforeMidnight = Date.UTC(2026, 11, 18, 23, 59, 59);
    const r1 = await checkAndReserveIntakeBudget("198.51.100.2", 300, {
      nowMs: beforeMidnight,
      dailySpendCapUsd: tightCapUsd,
      store,
    });
    await r1.reconcile();

    await expect(
      checkAndReserveIntakeBudget("198.51.100.2", 300, {
        nowMs: beforeMidnight,
        dailySpendCapUsd: tightCapUsd,
        store,
      }),
    ).rejects.toThrowError(/Daily AI intake spend cap/i);

    // At 00:00:00 UTC on 2026-12-19, new UTC budget window allows request
    const afterMidnight = Date.UTC(2026, 11, 19, 0, 0, 0);
    const r2 = await checkAndReserveIntakeBudget("198.51.100.2", 300, {
      nowMs: afterMidnight,
      dailySpendCapUsd: tightCapUsd,
      store,
    });
    expect(r2.budgetDate).toBe("2026-12-19");
  });

  it("enforces persistent per-IP hourly rate limits and rejects oversized inputs", async () => {
    const store = createAtomicTestStore();
    const nowMs = Date.UTC(2026, 11, 18, 14, 15, 0);

    await expect(
      checkAndReserveIntakeBudget("192.0.2.1", 2500, {
        nowMs,
        maxInputChars: 2000,
        store,
      }),
    ).rejects.toMatchObject({ code: "INPUT_TOO_LONG", statusCode: 400 });

    await checkAndReserveIntakeBudget("192.0.2.1", 200, {
      nowMs,
      maxRequestsPerHour: 2,
      store,
    });
    await checkAndReserveIntakeBudget("192.0.2.1", 200, {
      nowMs,
      maxRequestsPerHour: 2,
      store,
    });

    await expect(
      checkAndReserveIntakeBudget("192.0.2.1", 200, {
        nowMs,
        maxRequestsPerHour: 2,
        store,
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED", statusCode: 429 });
  });

  it("fails closed (503 GUARD_UNAVAILABLE) when database storage is unavailable", async () => {
    const failingStore: IntakeGuardStore = {
      async consumeRateLimitSlot() {
        throw new Error("Connection refused");
      },
      async reserveDailyBudget() {
        throw new Error("Connection refused");
      },
      async reconcileDailyBudget() {},
      async releaseDailyBudgetReservation() {},
      async getDailyBudgetSnapshot() {
        return null;
      },
    };

    await expect(
      checkAndReserveIntakeBudget("192.0.2.5", 200, { store: failingStore }),
    ).rejects.toMatchObject({ code: "GUARD_UNAVAILABLE", statusCode: 503 });
  });

  it("Drizzle store handles atomic SQL row returns, empty-row conflicts, and release", async () => {
    const executeMock = vi
      .fn()
      // 1. consumeRateLimitSlot -> allowed
      .mockResolvedValueOnce({ rows: [{ request_count: 1 }] })
      // 2. reserveDailyBudget -> 0 rows (cap exhausted)
      .mockResolvedValueOnce({ rows: [] })
      // 3. releaseDailyBudgetReservation
      .mockResolvedValueOnce({ rows: [] });

    const drizzleStore = createDrizzleIntakeGuardStore({
      execute: executeMock,
    } as never);

    const rate = await drizzleStore.consumeRateLimitSlot({
      bucketKey: "hash:2026-12-18T14",
      maxRequests: 20,
      windowEnd: new Date("2026-12-18T15:00:00.000Z"),
    });
    expect(rate).toEqual({ allowed: true, requestCount: 1 });

    const budget = await drizzleStore.reserveDailyBudget({
      budgetDate: "2026-12-18",
      reserveMicroUsd: 10000,
      capMicroUsd: 5_000_000,
    });
    expect(budget.reserved).toBe(false);

    await drizzleStore.releaseDailyBudgetReservation({
      budgetDate: "2026-12-18",
      reserveMicroUsd: 10000,
    });
    expect(executeMock).toHaveBeenCalledTimes(3);
  });

  it("POST /api/intake fails closed without calling Gemini when DB is unavailable", async () => {
    const prevDb = process.env.DATABASE_URL;
    const prevKey = process.env.GEMINI_API_KEY;
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    try {
      delete process.env.DATABASE_URL;
      process.env.GEMINI_API_KEY = "test-key-present";

      const { POST } = await import("@/app/api/intake/route");
      const req = new Request("http://localhost:3000/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description:
            "We run a support bot on GPT-4o handling 40k chats per month.",
        }),
      });

      const res = await POST(req);
      const body = (await res.json()) as { ok: boolean; reason: string };

      expect(res.status).toBe(503);
      expect(body.ok).toBe(false);
      expect(body.reason).toBe("GUARD_UNAVAILABLE");
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
      if (prevDb !== undefined) process.env.DATABASE_URL = prevDb;
      else delete process.env.DATABASE_URL;
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
      else delete process.env.GEMINI_API_KEY;
    }
  });
});
