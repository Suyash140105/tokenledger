CREATE TABLE "intake_rate_limits" (
	"bucket_key" varchar(96) PRIMARY KEY NOT NULL,
	"request_count" integer DEFAULT 0 NOT NULL,
	"window_end" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "llm_daily_budgets" (
	"budget_date" varchar(10) PRIMARY KEY NOT NULL,
	"reserved_micro_usd" integer DEFAULT 0 NOT NULL,
	"spent_micro_usd" integer DEFAULT 0 NOT NULL,
	"request_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "intake_rate_limits_window_end_idx" ON "intake_rate_limits" USING btree ("window_end");