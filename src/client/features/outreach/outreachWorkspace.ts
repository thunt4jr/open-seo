import type { OutreachProspect } from "./types";

export const OUTREACH_WORKSPACE_FILTERS = [
  "all",
  "needs_contact",
  "ready",
  "draft",
  "sent",
  "replied",
  "won",
  "closed",
] as const;

export type OutreachWorkspaceFilter =
  (typeof OUTREACH_WORKSPACE_FILTERS)[number];

export type OutreachWorkspaceStage = Exclude<OutreachWorkspaceFilter, "all">;

export const OUTREACH_WORKSPACE_FILTER_LABELS: Record<
  OutreachWorkspaceFilter,
  string
> = {
  all: "All prospects",
  needs_contact: "Needs contact",
  ready: "Ready to write",
  draft: "Draft ready",
  sent: "Sent",
  replied: "Replied",
  won: "Link acquired",
  closed: "Closed",
};

export function getOutreachWorkspaceStage(
  prospect: OutreachProspect,
): OutreachWorkspaceStage {
  if (prospect.status === "link_acquired") return "won";
  if (prospect.status === "declined" || prospect.status === "ignored") {
    return "closed";
  }
  if (prospect.status === "replied") return "replied";
  if (prospect.latestDraft) return "draft";
  if (
    prospect.status === "contacted" ||
    prospect.messages.some((message) => message.status === "sent")
  ) {
    return "sent";
  }
  if (prospect.contactEmail && prospect.targetUrl) return "ready";
  return "needs_contact";
}

export function getOutreachNextAction(prospect: OutreachProspect): string {
  const stage = getOutreachWorkspaceStage(prospect);
  if (stage === "needs_contact") {
    return prospect.contactEmail ? "Choose target page" : "Add contact";
  }
  if (stage === "ready") return "Write message";
  if (stage === "draft") return "Review and send";
  if (stage === "sent") return "Check for reply";
  if (stage === "replied") return "Respond";
  if (stage === "won") return "Verify link";
  return "Review outcome";
}

export function filterOutreachProspects(
  prospects: OutreachProspect[],
  input: {
    campaignId: string | null;
    filter: OutreachWorkspaceFilter;
    search: string;
  },
) {
  const query = input.search.trim().toLowerCase();
  return prospects.filter((prospect) => {
    if (input.campaignId && prospect.listId !== input.campaignId) return false;
    if (
      input.filter !== "all" &&
      getOutreachWorkspaceStage(prospect) !== input.filter
    ) {
      return false;
    }
    if (!query) return true;
    return [
      prospect.domain,
      prospect.contactName,
      prospect.contactEmail,
      prospect.sourceUrl,
      prospect.targetUrl,
      prospect.listName,
      ...prospect.competitorDomains,
    ].some((value) => value?.toLowerCase().includes(query));
  });
}
