import { generateText, Output } from "ai";
import { z } from "zod";
import { buildCacheKey, getCached, setCached } from "@/server/lib/r2-cache";
import { createDataforseoClient } from "@/server/lib/dataforseo";
import { normalizeBacklinksTarget } from "@/server/lib/dataforseo";
import type { BacklinksDomainIntersectionItem } from "@/server/lib/dataforseo";
import type { BillingCustomerContext } from "@/server/billing/subscription";
import { buildChatAgentModel } from "@/server/lib/openrouter";
import { AppError } from "@/server/lib/errors";
import { openRouterCostUsd } from "@/server/lib/chatAgent";
import { isHostedServerAuthMode } from "@/server/lib/runtime-env";
import {
  checkUsageCreditsDepleted,
  trackUsageCreditSpend,
} from "@/server/billing/subscription";
import { OutreachRepository } from "@/server/features/outreach/repositories/OutreachRepository";
import { sendWithResend } from "@/server/features/outreach/services/ResendOutreachService";
import {
  SesOutreachError,
  sendWithSes,
} from "@/server/features/outreach/services/SesOutreachService";
import {
  normalizeOutreachDomain,
  OUTREACH_TEMPLATES,
  type OutreachModelId,
} from "@/shared/outreach";
import type {
  OutreachLinkGapInput,
  SaveOutreachProspectsInput,
  SendOutreachMessageInput,
} from "@/types/schemas/outreach";

const LINK_GAP_TTL_SECONDS = 6 * 60 * 60;

const linkGapResultSchema = z.object({
  rows: z.array(
    z.object({
      domain: z.string(),
      competitorDomains: z.array(z.string()),
      domainRank: z.number().nullable(),
      backlinks: z.number().nullable(),
      spamScore: z.number().nullable(),
      firstSeen: z.string().nullable(),
    }),
  ),
  totalCount: z.number().nullable(),
  page: z.number(),
  pageSize: z.number(),
  hasMore: z.boolean(),
  fetchedAt: z.string(),
});

const generatedDraftSchema = z.object({
  subject: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(1200),
});

type OutreachEmailConfig =
  | {
      provider: "resend";
      apiKey: string;
      fromEmail: string;
    }
  | {
      provider: "ses";
      region: string;
      accessKeyId: string;
      secretAccessKey: string;
      sessionToken?: string;
      fromEmail: string;
    };

export function mapIntersectionRow(
  item: BacklinksDomainIntersectionItem,
  targetDomains: Map<string, string>,
) {
  const intersections = Object.entries(item.domain_intersection ?? {}).filter(
    ([, value]) => Boolean(value?.target),
  );
  const domain = normalizeOutreachDomain(
    intersections.find(([, value]) => value.target)?.[1].target ?? "",
  );
  if (!domain) return null;

  const metrics = intersections.map(([, value]) => value);
  const ranks = metrics.flatMap((value) =>
    value.rank == null ? [] : [value.rank],
  );
  const spamScores = metrics.flatMap((value) =>
    value.backlinks_spam_score == null ? [] : [value.backlinks_spam_score],
  );
  const backlinkCounts = metrics.flatMap((value) =>
    value.backlinks == null ? [] : [value.backlinks],
  );
  const firstSeenDates = metrics
    .flatMap((value) => (value.first_seen ? [value.first_seen] : []))
    .toSorted();

  return {
    domain,
    competitorDomains: intersections
      .map(([key]) => targetDomains.get(key))
      .filter((value): value is string => Boolean(value)),
    domainRank: ranks.length > 0 ? Math.max(...ranks) : null,
    backlinks:
      backlinkCounts.length > 0
        ? backlinkCounts.reduce((sum, value) => sum + value, 0)
        : null,
    spamScore:
      spamScores.length > 0
        ? Math.round(
            spamScores.reduce((sum, value) => sum + value, 0) /
              spamScores.length,
          )
        : null,
    firstSeen: firstSeenDates[0] ?? null,
  };
}

