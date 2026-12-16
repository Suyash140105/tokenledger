import { getDb } from "@/db";
import { leads, type NewLeadRow } from "@/db/schema";

export async function createLeadRecord(
  input: NewLeadRow,
): Promise<{ id: string; createdAt: Date }> {
  const db = getDb();
  const [created] = await db
    .insert(leads)
    .values(input)
    .returning({ id: leads.id, createdAt: leads.createdAt });

  if (!created) {
    throw new Error("Failed to persist lead record.");
  }

  return created;
}
