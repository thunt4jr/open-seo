import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  outreachCompetitors,
  outreachMessages,
  outreachProspectCompetitors,
  outreachProspectLists,
  outreachProspects,
} from "@/db/schema";
import { AppError } from "@/server/lib/errors";
import { normalizeBacklinksTarget } from "@/server/lib/dataforseo";
import type {
  SaveOutreachProspectInput,
  UpdateOutreachProspectInput,
} from "@/types/schemas/outreach";
import {
  ensureDefaultProspectList,
  getProspectList,
  prepareProjectProspectLists,
} from "./OutreachProspectListRepository";

async function listByProject(projectId: string) {
  await prepareProjectProspectLists(projectId);
  const prospects = await db
    .select()
    .from(outreachProspects)
    .where(eq(outreachProspects.projectId, projectId))
    .orderBy(desc(outreachProspects.updatedAt), desc(outreachProspects.id));

  if (prospects.length === 0) return [];

  const prospectIds = prospects.map((prospect) => prospect.id);
  const [competitorRows, messageRows, lists] = await Promise.all([
    db
      .select({
        prospectId: outreachProspectCompetitors.prospectId,
        domain: outreachCompetitors.domain,
      })
      .from(outreachProspectCompetitors)
      .innerJoin(
        outreachCompetitors,
        eq(outreachCompetitors.id, outreachProspectCompetitors.competitorId),
      )
      .where(inArray(outreachProspectCompetitors.prospectId, prospectIds)),
    db
      .select()
      .from(outreachMessages)
      .where(inArray(outreachMessages.prospectId, prospectIds))
      .orderBy(desc(outreachMessages.updatedAt), desc(outreachMessages.id)),
    db
      .select({
        id: outreachProspectLists.id,
        name: outreachProspectLists.name,
      })
      .from(outreachProspectLists)
      .where(eq(outreachProspectLists.projectId, projectId)),
  ]);

  const listNames = new Map(lists.map((list) => [list.id, list.name]));

  const competitorsByProspect = new Map<string, string[]>();
  for (const row of competitorRows) {
    const domains = competitorsByProspect.get(row.prospectId) ?? [];
    domains.push(row.domain);
    competitorsByProspect.set(row.prospectId, domains);
  }

  const latestDraftByProspect = new Map<string, (typeof messageRows)[number]>();
  const messagesByProspect = new Map<string, (typeof messageRows)[number][]>();
  for (const message of messageRows) {
    const messages = messagesByProspect.get(message.prospectId) ?? [];
    messages.push(message);
    messagesByProspect.set(message.prospectId, messages);
    if (
      message.status === "draft" &&
      !latestDraftByProspect.has(message.prospectId)
    ) {
      latestDraftByProspect.set(message.prospectId, message);
    }
  }

  return prospects.map((prospect) => ({
    ...prospect,
    listName: prospect.listId ? (listNames.get(prospect.listId) ?? null) : null,
    competitorDomains: competitorsByProspect.get(prospect.id) ?? [],
    latestDraft: latestDraftByProspect.get(prospect.id) ?? null,
    messages: messagesByProspect.get(prospect.id) ?? [],
  }));
}

async function getById(projectId: string, prospectId: string) {
  const [prospect] = await db
    .select()
    .from(outreachProspects)
    .where(
      and(
        eq(outreachProspects.id, prospectId),
        eq(outreachProspects.projectId, projectId),
      ),
    )
    .limit(1);

  return prospect ?? null;
}

async function saveProspect(input: SaveOutreachProspectInput) {
  const domain = normalizeBacklinksTarget(input.domain, {
    scope: "domain",
  }).apiTarget;
  const now = new Date().toISOString();
  const list = input.listId
    ? await getProspectList(input.projectId, input.listId)
    : await ensureDefaultProspectList(input.projectId);
  if (!list) throw new AppError("NOT_FOUND");
  const [prospect] = await db
    .insert(outreachProspects)
    .values({
      id: crypto.randomUUID(),
      projectId: input.projectId,
      listId: list.id,
      domain,
      sourceUrl: input.sourceUrl ?? `https://${domain}`,
      targetUrl: input.targetUrl ?? null,
      domainRank: input.domainRank ?? null,
      spamScore: input.spamScore ?? null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [outreachProspects.projectId, outreachProspects.domain],
      set: {
        listId: list.id,
        domainRank: input.domainRank ?? null,
        spamScore: input.spamScore ?? null,
        updatedAt: now,
      },
    })
    .returning();

  if (!prospect) throw new AppError("INTERNAL_ERROR");

  const competitorDomains = [
    ...new Set(
      input.competitorDomains
        .map(
          (competitorDomain) =>
            normalizeBacklinksTarget(competitorDomain, { scope: "domain" })
              .apiTarget,
        )
        .filter(Boolean),
    ),
  ];

  if (competitorDomains.length > 0) {
    await db
      .insert(outreachCompetitors)
      .values(
        competitorDomains.map((competitorDomain) => ({
          id: crypto.randomUUID(),
          projectId: input.projectId,
          domain: competitorDomain,
        })),
      )
      .onConflictDoNothing();

    const competitors = await db
      .select({ id: outreachCompetitors.id })
      .from(outreachCompetitors)
      .where(
        and(
          eq(outreachCompetitors.projectId, input.projectId),
          inArray(outreachCompetitors.domain, competitorDomains),
        ),
      );

    if (competitors.length > 0) {
      await db
        .insert(outreachProspectCompetitors)
        .values(
          competitors.map((competitor) => ({
            prospectId: prospect.id,
            competitorId: competitor.id,
          })),
        )
        .onConflictDoNothing();
    }
  }

  return prospect;
}

