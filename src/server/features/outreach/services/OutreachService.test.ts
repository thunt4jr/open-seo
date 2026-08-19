import { beforeEach, describe, expect, it, vi } from "vitest";
import type { generateText } from "ai";

type GenerateTextOptions = Parameters<typeof generateText>[0];
type GenerateTextFinishEvent = Parameters<
  NonNullable<GenerateTextOptions["onFinish"]>
>[0];

const mocks = vi.hoisted(() => ({
  buildCacheKey: vi.fn(),
  getCached: vi.fn(),
  setCached: vi.fn(),
  createDataforseoClient: vi.fn(),
  normalizeBacklinksTarget: vi.fn(),
  generateText: vi.fn(),
  buildChatAgentModel: vi.fn(),
  isHostedServerAuthMode: vi.fn(),
  checkUsageCreditsDepleted: vi.fn(),
  trackUsageCreditSpend: vi.fn(),
  openRouterCostUsd: vi.fn(),
  sendWithResend: vi.fn(),
  sendWithSes: vi.fn(),
  repository: {
    listByProject: vi.fn(),
    saveProspect: vi.fn(),
    getById: vi.fn(),
    saveDraft: vi.fn(),
    reserveDraftForSend: vi.fn(),
    releaseDraftAfterSendFailure: vi.fn(),
    markDraftSent: vi.fn(),
  },
}));

vi.mock("ai", () => ({
  generateText: mocks.generateText,
  Output: { object: vi.fn(() => ({})) },
}));
vi.mock("@/server/lib/r2-cache", () => ({
  buildCacheKey: mocks.buildCacheKey,
  getCached: mocks.getCached,
  setCached: mocks.setCached,
}));
vi.mock("@/server/lib/dataforseo", () => ({
  createDataforseoClient: mocks.createDataforseoClient,
  normalizeBacklinksTarget: mocks.normalizeBacklinksTarget,
}));
vi.mock("@/server/lib/openrouter", () => ({
  buildChatAgentModel: mocks.buildChatAgentModel,
}));
vi.mock("@/server/lib/runtime-env", () => ({
  isHostedServerAuthMode: mocks.isHostedServerAuthMode,
}));
vi.mock("@/server/billing/subscription", () => ({
  checkUsageCreditsDepleted: mocks.checkUsageCreditsDepleted,
  trackUsageCreditSpend: mocks.trackUsageCreditSpend,
}));
vi.mock("@/server/lib/chatAgent", () => ({
  openRouterCostUsd: mocks.openRouterCostUsd,
}));
vi.mock("@/server/features/outreach/services/ResendOutreachService", () => ({
  sendWithResend: mocks.sendWithResend,
}));
vi.mock(
  "@/server/features/outreach/services/SesOutreachService",
  async (importOriginal) => ({
    ...(await importOriginal()),
    sendWithSes: mocks.sendWithSes,
  }),
);
vi.mock("@/server/features/outreach/repositories/OutreachRepository", () => ({
  OutreachRepository: mocks.repository,
}));

import { mapIntersectionRow, OutreachService } from "./OutreachService";
import { SesOutreachError } from "./SesOutreachService";

const billingCustomer = {
  userId: "user_1",
  userEmail: "owner@example.com",
  organizationId: "org_1",
  projectId: "project_1",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isHostedServerAuthMode.mockResolvedValue(false);
});

describe("mapIntersectionRow", () => {
  it("turns DataForSEO target buckets into one link-gap opportunity", () => {
    const row = mapIntersectionRow(
      {
        domain_intersection: {
          "1": {
            target: "www.publisher.example",
            rank: 68,
            backlinks: 3,
            first_seen: "2025-02-02 10:00:00 +00:00",
            backlinks_spam_score: 4,
          },
          "2": {
            target: "publisher.example",
            rank: 74,
            backlinks: 5,
            first_seen: "2024-01-01 10:00:00 +00:00",
            backlinks_spam_score: 8,
          },
        },
      },
      new Map([
        ["1", "first-competitor.example"],
        ["2", "second-competitor.example"],
      ]),
    );

    expect(row).toEqual({
      domain: "publisher.example",
      competitorDomains: [
        "first-competitor.example",
        "second-competitor.example",
      ],
      domainRank: 74,
      backlinks: 8,
      spamScore: 6,
      firstSeen: "2024-01-01 10:00:00 +00:00",
    });
  });

  it("drops an intersection item without a referring domain", () => {
    expect(mapIntersectionRow({}, new Map())).toBeNull();
  });
});

