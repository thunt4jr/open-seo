CREATE TABLE "outreach_competitors" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"domain" text NOT NULL,
	"created_at" text DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outreach_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"prospect_id" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"recipient_email" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"provider" text,
	"provider_message_id" text,
	"sent_at" text,
	"created_at" text DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') NOT NULL,
	"updated_at" text DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outreach_prospect_competitors" (
	"prospect_id" text NOT NULL,
	"competitor_id" text NOT NULL,
	"created_at" text DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outreach_prospect_lists" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" text DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') NOT NULL,
	"updated_at" text DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outreach_prospects" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"list_id" text,
	"domain" text NOT NULL,
	"source_url" text,
	"target_url" text,
	"contact_name" text,
	"contact_email" text,
	"status" text DEFAULT 'new' NOT NULL,
	"notes" text,
	"domain_rank" integer,
	"spam_score" integer,
	"created_at" text DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') NOT NULL,
	"updated_at" text DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') NOT NULL
);
--> statement-breakpoint
ALTER TABLE "outreach_competitors" ADD CONSTRAINT "outreach_competitors_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_messages" ADD CONSTRAINT "outreach_messages_prospect_id_outreach_prospects_id_fk" FOREIGN KEY ("prospect_id") REFERENCES "public"."outreach_prospects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_prospect_competitors" ADD CONSTRAINT "outreach_prospect_competitors_prospect_id_outreach_prospects_id_fk" FOREIGN KEY ("prospect_id") REFERENCES "public"."outreach_prospects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_prospect_competitors" ADD CONSTRAINT "outreach_prospect_competitors_competitor_id_outreach_competitors_id_fk" FOREIGN KEY ("competitor_id") REFERENCES "public"."outreach_competitors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_prospect_lists" ADD CONSTRAINT "outreach_prospect_lists_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_prospects" ADD CONSTRAINT "outreach_prospects_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_prospects" ADD CONSTRAINT "outreach_prospects_list_id_outreach_prospect_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."outreach_prospect_lists"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "outreach_competitors_project_domain_idx" ON "outreach_competitors" USING btree ("project_id","domain");--> statement-breakpoint
CREATE INDEX "outreach_messages_prospect_updated_idx" ON "outreach_messages" USING btree ("prospect_id","updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX "outreach_prospect_competitors_pair_idx" ON "outreach_prospect_competitors" USING btree ("prospect_id","competitor_id");--> statement-breakpoint
CREATE INDEX "outreach_prospect_competitors_competitor_idx" ON "outreach_prospect_competitors" USING btree ("competitor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "outreach_prospect_lists_project_name_idx" ON "outreach_prospect_lists" USING btree ("project_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "outreach_prospects_project_domain_idx" ON "outreach_prospects" USING btree ("project_id","domain");--> statement-breakpoint
CREATE INDEX "outreach_prospects_project_status_updated_idx" ON "outreach_prospects" USING btree ("project_id","status","updated_at");--> statement-breakpoint
CREATE INDEX "outreach_prospects_list_updated_idx" ON "outreach_prospects" USING btree ("list_id","updated_at");