import { describe, expect, it, vi } from "vitest";

vi.mock("@/serverFunctions/billing", () => ({
  getBillingUsageEvents: vi.fn(),
  getBillingUsageProjects: vi.fn(),
}));

import {
  formatProjectUsageUsd,
  getBillingProjectBreakdownRows,
} from "./BillingProjectBreakdown";

describe("getBillingProjectBreakdownRows", () => {
  it("groups usage by project and keeps active projects with no usage", () => {
    const rows = getBillingProjectBreakdownRows(
      [
        {
          value: 300,
          properties: {
            project_id: "project-a",
            creditFeature: "rank_tracking",
          },
        },
        {
          value: 200,
          properties: {
            projectId: "project-a",
            creditFeature: "backlinks",
          },
        },
      ],
      [
        { id: "project-a", name: "Acme", archivedAt: null },
        { id: "project-b", name: "Beta", archivedAt: null },
      ],
    );

    expect(rows).toEqual([
      {
        id: "project-a",
        name: "Acme",
        archivedAt: null,
        usd: 0.5,
        features: [
          { label: "Rank Tracking", usd: 0.3 },
          { label: "Backlinks", usd: 0.2 },
        ],
      },
      {
        id: "project-b",
        name: "Beta",
        archivedAt: null,
        usd: 0,
        features: [],
      },
    ]);
  });

  it("shows unattributed usage and archived projects that spent credits", () => {
    const rows = getBillingProjectBreakdownRows(
      [
        { value: 125, properties: { creditFeature: "onboarding" } },
        {
          value: 75,
          properties: {
            project_id: "archived-project",
            creditFeature: "agent",
          },
        },
      ],
      [
        {
          id: "archived-project",
          name: "Old site",
          archivedAt: "2026-08-01T00:00:00Z",
        },
        {
          id: "unused-archive",
          name: "Unused",
          archivedAt: "2026-08-02T00:00:00Z",
        },
      ],
    );

    expect(rows.map(({ id, name, usd }) => ({ id, name, usd }))).toEqual([
      { id: "workspace", name: "Workspace usage", usd: 0.125 },
      { id: "archived-project", name: "Old site", usd: 0.075 },
    ]);
  });
});

describe("formatProjectUsageUsd", () => {
  it("keeps sub-cent usage visible without adding noise to normal totals", () => {
    expect(formatProjectUsageUsd(0)).toBe("$0.00");
    expect(formatProjectUsageUsd(0.003)).toBe("$0.0030");
    expect(formatProjectUsageUsd(0.445)).toBe("$0.45");
  });
});
