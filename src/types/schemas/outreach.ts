import { z } from "zod";
import {
  OUTREACH_MODELS,
  OUTREACH_PROSPECT_STATUSES,
  OUTREACH_TEMPLATES,
} from "@/shared/outreach";

const domainSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine((value) => !/\s/.test(value), "Enter a domain without spaces");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);

const httpUrlSchema = z
  .url()
  .max(2048)
  .refine((value) => {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  }, "Use an http or https URL");

const optionalHttpUrl = z
  .union([httpUrlSchema, z.literal(""), z.null()])
  .transform((value) => value || null);

const outreachProspectStatusSchema = z.enum(OUTREACH_PROSPECT_STATUSES);
const outreachTemplateIdSchema = z.enum(
  OUTREACH_TEMPLATES.map((template) => template.id),
);
const outreachModelIdSchema = z.enum(OUTREACH_MODELS.map((model) => model.id));

export const outreachLinkGapInputSchema = z.object({
  projectId: z.string().min(1),
  competitorDomains: z.array(domainSchema).min(1).max(5),
  page: z.number().int().positive().default(1),
  pageSize: z.number().int().min(10).max(100).default(50),
});

export const outreachProjectInputSchema = z.object({
  projectId: z.string().min(1),
});

const prospectListNameSchema = z.string().trim().min(1).max(120);

export const createOutreachProspectListInputSchema = z.object({
  projectId: z.string().min(1),
  name: prospectListNameSchema,
});

export const renameOutreachProspectListInputSchema = z.object({
  projectId: z.string().min(1),
  listId: z.string().min(1),
  name: prospectListNameSchema,
});

export const saveOutreachProspectInputSchema = z.object({
  projectId: z.string().min(1),
  listId: z.string().min(1).optional(),
  domain: domainSchema,
  competitorDomains: z.array(domainSchema).max(5).default([]),
  sourceUrl: z.union([httpUrlSchema, z.literal("")]).optional(),
  targetUrl: z.union([httpUrlSchema, z.literal("")]).optional(),
  domainRank: z.number().int().min(0).max(100).nullable().optional(),
  spamScore: z.number().int().min(0).max(100).nullable().optional(),
});

export const saveOutreachProspectsInputSchema = z.object({
  projectId: z.string().min(1),
  listId: z.string().min(1).optional(),
  prospects: z
    .array(
      saveOutreachProspectInputSchema.omit({ projectId: true, listId: true }),
    )
    .min(1)
    .max(100),
});

export const updateOutreachProspectInputSchema = z.object({
  projectId: z.string().min(1),
  prospectId: z.string().min(1),
  listId: z.string().min(1).optional(),
  sourceUrl: optionalHttpUrl,
  targetUrl: optionalHttpUrl,
  contactName: optionalText(120).nullable(),
  contactEmail: z
    .union([z.email().max(320), z.literal(""), z.null()])
    .transform((value) => value || null),
  status: outreachProspectStatusSchema,
  notes: optionalText(5000).nullable(),
});

export const deleteOutreachProspectInputSchema = z.object({
  projectId: z.string().min(1),
  prospectId: z.string().min(1),
});

export const generateOutreachDraftInputSchema = z.object({
  projectId: z.string().min(1),
  prospectId: z.string().min(1),
  model: outreachModelIdSchema,
  templateId: outreachTemplateIdSchema,
  senderName: optionalText(120),
  senderCompany: optionalText(160),
  valueReason: z.string().trim().min(5).max(1000),
});

export const saveOutreachDraftInputSchema = z.object({
  projectId: z.string().min(1),
  prospectId: z.string().min(1),
  messageId: z.string().min(1).optional(),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(5000),
});

export const sendOutreachMessageInputSchema =
  saveOutreachDraftInputSchema.extend({
    messageId: z.string().min(1),
    fromName: optionalText(120),
  });

export type OutreachLinkGapInput = z.infer<typeof outreachLinkGapInputSchema>;
export type SaveOutreachProspectInput = z.infer<
  typeof saveOutreachProspectInputSchema
>;
export type SaveOutreachProspectsInput = z.infer<
  typeof saveOutreachProspectsInputSchema
>;
export type SendOutreachMessageInput = z.infer<
  typeof sendOutreachMessageInputSchema
>;
export type UpdateOutreachProspectInput = z.infer<
  typeof updateOutreachProspectInputSchema
>;
