import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { OutreachRepository } from "@/server/features/outreach/repositories/OutreachRepository";
import { OutreachProspectListRepository } from "@/server/features/outreach/repositories/OutreachProspectListRepository";
import { OutreachService } from "@/server/features/outreach/services/OutreachService";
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
  .handler(({ data, context }) =>
    OutreachProspectListRepository.createProspectList(
      context.projectId,
      data.name,
    ),
  );

export const renameOutreachProspectList = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(renameOutreachProspectListInputSchema)
  .handler(({ data, context }) =>
    OutreachProspectListRepository.renameProspectList(
      context.projectId,
      data.listId,
      data.name,
    ),
  );

export const saveOutreachProspects = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(saveOutreachProspectsInputSchema)
  .handler(({ data, context }) =>
    OutreachService.saveProspects({ ...data, projectId: context.projectId }),
  );

export const updateOutreachProspect = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(updateOutreachProspectInputSchema)
  .handler(({ data, context }) =>
    OutreachRepository.updateProspect({
      ...data,
      projectId: context.projectId,
    }),
  );

export const deleteOutreachProspect = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(deleteOutreachProspectInputSchema)
  .handler(({ data, context }) =>
    OutreachRepository.deleteProspect(context.projectId, data.prospectId),
  );

export const generateOutreachDraft = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(generateOutreachDraftInputSchema)
  .handler(async ({ data, context }) =>
    OutreachService.generateDraft(
      {
        ...data,
        projectId: context.projectId,
        apiKey: await getOutreachProviderKey("OPENROUTER_API_KEY"),
      },
      context,
    ),
  );

export const saveOutreachDraft = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(saveOutreachDraftInputSchema)
  .handler(({ data, context }) =>
    OutreachRepository.saveDraft({ ...data, projectId: context.projectId }),
  );

export const sendOutreachMessage = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(sendOutreachMessageInputSchema)
  .handler(async ({ data, context }) => {
    return OutreachService.sendMessage(
      {
        ...data,
        projectId: context.projectId,
      },
      getOutreachEmailConfig,
    );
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

async function getOutreachEmailConfig() {
  const provider =
    (await getOptionalEnvValue("OUTREACH_EMAIL_PROVIDER")) ?? "resend";
  if (provider !== "resend" && provider !== "ses") {
    throw new AppError(
      "AUTH_CONFIG_MISSING",
      "OUTREACH_EMAIL_PROVIDER must be resend or ses.",
    );
  }

  const fromEmail = await getOptionalEnvValue("OUTREACH_FROM_EMAIL");
  const parsedFromEmail = z.email().safeParse(fromEmail);
  if (!parsedFromEmail.success) {
    throw new AppError(
      "AUTH_CONFIG_MISSING",
      "OUTREACH_FROM_EMAIL must be configured with a verified sender address.",
    );
  }

  if (provider === "resend") {
    return {
      provider,
      apiKey: await getOutreachProviderKey("RESEND_API_KEY"),
      fromEmail: parsedFromEmail.data,
    } as const;
  }

  const [region, accessKeyId, secretAccessKey, sessionToken] =
    await Promise.all([
      getRequiredOutreachEnv("AWS_SES_REGION"),
      getRequiredOutreachEnv("AWS_SES_ACCESS_KEY_ID"),
      getRequiredOutreachEnv("AWS_SES_SECRET_ACCESS_KEY"),
      getOptionalEnvValue("AWS_SES_SESSION_TOKEN"),
    ]);
  return {
    provider,
    region,
    accessKeyId,
    secretAccessKey,
    sessionToken: sessionToken || undefined,
    fromEmail: parsedFromEmail.data,
  } as const;
}

async function getRequiredOutreachEnv(
  name:
    | "AWS_SES_REGION"
    | "AWS_SES_ACCESS_KEY_ID"
    | "AWS_SES_SECRET_ACCESS_KEY",
) {
  const value = await getOptionalEnvValue(name);
  if (value) return value;
  throw new AppError(
    "AUTH_CONFIG_MISSING",
    `${name} is required when OUTREACH_EMAIL_PROVIDER=ses.`,
  );
}
