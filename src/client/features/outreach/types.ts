import type {
  getOutreachProspectLists,
  getOutreachProspects,
} from "@/serverFunctions/outreach";

export type OutreachProspect = Awaited<
  ReturnType<typeof getOutreachProspects>
>[number];

export type OutreachProspectList = Awaited<
  ReturnType<typeof getOutreachProspectLists>
>[number];
