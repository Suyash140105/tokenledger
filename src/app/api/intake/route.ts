import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import {
  extractWorkloadWithGemini,
  PlainEnglishIntakeRequestSchema,
} from "@/lib/intake";
import {
  checkAndReserveIntakeBudget,
  extractClientIp,
  IntakeGuardError,
} from "@/lib/security/intake-guard";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        reason: "INVALID_REQUEST",
        message: "Request body must be valid JSON.",
      },
      { status: 400 },
    );
  }

  const parsed = PlainEnglishIntakeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        reason: "INVALID_REQUEST",
        message:
          parsed.error.issues[0]?.message ??
          "Please provide a valid workload description.",
      },
      { status: 400 },
    );
  }

  const env = getServerEnv();
  if (!env.GEMINI_API_KEY) {
    return NextResponse.json(
      {
        ok: false,
        reason: "MISSING_API_KEY",
        message:
          "AI intake is unavailable because GEMINI_API_KEY is not configured on the server. Enter or edit your workload manually below.",
      },
      { status: 503 },
    );
  }

  const clientIp = extractClientIp(request.headers);

  let reservation: Awaited<ReturnType<typeof checkAndReserveIntakeBudget>>;
  try {
    reservation = await checkAndReserveIntakeBudget(
      clientIp,
      parsed.data.description.length,
    );
  } catch (error) {
    if (error instanceof IntakeGuardError) {
      return NextResponse.json(
        {
          ok: false,
          reason: error.code,
          message: error.message,
        },
        {
          status: error.statusCode,
          headers: error.retryAfterSeconds
            ? { "Retry-After": String(error.retryAfterSeconds) }
            : undefined,
        },
      );
    }
    return NextResponse.json(
      {
        ok: false,
        reason: "GUARD_UNAVAILABLE",
        message:
          "AI intake is temporarily unavailable because budget enforcement storage could not be reached. Please enter your workload manually below.",
      },
      { status: 503 },
    );
  }

  const result = await extractWorkloadWithGemini(parsed.data.description);

  if (!result.ok) {
    if (
      result.reason === "MISSING_API_KEY" ||
      result.reason === "UPSTREAM_ERROR"
    ) {
      await reservation.releaseOnFailure().catch(() => undefined);
    } else if (result.reason === "INVALID_OUTPUT") {
      if (
        result.usage?.inputTokens !== undefined &&
        result.usage?.outputTokens !== undefined
      ) {
        await reservation
          .reconcile(result.usage.inputTokens, result.usage.outputTokens)
          .catch(() => undefined);
      } else {
        await reservation.releaseOnFailure().catch(() => undefined);
      }
    } else if (result.reason === "TIMEOUT") {
      // Timeout means Gemini may still have processed tokens; keep conservative reservation
      // settled as spent so the hard $5/day cap cannot be bypassed via client/upstream timeouts.
      await reservation.reconcile().catch(() => undefined);
    }

    const status = result.reason === "MISSING_API_KEY" ? 503 : 502;
    return NextResponse.json(
      {
        ok: false,
        reason: result.reason,
        message: result.message,
      },
      { status },
    );
  }

  await reservation
    .reconcile(result.usage?.inputTokens, result.usage?.outputTokens)
    .catch(() => undefined);

  return NextResponse.json(
    {
      ok: true,
      lines: result.lines,
      warnings: result.warnings,
      modelUsed: result.modelUsed,
    },
    { status: 200 },
  );
}