async function researchLinkGap(
  input: OutreachLinkGapInput,
  billingCustomer: BillingCustomerContext,
  projectDomain: string | null,
) {
  const ownDomain = normalizeBacklinksTarget(projectDomain ?? "", {
    scope: "domain",
  }).apiTarget;

  const competitors = [
    ...new Set(
      input.competitorDomains.map(
        (domain) =>
          normalizeBacklinksTarget(domain, { scope: "domain" }).apiTarget,
      ),
    ),
  ].filter((domain) => domain !== ownDomain);
  if (competitors.length === 0) throw new AppError("VALIDATION_ERROR");

  const cacheKey = await buildCacheKey("outreach:link-gap", {
    organizationId: billingCustomer.organizationId,
    projectId: input.projectId,
    ownDomain,
    competitors,
    page: input.page,
    pageSize: input.pageSize,
  });
  const cached = linkGapResultSchema.safeParse(await getCached(cacheKey));
  if (cached.success) return cached.data;

  const targets = Object.fromEntries(
    competitors.map((domain, index) => [String(index + 1), domain]),
  );
  const targetDomains = new Map(Object.entries(targets));
  const offset = (input.page - 1) * input.pageSize;
  const response = await createDataforseoClient(
    billingCustomer,
  ).backlinks.domainIntersection({
    targets,
    excludeTargets: [ownDomain],
    limit: input.pageSize,
    offset,
  });

  const rows = response.items
    .map((item) => mapIntersectionRow(item, targetDomains))
    .filter((row): row is NonNullable<typeof row> => row !== null);
  const result = {
    rows,
    totalCount: response.totalCount,
    page: input.page,
    pageSize: input.pageSize,
    hasMore:
      response.totalCount == null
        ? rows.length === input.pageSize
        : offset + rows.length < response.totalCount,
    fetchedAt: new Date().toISOString(),
  };
  await setCached(cacheKey, result, LINK_GAP_TTL_SECONDS).catch(
    (error: unknown) => {
      console.error("outreach.link-gap.cache-write failed:", error);
    },
  );
  return result;
}

async function saveProspects(input: SaveOutreachProspectsInput) {
  const saved = [];
  for (const prospect of input.prospects) {
    saved.push(
      await OutreachRepository.saveProspect({
        ...prospect,
        projectId: input.projectId,
        listId: input.listId,
      }),
    );
  }
  return saved;
}

async function generateDraft(
  input: {
    projectId: string;
    prospectId: string;
    apiKey: string;
    model: OutreachModelId;
    templateId: (typeof OUTREACH_TEMPLATES)[number]["id"];
    senderName?: string;
    senderCompany?: string;
    valueReason: string;
  },
  billingCustomer: BillingCustomerContext,
) {
  const prospects = await OutreachRepository.listByProject(input.projectId);
  const prospect = prospects.find((entry) => entry.id === input.prospectId);
  if (!prospect) throw new AppError("NOT_FOUND");

  const template = OUTREACH_TEMPLATES.find(
    (entry) => entry.id === input.templateId,
  );
  if (!template) throw new AppError("VALIDATION_ERROR");

  let monthlyRemaining: number | null = null;
  if (await isHostedServerAuthMode()) {
    const credits = await checkUsageCreditsDepleted(billingCustomer);
    if (credits.depleted) throw new AppError("INSUFFICIENT_CREDITS");
    monthlyRemaining = credits.monthlyRemaining;
  }

  let generatedCostUsd = 0;
  let spendTracked = false;
  const trackGeneratedSpend = async () => {
    if (monthlyRemaining === null || generatedCostUsd <= 0 || spendTracked) {
      return;
    }
    spendTracked = true;
    await trackUsageCreditSpend({
      customer: billingCustomer,
      customerId: billingCustomer.organizationId,
      creditFeature: "outreach",
      costUsd: generatedCostUsd,
      monthlyRemaining,
      properties: { provider: "openrouter" },
    });
  };

  try {
    const result = await generateText({
      model: buildChatAgentModel(input.apiKey, input.model),
      output: Output.object({ schema: generatedDraftSchema }),
      maxOutputTokens: 350,
      temperature: 0.3,
      system:
        "Write a short backlink outreach email. Use only the supplied facts. Do not invent names, claims, visits, compliments, or prior relationships. Keep the body under 110 words. Use plain text and one clear request. Do not use markdown.",
      prompt: [
        `Template: ${template.label}`,
        `Template instruction: ${template.instruction}`,
        `Recipient name: ${prospect.contactName || "unknown"}`,
        `Recipient domain: ${prospect.domain}`,
        `Relevant page: ${prospect.sourceUrl || "not supplied"}`,
        `Page to suggest: ${prospect.targetUrl || "not supplied"}`,
        `Competitors linked: ${prospect.competitorDomains.join(", ") || "not supplied"}`,
        `Sender name: ${input.senderName || "not supplied"}`,
        `Sender company: ${input.senderCompany || "not supplied"}`,
        `Why the resource is useful: ${input.valueReason}`,
      ].join("\n"),
      onFinish: (event) => {
        generatedCostUsd = event.steps.reduce(
          (sum, step) => sum + openRouterCostUsd(step.providerMetadata),
          0,
        );
      },
    });

    if (generatedCostUsd <= 0) {
      generatedCostUsd = openRouterCostUsd(result.providerMetadata);
    }
    await trackGeneratedSpend();

    const draft = generatedDraftSchema.parse(result.output);
    return OutreachRepository.saveDraft({
      projectId: input.projectId,
      prospectId: input.prospectId,
      subject: draft.subject,
      body: draft.body,
    });
  } catch (error) {
    await trackGeneratedSpend();
    if (error instanceof AppError) throw error;
    throw new AppError("VALIDATION_ERROR");
  }
}

