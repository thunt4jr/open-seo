import { describe, expect, it } from "vitest";
import {
  filterOutreachProspects,
  getOutreachNextAction,
  getOutreachWorkspaceStage,
} from "./outreachWorkspace";
import type { OutreachProspect } from "./types";

function prospect(overrides: Partial<OutreachProspect> = {}): OutreachProspect {
  return {
    id: "prospect-1",
    projectId: "project-1",
    listId: "campaign-1",
    listName: "Guest posts",
    domain: "example.com",
    sourceUrl: "https://example.com/resources",
    targetUrl: null,
    contactName: null,
    contactEmail: null,
    status: "new",
    notes: null,
    domainRank: 42,
    spamScore: 3,
    createdAt: "2026-08-14T12:00:00.000Z",
    updatedAt: "2026-08-14T12:00:00.000Z",
    competitorDomains: ["competitor.com"],
    latestDraft: null,
    messages: [],
    ...overrides,
  };
}

describe("outreach workspace", () => {
  it("turns prospect readiness into a clear next action", () => {
    expect(getOutreachWorkspaceStage(prospect())).toBe("needs_contact");
    expect(getOutreachNextAction(prospect())).toBe("Add contact");

    const ready = prospect({
      contactEmail: "editor@example.com",
      targetUrl: "https://mysite.com/guide",
    });
    expect(getOutreachWorkspaceStage(ready)).toBe("ready");
    expect(getOutreachNextAction(ready)).toBe("Write message");
  });

  it("prioritizes outcomes and drafts over contact completeness", () => {
    const draft: NonNullable<OutreachProspect["latestDraft"]> = {
      id: "message-1",
      prospectId: "prospect-1",
      subject: "A useful addition",
      body: "Hello",
      recipientEmail: null,
      status: "draft",
      provider: null,
      providerMessageId: null,
      sentAt: null,
      createdAt: "2026-08-14T12:00:00.000Z",
      updatedAt: "2026-08-14T12:00:00.000Z",
    };
    expect(getOutreachWorkspaceStage(prospect({ latestDraft: draft }))).toBe(
      "draft",
    );
    expect(
      getOutreachWorkspaceStage(prospect({ status: "link_acquired" })),
    ).toBe("won");
  });

  it("filters by campaign, workflow state, and contact text", () => {
    const rows = [
      prospect(),
      prospect({
        id: "prospect-2",
        listId: "campaign-2",
        domain: "publisher.test",
        contactName: "Morgan",
        contactEmail: "morgan@publisher.test",
        targetUrl: "https://mysite.com/guide",
      }),
    ];

    expect(
      filterOutreachProspects(rows, {
        campaignId: "campaign-2",
        filter: "ready",
        search: "Morgan",
      }).map((row) => row.id),
    ).toEqual(["prospect-2"]);
  });
});
