import { TriangleAlert } from "lucide-react";
import { getBacklinkSpamRisk } from "./backlinkQuality";
import { formatDecimal } from "./backlinksPageUtils";

export function BacklinkSpamScore({
  value,
}: {
  value: number | null | undefined;
}) {
  if (value == null) return <span className="text-base-content/40">—</span>;
  const risk = getBacklinkSpamRisk(value);
  if (!risk)
    return <span className="tabular-nums">{formatDecimal(value)}</span>;

  const label = risk === "high" ? "High spam" : "Elevated spam";
  return (
    <span
      className={`badge badge-sm gap-1 whitespace-nowrap ${risk === "high" ? "badge-error" : "badge-warning"}`}
      title={`${label} risk (${formatDecimal(value)})`}
    >
      <TriangleAlert className="size-3" />
      {formatDecimal(value)}
      <span className="sr-only">{label}</span>
    </span>
  );
}