async function updateProspect(input: UpdateOutreachProspectInput) {
  const list = input.listId
    ? await getProspectList(input.projectId, input.listId)
    : null;
  if (input.listId && !list) throw new AppError("NOT_FOUND");
  const [prospect] = await db
    .update(outreachProspects)
    .set({
      ...(list ? { listId: list.id } : {}),
      sourceUrl: input.sourceUrl ?? null,
      targetUrl: input.targetUrl ?? null,
      contactName: input.contactName ?? null,
      contactEmail: input.contactEmail,
      status: input.status,
      notes: input.notes ?? null,
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(outreachProspects.id, input.prospectId),
        eq(outreachProspects.projectId, input.projectId),
      ),
    )
    .returning();

  if (!prospect) throw new AppError("NOT_FOUND");
  return prospect;
}

async function deleteProspect(projectId: string, prospectId: string) {
  const deleted = await db
    .delete(outreachProspects)
    .where(
      and(
        eq(outreachProspects.id, prospectId),
        eq(outreachProspects.projectId, projectId),
      ),
    )
    .returning({ id: outreachProspects.id });
  if (deleted.length === 0) throw new AppError("NOT_FOUND");
}

async function saveDraft(input: {
  projectId: string;
  prospectId: string;
  messageId?: string;
  subject: string;
  body: string;
}) {
  const prospect = await getById(input.projectId, input.prospectId);
  if (!prospect) throw new AppError("NOT_FOUND");

  if (input.messageId) {
    const [message] = await db
      .update(outreachMessages)
      .set({
        subject: input.subject,
        body: input.body,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(outreachMessages.id, input.messageId),
          eq(outreachMessages.prospectId, prospect.id),
          eq(outreachMessages.status, "draft"),
        ),
      )
      .returning();
    if (!message) throw new AppError("NOT_FOUND");
    return message;
  }

  const [message] = await db
    .insert(outreachMessages)
    .values({
      id: crypto.randomUUID(),
      prospectId: prospect.id,
      subject: input.subject,
      body: input.body,
    })
    .returning();
  if (!message) throw new AppError("INTERNAL_ERROR");
  return message;
}

async function markDraftSent(input: {
  projectId: string;
  prospectId: string;
  messageId: string;
  recipientEmail: string;
  provider: "resend" | "ses";
  providerMessageId: string;
}) {
  const prospect = await getById(input.projectId, input.prospectId);
  if (!prospect) throw new AppError("NOT_FOUND");

  const now = new Date().toISOString();
  const [message] = await db
    .update(outreachMessages)
    .set({
      status: "sent",
      provider: input.provider,
      recipientEmail: input.recipientEmail,
      providerMessageId: input.providerMessageId,
      sentAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(outreachMessages.id, input.messageId),
        eq(outreachMessages.prospectId, prospect.id),
        eq(outreachMessages.status, "sending"),
      ),
    )
    .returning();
  if (!message) throw new AppError("NOT_FOUND");

  await db
    .update(outreachProspects)
    .set({ status: "contacted", updatedAt: now })
    .where(eq(outreachProspects.id, prospect.id));

  return message;
}

async function reserveDraftForSend(input: {
  projectId: string;
  prospectId: string;
  messageId: string;
  subject: string;
  body: string;
}) {
  const prospect = await getById(input.projectId, input.prospectId);
  if (!prospect) throw new AppError("NOT_FOUND");

  const [message] = await db
    .update(outreachMessages)
    .set({
      subject: input.subject,
      body: input.body,
      status: "sending",
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(outreachMessages.id, input.messageId),
        eq(outreachMessages.prospectId, prospect.id),
        eq(outreachMessages.status, "draft"),
      ),
    )
    .returning();
  if (!message) throw new AppError("NOT_FOUND");
  return message;
}

async function releaseDraftAfterSendFailure(input: {
  projectId: string;
  prospectId: string;
  messageId: string;
}) {
  const prospect = await getById(input.projectId, input.prospectId);
  if (!prospect) throw new AppError("NOT_FOUND");

  await db
    .update(outreachMessages)
    .set({ status: "draft", updatedAt: new Date().toISOString() })
    .where(
      and(
        eq(outreachMessages.id, input.messageId),
        eq(outreachMessages.prospectId, prospect.id),
        eq(outreachMessages.status, "sending"),
      ),
    );
}

export const OutreachRepository = {
  listByProject,
  getById,
  saveProspect,
  updateProspect,
  deleteProspect,
  saveDraft,
  reserveDraftForSend,
  releaseDraftAfterSendFailure,
  markDraftSent,
} as const;
