import { describe, expect, it } from "vitest";
import { normalizeOutreachDomain } from "./outreach";

describe("normalizeOutreachDomain", () => {
  it("normalizes pasted domains and URLs for comparison", () => {
    expect(normalizeOutreachDomain(" HTTPS://WWW.Example.com/path ")).toBe(
      "example.com",
    );
  });

  it("returns an empty value for empty input", () => {
    expect(normalizeOutreachDomain("  ")).toBe("");
  });
});
