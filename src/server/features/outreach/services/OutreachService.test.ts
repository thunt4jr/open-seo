import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/lib/r2-cache", () => ({
  buildCacheKey: vi.fn(),
  getCached: vi.fn(),
  setCached: vi.fn(),
}));
vi.mock("@/server/lib/dataforseo", () => ({
  createDataforseoClient: vi.fn(),
  normalizeBacklinksTarget: vi.fn(),
}));
vi.mock("@/server/lib/openrouter", () => ({
  buildChatAgentModel: vi.fn(),
}));
vi.mock("@/server/features/outreach/repositories/OutreachRepository", () => ({
  OutreachRepository: {},
}));

import { mapIntersectionRow } from "./OutreachService";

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
