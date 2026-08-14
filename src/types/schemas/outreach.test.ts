import { describe, expect, it } from "vitest";
import {
  createOutreachProspectListInputSchema,
  generateOutreachDraftInputSchema,
  renameOutreachProspectListInputSchema,
  saveOutreachProspectsInputSchema,
} from "./outreach";

describe("outreach prospect list schemas", () => {
  it("trims list names", () => {
    expect(
      createOutreachProspectListInputSchema.parse({
        projectId: "project-1",
        name: "  Publishers  ",
      }).name,
    ).toBe("Publishers");
  });

  it("rejects blank renamed lists", () => {
    expect(
      renameOutreachProspectListInputSchema.safeParse({
        projectId: "project-1",
        listId: "list-1",
        name: "   ",
      }).success,
    ).toBe(false);
  });

  it("accepts a bulk prospect selection", () => {
    const parsed = saveOutreachProspectsInputSchema.parse({
      projectId: "project-1",
      listId: "list-1",
      prospects: [
        {
          domain: "publisher.example",
          competitorDomains: ["competitor.example"],
          sourceUrl: "https://publisher.example",
          domainRank: 42,
          spamScore: 3,
        },
      ],
    });

    expect(parsed.prospects).toHaveLength(1);
  });

  it("accepts only supported outreach models and strips browser-supplied keys", () => {
    const parsed = generateOutreachDraftInputSchema.parse({
      projectId: "project-1",
      prospectId: "prospect-1",
      apiKey: "must-not-cross-the-browser-boundary",
      model: "openai/gpt-5.4-mini",
      templateId: "competitor_gap",
      valueReason: "It adds current filing guidance.",
    });

    expect(parsed).not.toHaveProperty("apiKey");
    expect(
      generateOutreachDraftInputSchema.safeParse({
        ...parsed,
        model: "unlisted/model",
      }).success,
    ).toBe(false);
  });
});
