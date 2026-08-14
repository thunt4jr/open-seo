CREATE TABLE "outreach_prospect_lists" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" text DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') NOT NULL,
	"updated_at" text DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') NOT NULL
);
--> statement-breakpoint
ALTER TABLE "outreach_prospects" ADD COLUMN "list_id" text;--> statement-breakpoint
ALTER TABLE "outreach_prospect_lists" ADD CONSTRAINT "outreach_prospect_lists_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "outreach_prospect_lists_project_name_idx" ON "outreach_prospect_lists" USING btree ("project_id","name");--> statement-breakpoint
ALTER TABLE "outreach_prospects" ADD CONSTRAINT "outreach_prospects_list_id_outreach_prospect_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."outreach_prospect_lists"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "outreach_prospects_list_updated_idx" ON "outreach_prospects" USING btree ("list_id","updated_at");