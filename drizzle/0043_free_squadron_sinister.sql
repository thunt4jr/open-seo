CREATE TABLE `outreach_competitors` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`domain` text NOT NULL,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `outreach_competitors_project_domain_idx` ON `outreach_competitors` (`project_id`,`domain`);--> statement-breakpoint
CREATE TABLE `outreach_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`prospect_id` text NOT NULL,
	`subject` text NOT NULL,
	`body` text NOT NULL,
	`recipient_email` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`provider` text,
	`provider_message_id` text,
	`sent_at` text,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	`updated_at` text DEFAULT (current_timestamp) NOT NULL,
	FOREIGN KEY (`prospect_id`) REFERENCES `outreach_prospects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `outreach_messages_prospect_updated_idx` ON `outreach_messages` (`prospect_id`,`updated_at`);--> statement-breakpoint
CREATE TABLE `outreach_prospect_competitors` (
	`prospect_id` text NOT NULL,
	`competitor_id` text NOT NULL,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	FOREIGN KEY (`prospect_id`) REFERENCES `outreach_prospects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`competitor_id`) REFERENCES `outreach_competitors`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `outreach_prospect_competitors_pair_idx` ON `outreach_prospect_competitors` (`prospect_id`,`competitor_id`);--> statement-breakpoint
CREATE INDEX `outreach_prospect_competitors_competitor_idx` ON `outreach_prospect_competitors` (`competitor_id`);--> statement-breakpoint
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
CREATE TABLE `outreach_prospects` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`list_id` text,
	`domain` text NOT NULL,
	`source_url` text,
	`target_url` text,
	`contact_name` text,
	`contact_email` text,
	`status` text DEFAULT 'new' NOT NULL,
	`notes` text,
	`domain_rank` integer,
	`spam_score` integer,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	`updated_at` text DEFAULT (current_timestamp) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`list_id`) REFERENCES `outreach_prospect_lists`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `outreach_prospects_project_domain_idx` ON `outreach_prospects` (`project_id`,`domain`);--> statement-breakpoint
CREATE INDEX `outreach_prospects_project_status_updated_idx` ON `outreach_prospects` (`project_id`,`status`,`updated_at`);--> statement-breakpoint
CREATE INDEX `outreach_prospects_list_updated_idx` ON `outreach_prospects` (`list_id`,`updated_at`);