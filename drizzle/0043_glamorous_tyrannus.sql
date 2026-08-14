CREATE TABLE `outreach_prospect_lists` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	`updated_at` text DEFAULT (current_timestamp) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `outreach_prospect_lists_project_name_idx` ON `outreach_prospect_lists` (`project_id`,`name`);--> statement-breakpoint
ALTER TABLE `outreach_prospects` ADD `list_id` text REFERENCES outreach_prospect_lists(id);--> statement-breakpoint
CREATE INDEX `outreach_prospects_list_updated_idx` ON `outreach_prospects` (`list_id`,`updated_at`);