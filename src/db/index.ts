import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { getServerEnv } from "@/lib/env";
import * as schema from "./schema";

export type Database = NeonHttpDatabase<typeof schema>;

let cachedDb: Database | null = null;

export function getDb(): Database {
  if (typeof window !== "undefined") {
    throw new Error(
      "Security violation: Database client cannot be imported or executed in client-side code.",
    );
  }

  if (cachedDb) {
    return cachedDb;
  }

  const { DATABASE_URL } = getServerEnv();
  if (!DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not configured. Set it in .env.local to enable report and lead persistence.",
    );
  }

  const sql = neon(DATABASE_URL);
  cachedDb = drizzle(sql, { schema });
  return cachedDb;
}
