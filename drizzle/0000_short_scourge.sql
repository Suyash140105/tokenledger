CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid,
	"email" varchar(320) NOT NULL,
	"company_name" varchar(160),
	"role" varchar(120),
	"monthly_spend_band" varchar(40),
	"lead_intent" varchar(32) DEFAULT 'save_report' NOT NULL,
	"estimated_monthly_savings_usd" numeric(12, 2),
	"email_sent_at" timestamp with time zone,
	"email_message_id" varchar(128),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(32) NOT NULL,
	"title" varchar(160),
	"intake_mode" varchar(24) DEFAULT 'manual' NOT NULL,
	"raw_prompt_input" text,
	"workload_lines" jsonb NOT NULL,
	"analysis_result" jsonb NOT NULL,
	"current_monthly_spend_usd" numeric(12, 2) NOT NULL,
	"optimised_monthly_spend_usd" numeric(12, 2) NOT NULL,
	"monthly_savings_usd" numeric(12, 2) NOT NULL,
	"annual_savings_usd" numeric(12, 2) NOT NULL,
	"pricing_snapshot_date" varchar(16) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leads_report_id_idx" ON "leads" USING btree ("report_id");--> statement-breakpoint
CREATE INDEX "leads_email_idx" ON "leads" USING btree ("email");--> statement-breakpoint
CREATE INDEX "leads_created_at_idx" ON "leads" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "reports_created_at_idx" ON "reports" USING btree ("created_at");