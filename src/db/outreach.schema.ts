import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { projects } from "./app.schema";

export const outreachCompetitors = sqliteTable(
  "outreach_competitors",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    domain: text("domain").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  (table) => [
    uniqueIndex("outreach_competitors_project_domain_idx").on(
      table.projectId,
      table.domain,
    ),
  ],
);

export const outreachProspectLists = sqliteTable(
  "outreach_prospect_lists",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(current_timestamp)`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  (table) => [
    uniqueIndex("outreach_prospect_lists_project_name_idx").on(
      table.projectId,
      table.name,
    ),
  ],
);

export const outreachProspects = sqliteTable(
  "outreach_prospects",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    listId: text("list_id").references(() => outreachProspectLists.id, {
      onDelete: "set null",
    }),
    domain: text("domain").notNull(),
    sourceUrl: text("source_url"),
    targetUrl: text("target_url"),
    contactName: text("contact_name"),
    contactEmail: text("contact_email"),
    status: text("status", {
      enum: [
        "new",
        "researching",
        "ready",
        "contacted",
        "replied",
        "link_acquired",
        "declined",
        "ignored",
      ],
    })
      .notNull()
      .default("new"),
    notes: text("notes"),
    domainRank: integer("domain_rank"),
    spamScore: integer("spam_score"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(current_timestamp)`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  (table) => [
    uniqueIndex("outreach_prospects_project_domain_idx").on(
      table.projectId,
      table.domain,
    ),
    index("outreach_prospects_project_status_updated_idx").on(
      table.projectId,
      table.status,
      table.updatedAt,
    ),
    index("outreach_prospects_list_updated_idx").on(
      table.listId,
      table.updatedAt,
    ),
  ],
);

export const outreachProspectCompetitors = sqliteTable(
  "outreach_prospect_competitors",
  {
    prospectId: text("prospect_id")
      .notNull()
      .references(() => outreachProspects.id, { onDelete: "cascade" }),
    competitorId: text("competitor_id")
      .notNull()
      .references(() => outreachCompetitors.id, { onDelete: "cascade" }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  (table) => [
    uniqueIndex("outreach_prospect_competitors_pair_idx").on(
      table.prospectId,
      table.competitorId,
    ),
    index("outreach_prospect_competitors_competitor_idx").on(
      table.competitorId,
    ),
  ],
);

export const outreachMessages = sqliteTable(
  "outreach_messages",
  {
    id: text("id").primaryKey(),
    prospectId: text("prospect_id")
      .notNull()
      .references(() => outreachProspects.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    recipientEmail: text("recipient_email"),
    status: text("status", { enum: ["draft", "sending", "sent", "failed"] })
      .notNull()
      .default("draft"),
    provider: text("provider"),
    providerMessageId: text("provider_message_id"),
    sentAt: text("sent_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(current_timestamp)`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  (table) => [
    index("outreach_messages_prospect_updated_idx").on(
      table.prospectId,
      table.updatedAt,
    ),
  ],
);
