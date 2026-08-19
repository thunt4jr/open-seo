export const OUTREACH_PROSPECT_STATUSES = [
  "new",
  "researching",
  "ready",
  "contacted",
  "replied",
  "link_acquired",
  "declined",
  "ignored",
] as const;

export const OUTREACH_STATUS_LABELS: Record<
  (typeof OUTREACH_PROSPECT_STATUSES)[number],
  string
> = {
  new: "New",
  researching: "Researching",
  ready: "Ready",
  contacted: "Contacted",
  replied: "Replied",
  link_acquired: "Link acquired",
  declined: "Declined",
  ignored: "Ignored",
};

export const OUTREACH_TEMPLATES = [
  {
    id: "competitor_gap",
    label: "Competitor link gap",
    instruction:
      "Mention the relevant competitor citation and suggest the sender's page as an additional useful resource.",
  },
  {
    id: "broken_link",
    label: "Broken-link replacement",
    instruction:
      "Point out the broken resource without sounding accusatory, then suggest the sender's page as a replacement.",
  },
  {
    id: "resource_page",
    label: "Resource-page suggestion",
    instruction:
      "Explain why the sender's page belongs on the recipient's resource page.",
  },
] as const;

export const OUTREACH_MODELS = [
  { id: "minimax/minimax-m3", label: "MiniMax M3" },
  { id: "openai/gpt-5.4-mini", label: "OpenAI GPT-5.4 Mini" },
  { id: "google/gemini-2.5-flash", label: "Google Gemini 2.5 Flash" },
  {
    id: "anthropic/claude-sonnet-4.6",
    label: "Anthropic Claude Sonnet 4.6",
  },
] as const;

export type OutreachProspectStatus =
  (typeof OUTREACH_PROSPECT_STATUSES)[number];
export type OutreachTemplateId = (typeof OUTREACH_TEMPLATES)[number]["id"];
export type OutreachModelId = (typeof OUTREACH_MODELS)[number]["id"];

export function normalizeOutreachDomain(value: string): string {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return "";

  try {
    const url = new URL(
      /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    return url.hostname.replace(/^www\./, "").replace(/\.$/, "");
  } catch {
    return trimmed
      .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
      .split("/")[0]
      .replace(/^www\./, "")
      .replace(/\.$/, "");
  }
}