describe("researchLinkGap", () => {
  it("returns paid provider data when the cache write fails", async () => {
    mocks.normalizeBacklinksTarget.mockImplementation((value: string) => ({
      apiTarget: value,
    }));
    mocks.buildCacheKey.mockResolvedValue("cache-key");
    mocks.getCached.mockResolvedValue(null);
    mocks.setCached.mockRejectedValue(new Error("R2 unavailable"));
    mocks.createDataforseoClient.mockReturnValue({
      backlinks: {
        domainIntersection: vi.fn().mockResolvedValue({
          items: [],
          totalCount: 0,
        }),
      },
    });

    await expect(
      OutreachService.researchLinkGap(
        {
          projectId: "project_1",
          competitorDomains: ["competitor.example"],
          page: 1,
          pageSize: 50,
        },
        billingCustomer,
        "site.example",
      ),
    ).resolves.toMatchObject({ rows: [], totalCount: 0 });
  });
});

describe("generateDraft", () => {
  const draftInput = {
    projectId: "project_1",
    prospectId: "prospect_1",
    apiKey: "openrouter-key",
    model: "minimax/minimax-m3" as const,
    templateId: "competitor_gap" as const,
    valueReason: "It adds a useful comparison.",
  };

  beforeEach(() => {
    mocks.repository.listByProject.mockResolvedValue([
      {
        id: "prospect_1",
        contactName: "Editor",
        domain: "publisher.example",
        sourceUrl: "https://publisher.example/guide",
        targetUrl: "https://site.example/resource",
        competitorDomains: ["competitor.example"],
      },
    ]);
    mocks.generateText.mockResolvedValue({
      providerMetadata: { openrouter: { usage: { cost: 0.004 } } },
      output: { subject: "A useful resource", body: "A short message." },
    });
    mocks.openRouterCostUsd.mockReturnValue(0.004);
    mocks.repository.saveDraft.mockResolvedValue({ id: "draft_1" });
  });

  it("gates and meters hosted OpenRouter spend", async () => {
    mocks.isHostedServerAuthMode.mockResolvedValue(true);
    mocks.checkUsageCreditsDepleted.mockResolvedValue({
      depleted: false,
      monthlyRemaining: 120,
    });

    await OutreachService.generateDraft(draftInput, billingCustomer);

    expect(mocks.trackUsageCreditSpend).toHaveBeenCalledWith({
      customer: billingCustomer,
      customerId: "org_1",
      creditFeature: "outreach",
      costUsd: 0.004,
      monthlyRemaining: 120,
      properties: { provider: "openrouter" },
    });
  });

  it("leaves self-hosted provider usage ungated", async () => {
    await OutreachService.generateDraft(draftInput, billingCustomer);

    expect(mocks.checkUsageCreditsDepleted).not.toHaveBeenCalled();
    expect(mocks.trackUsageCreditSpend).not.toHaveBeenCalled();
  });

  it("meters hosted spend when structured output parsing rejects", async () => {
    mocks.isHostedServerAuthMode.mockResolvedValue(true);
    mocks.checkUsageCreditsDepleted.mockResolvedValue({
      depleted: false,
      monthlyRemaining: 120,
    });
    mocks.generateText.mockImplementation(
      async (options: GenerateTextOptions) => {
        // The test only exercises the callback's `steps` input.
        // oxlint-disable-next-line typescript-eslint/no-unsafe-type-assertion
        options.onFinish?.({
          steps: [
            { providerMetadata: { openrouter: { usage: { cost: 0.006 } } } },
          ],
        } as unknown as GenerateTextFinishEvent);
        throw new Error("invalid structured output");
      },
    );
    mocks.openRouterCostUsd.mockReturnValue(0.006);

    await expect(
      OutreachService.generateDraft(draftInput, billingCustomer),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    expect(mocks.trackUsageCreditSpend).toHaveBeenCalledOnce();
    expect(mocks.trackUsageCreditSpend).toHaveBeenCalledWith(
      expect.objectContaining({ costUsd: 0.006 }),
    );
  });
});

describe("sendMessage", () => {
  const baseInput = {
    projectId: "project_1",
    prospectId: "prospect_1",
    messageId: "draft_1",
    subject: "Subject",
    body: "Body",
    fromName: undefined,
  };

  beforeEach(() => {
    mocks.repository.getById.mockResolvedValue({
      id: "prospect_1",
      contactEmail: "editor@publisher.example",
    });
    mocks.repository.reserveDraftForSend.mockResolvedValue({
      id: "draft_1",
      subject: "Reserved subject",
      body: "Reserved body",
    });
    mocks.repository.markDraftSent.mockResolvedValue({
      id: "draft_1",
      status: "sent",
    });
  });

  it("rejects hosted sends before loading self-hosted credentials", async () => {
    mocks.isHostedServerAuthMode.mockResolvedValue(true);
    const loadEmailConfig = vi.fn();

    await expect(
      OutreachService.sendMessage(baseInput, loadEmailConfig),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    expect(loadEmailConfig).not.toHaveBeenCalled();
  });

  it("sends through Resend with the stable draft id", async () => {
    mocks.sendWithResend.mockResolvedValue({ id: "resend_1" });

    await OutreachService.sendMessage(baseInput, async () => ({
      provider: "resend",
      apiKey: "resend-key",
      fromEmail: "sender@example.com",
    }));

    expect(mocks.sendWithResend).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmail: "editor@publisher.example",
        idempotencyKey: "draft_1",
        subject: "Reserved subject",
        body: "Reserved body",
      }),
    );
    expect(mocks.repository.markDraftSent).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "resend" }),
    );
  });

  it("keeps an SES reservation when delivery outcome is uncertain", async () => {
    mocks.sendWithSes.mockRejectedValue(new Error("network timeout"));

    await expect(
      OutreachService.sendMessage(baseInput, async () => ({
        provider: "ses",
        region: "us-east-1",
        accessKeyId: "access-key",
        secretAccessKey: "secret-key",
        fromEmail: "sender@example.com",
      })),
    ).rejects.toThrow("network timeout");

    expect(
      mocks.repository.releaseDraftAfterSendFailure,
    ).not.toHaveBeenCalled();
  });

  it("releases a Resend reservation so an idempotent retry can finish", async () => {
    mocks.sendWithResend.mockResolvedValue({ id: "resend_1" });
    mocks.repository.markDraftSent.mockRejectedValue(
      new Error("database down"),
    );

    await expect(
      OutreachService.sendMessage(baseInput, async () => ({
        provider: "resend",
        apiKey: "resend-key",
        fromEmail: "sender@example.com",
      })),
    ).rejects.toThrow("database down");

    expect(mocks.repository.releaseDraftAfterSendFailure).toHaveBeenCalledWith({
      projectId: "project_1",
      prospectId: "prospect_1",
      messageId: "draft_1",
    });
  });

  it("releases SES reservations after a confirmed provider rejection", async () => {
    mocks.sendWithSes.mockRejectedValue(new SesOutreachError(true));

    await expect(
      OutreachService.sendMessage(baseInput, async () => ({
        provider: "ses",
        region: "us-east-1",
        accessKeyId: "access-key",
        secretAccessKey: "secret-key",
        fromEmail: "sender@example.com",
      })),
    ).rejects.toBeInstanceOf(SesOutreachError);

    expect(mocks.repository.releaseDraftAfterSendFailure).toHaveBeenCalledWith({
      projectId: "project_1",
      prospectId: "prospect_1",
      messageId: "draft_1",
    });
  });
});
