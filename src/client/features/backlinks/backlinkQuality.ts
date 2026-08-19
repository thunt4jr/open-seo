import type { SortingState } from "@tanstack/react-table";
import type { BacklinksTab } from "@/types/schemas/backlinks";

export const RECOMMENDED_MAX_SPAM_SCORE = 40;
const HIGH_SPAM_SCORE = 60;

export type BacklinkQualityPreset = "default" | "recommended" | "highest";
type BacklinkSpamRisk = "elevated" | "high";

export function getBacklinkSpamRisk(
  spamScore: number | null | undefined,
): BacklinkSpamRisk | null {
  if (spamScore == null || spamScore <= RECOMMENDED_MAX_SPAM_SCORE) return null;
  return spamScore >= HIGH_SPAM_SCORE ? "high" : "elevated";
}

export function getBacklinkQualitySort(
  tab: BacklinksTab,
  preset: Exclude<BacklinkQualityPreset, "default">,
): SortingState | null {
  if (tab === "pages") return null;
  if (preset === "highest" || tab === "domains") {
    return [{ id: "rank", desc: true }];
  }
  return [{ id: "domainRank", desc: true }];
}
