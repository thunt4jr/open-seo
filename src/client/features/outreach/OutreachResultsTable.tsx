import type { getOutreachLinkGap } from "@/serverFunctions/outreach";

type OutreachResultRow = Awaited<
  ReturnType<typeof getOutreachLinkGap>
>["rows"][number];

function formatMetric(value: number | null) {
  return value == null ? "Not available" : value.toLocaleString();
}

export function OutreachResultsTable({
  rows,
  savedDomains,
  selectedDomains,
  allVisibleSelected,
  onToggleVisible,
  onToggleDomain,
}: {
  rows: OutreachResultRow[];
  savedDomains: Set<string>;
  selectedDomains: Set<string>;
  allVisibleSelected: boolean;
  onToggleVisible: () => void;
  onToggleDomain: (domain: string) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr>
            <th className="w-10">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                aria-label="Select all visible prospects"
                checked={allVisibleSelected}
                onChange={onToggleVisible}
              />
            </th>
            <th>Referring domain</th>
            <th>Links to</th>
            <th className="text-right">Rank</th>
            <th className="text-right">Links</th>
            <th className="text-right">Spam</th>
            <th className="w-20" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const saved = savedDomains.has(row.domain);
            return (
              <tr key={row.domain}>
                <td>
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    aria-label={`Select ${row.domain}`}
                    disabled={saved}
                    checked={saved || selectedDomains.has(row.domain)}
                    onChange={() => onToggleDomain(row.domain)}
                  />
                </td>
                <td className="font-medium">{row.domain}</td>
                <td className="max-w-72 truncate text-base-content/60">
                  {row.competitorDomains.join(", ")}
                </td>
                <td className="text-right">{formatMetric(row.domainRank)}</td>
                <td className="text-right">{formatMetric(row.backlinks)}</td>
                <td className="text-right">{formatMetric(row.spamScore)}</td>
                <td className="text-right text-xs text-base-content/50">
                  {saved ? "Saved" : ""}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
