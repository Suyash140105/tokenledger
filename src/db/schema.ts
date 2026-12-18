import {
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type {
  CostAnalysisSummary,
  IntakeMode,
  LeadIntent,
  SpendBand,
  WorkloadLineInput,
} from "@/types/workload";

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 32 }).notNull().unique(),
    title: varchar("title", { length: 160 }),
    intakeMode: varchar("intake_mode", { length: 24 })
      .$type<IntakeMode>()
      .notNull()
      .default("manual"),
    rawPromptInput: text("raw_prompt_input"),
    workloadLines: jsonb("workload_lines")
      .$type<WorkloadLineInput[]>()
      .notNull(),
    analysisResult: jsonb("analysis_result")
      .$type<CostAnalysisSummary>()
      .notNull(),
    currentMonthlySpendUsd: numeric("current_monthly_spend_usd", {
      precision: 12,
      scale: 2,
    }).notNull(),
    optimisedMonthlySpendUsd: numeric("optimised_monthly_spend_usd", {
      precision: 12,
      scale: 2,
    }).notNull(),
    monthlySavingsUsd: numeric("monthly_savings_usd", {
      precision: 12,
      scale: 2,
    }).notNull(),
    annualSavingsUsd: numeric("annual_savings_usd", {
      precision: 12,
      scale: 2,
    }).notNull(),
    pricingSnapshotDate: varchar("pricing_snapshot_date", {
      length: 16,
    }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("reports_created_at_idx").on(table.createdAt),
  ],
);

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reportId: uuid("report_id").references(() => reports.id, {
      onDelete: "set null",
    }),
    email: varchar("email", { length: 320 }).notNull(),
    companyName: varchar("company_name", { length: 160 }),
    role: varchar("role", { length: 120 }),
    monthlySpendBand: varchar("monthly_spend_band", {
      length: 40,
    }).$type<SpendBand>(),
    leadIntent: varchar("lead_intent", { length: 32 })
      .$type<LeadIntent>()
      .notNull()
      .default("save_report"),
    estimatedMonthlySavingsUsd: numeric("estimated_monthly_savings_usd", {
      precision: 12,
      scale: 2,
    }),
    emailSentAt: timestamp("email_sent_at", { withTimezone: true }),
    emailMessageId: varchar("email_message_id", { length: 128 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("leads_report_id_idx").on(table.reportId),
    index("leads_email_idx").on(table.email),
    index("leads_created_at_idx").on(table.createdAt),
  ],
);

export const llmDailyBudgets = pgTable("llm_daily_budgets", {
  budgetDate: varchar("budget_date", { length: 10 }).primaryKey(),
  reservedMicroUsd: integer("reserved_micro_usd").notNull().default(0),
  spentMicroUsd: integer("spent_micro_usd").notNull().default(0),
  requestCount: integer("request_count").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const intakeRateLimits = pgTable(
  "intake_rate_limits",
  {
    bucketKey: varchar("bucket_key", { length: 96 }).primaryKey(),
    requestCount: integer("request_count").notNull().default(0),
    windowEnd: timestamp("window_end", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("intake_rate_limits_window_end_idx").on(table.windowEnd)],
);

export type ReportRow = typeof reports.$inferSelect;
export type NewReportRow = typeof reports.$inferInsert;
export type LeadRow = typeof leads.$inferSelect;
export type NewLeadRow = typeof leads.$inferInsert;
export type LlmDailyBudgetRow = typeof llmDailyBudgets.$inferSelect;
export type IntakeRateLimitRow = typeof intakeRateLimits.$inferSelect;
