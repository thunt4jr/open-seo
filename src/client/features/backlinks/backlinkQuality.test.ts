import { describe, expect, it } from "vitest";
import { getBacklinkQualitySort, getBacklinkSpamRisk } from "./backlinkQuality";

describe("backlink quality", () => {
  it.each([
    [null, null],
    [0, null],
    [39.9, null],
    [40, null],
    [40.1, "elevated"],
    [59.9, "elevated"],
    [60, "high"],
    [100, "high"],
  ] as const)("maps spam score %s to %s risk", (score, expected) => {
    expect(getBacklinkSpamRisk(score)).toBe(expected);
  });

  it("uses domain authority for recommended backlink ordering", () => {
    expect(getBacklinkQualitySort("backlinks", "recommended")).toEqual([
      { id: "domainRank", desc: true },
    ]);
  });

  it("uses rank for strict and referring-domain ordering", () => {
    expect(getBacklinkQualitySort("backlinks", "highest")).toEqual([
      { id: "rank", desc: true },
    ]);
    expect(getBacklinkQualitySort("domains", "recommended")).toEqual([
      { id: "rank", desc: true },
    ]);
    expect(getBacklinkQualitySort("pages", "recommended")).toBeNull();
  });
});
