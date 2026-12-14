CREATE TABLE IF NOT EXISTS "dataforseo_spend" (
	"id" serial PRIMARY KEY NOT NULL,
	"organization_id" text,
	"project_id" text,
	"task_id" text,
	"path" text NOT NULL,
	"credit_feature" text NOT NULL,
	"cost_usd" real NOT NULL,
	"subject" text,
	"source" text,
	"outcome" text DEFAULT 'ok' NOT NULL,
	"occurred_at" text DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "dataforseo_spend" ADD CONSTRAINT "dataforseo_spend_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "dataforseo_spend_occurred_idx" ON "dataforseo_spend" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "dataforseo_spend_feature_idx" ON "dataforseo_spend" USING btree ("credit_feature");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "dataforseo_spend_project_idx" ON "dataforseo_spend" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "dataforseo_spend_task_id_idx" ON "dataforseo_spend" USING btree ("task_id");--> statement-breakpoint
-- Fork: a database that ran the fork's old 0034_dataforseo_spend has a newer
-- migration timestamp than upstream's 0034-0037, so drizzle-kit skips them.
-- Replay them here; every statement is a no-op where they already ran.
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "terms_accepted_version" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "terms_accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "product_updates_opt_in" boolean;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "product_updates_changed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "indexnow_key" text;--> statement-breakpoint
DROP INDEX IF EXISTS "rank_tracking_configs_national_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "rank_tracking_configs_local_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "rank_tracking_configs_national_idx" ON "rank_tracking_configs" USING btree ("project_id","domain","location_code","language_code") WHERE "rank_tracking_configs"."location_name" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "rank_tracking_configs_local_idx" ON "rank_tracking_configs" USING btree ("project_id","domain","location_code","language_code","location_name") WHERE "rank_tracking_configs"."location_name" IS NOT NULL;
