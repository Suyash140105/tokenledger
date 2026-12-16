import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { reports, type NewReportRow } from "@/db/schema";
import type { PublicReportRecord } from "@/types/workload";

export async function createReportRecord(
  input: NewReportRow,
): Promise<{ id: string; slug: string }> {
  const db = getDb();
  const [created] = await db
    .insert(reports)
    .values(input)
    .returning({ id: reports.id, slug: reports.slug });

  if (!created) {
    throw new Error("Failed to persist report record.");
  }

  return created;
}

export async function getPublicReportBySlug(
  slug: string,
): Promise<PublicReportRecord | null> {
  const db = getDb();
  const [row] = await db
    .select({
      slug: reports.slug,
      title: reports.title,
      intakeMode: reports.intakeMode,
      workloadLines: reports.workloadLines,
      analysisResult: reports.analysisResult,
      currentMonthlySpendUsd: reports.currentMonthlySpendUsd,
      optimisedMonthlySpendUsd: reports.optimisedMonthlySpendUsd,
      monthlySavingsUsd: reports.monthlySavingsUsd,
      annualSavingsUsd: reports.annualSavingsUsd,
      pricingSnapshotDate: reports.pricingSnapshotDate,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .where(eq(reports.slug, slug))
    .limit(1);

  return row ?? null;
}