async function sendMessage(
  input: SendOutreachMessageInput,
  loadEmailConfig: () => Promise<OutreachEmailConfig>,
) {
  if (await isHostedServerAuthMode()) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Direct email sending is available only in self-hosted deployments.",
    );
  }
  const emailConfig = await loadEmailConfig();

  const prospect = await OutreachRepository.getById(
    input.projectId,
    input.prospectId,
  );
  if (!prospect?.contactEmail) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Add a contact email before sending outreach.",
    );
  }

  const draft = await OutreachRepository.reserveDraftForSend({
    projectId: input.projectId,
    prospectId: input.prospectId,
    messageId: input.messageId,
    subject: input.subject,
    body: input.body,
  });

  try {
    const sent =
      emailConfig.provider === "resend"
        ? await sendWithResend({
            apiKey: emailConfig.apiKey,
            fromEmail: emailConfig.fromEmail,
            fromName: input.fromName,
            toEmail: prospect.contactEmail,
            subject: draft.subject,
            body: draft.body,
            idempotencyKey: draft.id,
          })
        : await sendWithSes({
            region: emailConfig.region,
            accessKeyId: emailConfig.accessKeyId,
            secretAccessKey: emailConfig.secretAccessKey,
            sessionToken: emailConfig.sessionToken,
            fromEmail: emailConfig.fromEmail,
            fromName: input.fromName,
            toEmail: prospect.contactEmail,
            subject: draft.subject,
            body: draft.body,
          });

    return await OutreachRepository.markDraftSent({
      projectId: input.projectId,
      prospectId: input.prospectId,
      messageId: draft.id,
      recipientEmail: prospect.contactEmail,
      provider: emailConfig.provider,
      providerMessageId: sent.id,
    });
  } catch (error) {
    if (
      emailConfig.provider === "resend" ||
      (error instanceof SesOutreachError && error.deliveryRejected)
    ) {
      await releaseSendReservation(input, draft.id);
    }
    throw error;
  }
}

async function releaseSendReservation(
  input: Pick<SendOutreachMessageInput, "projectId" | "prospectId">,
  messageId: string,
) {
  await OutreachRepository.releaseDraftAfterSendFailure({
    projectId: input.projectId,
    prospectId: input.prospectId,
    messageId,
  });
}

export const OutreachService = {
  researchLinkGap,
  saveProspects,
  generateDraft,
  sendMessage,
} as const;
