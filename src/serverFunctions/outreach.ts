import { createServerFn } from "@tanstack/react-start";
import { OutreachRepository } from "@/server/features/outreach/repositories/OutreachRepository";
import { OutreachProspectListRepository } from "@/server/features/outreach/repositories/OutreachProspectListRepository";
import { OutreachService } from "@/server/features/outreach/services/OutreachService";
import { sendWithResend } from "@/server/features/outreach/services/ResendOutreachService";
import { AppError } from "@/server/lib/errors";
import { getOptionalEnvValue } from "@/server/lib/runtime-env";
import { requireProjectContext } from "@/serverFunctions/middleware";
import {
  createOutreachProspectListInputSchema,
  deleteOutreachProspectInputSchema,
  generateOutreachDraftInputSchema,
  outreachLinkGapInputSchema,
  outreachProjectInputSchema,
  renameOutreachProspectListInputSchema,
  saveOutreachDraftInputSchema,
  saveOutreachProspectsInputSchema,
  sendOutreachMessageInputSchema,
  updateOutreachProspectInputSchema,
} from "@/types/schemas/outreach";

export const getOutreachLinkGap = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(outreachLinkGapInputSchema)
  .handler(({ data, context }) =>
    OutreachService.researchLinkGap(data, context, context.project.domain),
  );

export const getOutreachProspects = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(outreachProjectInputSchema)
  .handler(({ context }) =>
    OutreachRepository.listByProject(context.projectId),
  );

export const getOutreachProspectLists = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(outreachProjectInputSchema)
  .handler(({ context }) =>
    OutreachProspectListRepository.listProspectLists(context.projectId),
  );

export const createOutreachProspectList = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(createOutreachProspectListInputSchema)
  .handler(({ data }) =>
    OutreachProspectListRepository.createProspectList(
      data.projectId,
      data.name,
    ),
  );

export const renameOutreachProspectList = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(renameOutreachProspectListInputSchema)
  .handler(({ data }) =>
    OutreachProspectListRepository.renameProspectList(
      data.projectId,
      data.listId,
      data.name,
    ),
  );

export const saveOutreachProspects = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(saveOutreachProspectsInputSchema)
  .handler(async ({ data }) => {
    const saved = [];
    for (const prospect of data.prospects) {
      saved.push(
        await OutreachRepository.saveProspect({
          ...prospect,
          projectId: data.projectId,
          listId: data.listId,
        }),
      );
    }
    return saved;
  });

export const updateOutreachProspect = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(updateOutreachProspectInputSchema)
  .handler(({ data }) => OutreachRepository.updateProspect(data));

export const deleteOutreachProspect = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(deleteOutreachProspectInputSchema)
  .handler(({ data }) =>
    OutreachRepository.deleteProspect(data.projectId, data.prospectId),
  );

export const generateOutreachDraft = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(generateOutreachDraftInputSchema)
  .handler(async ({ data }) =>
    OutreachService.generateDraft({
      ...data,
      apiKey: await getOutreachProviderKey("OPENROUTER_API_KEY"),
    }),
  );

export const saveOutreachDraft = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(saveOutreachDraftInputSchema)
  .handler(({ data }) => OutreachRepository.saveDraft(data));

export const sendOutreachMessage = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(sendOutreachMessageInputSchema)
  .handler(async ({ data }) => {
    const draft = await OutreachRepository.saveDraft(data);
    const sent = await sendWithResend({
      apiKey: await getOutreachProviderKey("RESEND_API_KEY"),
      fromEmail: data.fromEmail,
      fromName: data.fromName,
      toEmail: data.toEmail,
      subject: draft.subject,
      body: draft.body,
      idempotencyKey: draft.id,
    });
    return OutreachRepository.markDraftSent({
      projectId: data.projectId,
      prospectId: data.prospectId,
      messageId: draft.id,
      recipientEmail: data.toEmail,
      providerMessageId: sent.id,
    });
  });

async function getOutreachProviderKey(
  name: "OPENROUTER_API_KEY" | "RESEND_API_KEY",
) {
  const key = await getOptionalEnvValue(name);
  if (key) return key;
  throw new AppError(
    "AUTH_CONFIG_MISSING",
    `${name} is not configured. Add it to the server environment and restart OpenSEO.`,
  );
}
