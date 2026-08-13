import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import {
  AUTUMN_SEO_DATA_BALANCE_FEATURE_ID,
  AUTUMN_SEO_DATA_TOPUP_BALANCE_FEATURE_ID,
  autumnSeoDataCreditsToUsd,
} from "@/shared/billing";
import {
  getBillingUsageEvents,
  getBillingUsageProjects,
  type BillingUsageEvent,
} from "@/serverFunctions/billing";
import { getBillingFeatureLabel } from "./BillingFeatureBreakdown";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const BILLING_USAGE_FEATURE_IDS = [
  AUTUMN_SEO_DATA_BALANCE_FEATURE_ID,
  AUTUMN_SEO_DATA_TOPUP_BALANCE_FEATURE_ID,
] as const;

export type BillingUsageProject = {
  id: string;
  name: string;
  archivedAt: string | null;
};

type BillingProjectBreakdownRow = BillingUsageProject & {
  usd: number;
  features: Array<{ label: string; usd: number }>;
};

function getProjectId(event: BillingUsageEvent) {
  const projectId = event.properties.project_id ?? event.properties.projectId;
  return typeof projectId === "string" && projectId.length > 0
    ? projectId
    : null;
}

export function getBillingProjectBreakdownRows(
  events: BillingUsageEvent[],
  projects: BillingUsageProject[],
): BillingProjectBreakdownRow[] {
  const projectById = new Map(projects.map((project) => [project.id, project]));
  const creditsByProject = new Map<
    string,
    { total: number; features: Map<string, number> }
  >();

  for (const project of projects) {
    if (!project.archivedAt) {
      creditsByProject.set(project.id, { total: 0, features: new Map() });
    }
  }

  for (const event of events) {
    const projectId = getProjectId(event) ?? "workspace";
    const usage = creditsByProject.get(projectId) ?? {
      total: 0,
      features: new Map<string, number>(),
    };
    const featureLabel = getBillingFeatureLabel(event);

    usage.total += event.value;
    usage.features.set(
      featureLabel,
      (usage.features.get(featureLabel) ?? 0) + event.value,
    );
    creditsByProject.set(projectId, usage);
  }

  return [...creditsByProject.entries()]
    .map(([projectId, usage]) => {
      const project = projectById.get(projectId);
      const isWorkspaceUsage = projectId === "workspace";
      return {
        id: projectId,
        name:
          project?.name ??
          (isWorkspaceUsage ? "Workspace usage" : "Archived project"),
        archivedAt: project?.archivedAt ?? null,
        usd: autumnSeoDataCreditsToUsd(usage.total),
        features: [...usage.features.entries()]
          .map(([label, credits]) => ({
            label,
            usd: autumnSeoDataCreditsToUsd(credits),
          }))
          .filter((feature) => feature.usd > 0)
          .toSorted((a, b) => b.usd - a.usd || a.label.localeCompare(b.label)),
      };
    })
    .filter((row) => !row.archivedAt || row.usd > 0)
    .toSorted((a, b) => b.usd - a.usd || a.name.localeCompare(b.name));
}

export function formatProjectUsageUsd(usd: number) {
  const fractionDigits = usd > 0 && usd < 0.01 ? 4 : 2;
  return `$${usd.toFixed(fractionDigits)}`;
}

export function BillingProjectBreakdown() {
  const eventsQuery = useQuery({
    queryKey: ["billing", "usage-events", BILLING_USAGE_FEATURE_IDS, "30d"],
    queryFn: () => {
      const end = Date.now();
      return getBillingUsageEvents({
        data: { start: end - THIRTY_DAYS_MS, end },
      });
    },
    staleTime: 60_000,
  });
  const projectsQuery = useQuery({
    queryKey: ["billing", "usage-projects"],
    queryFn: () => getBillingUsageProjects(),
    staleTime: 60_000,
  });

  const rows = getBillingProjectBreakdownRows(
    eventsQuery.data ?? [],
    projectsQuery.data ?? [],
  );
  const isLoading = eventsQuery.isLoading || projectsQuery.isLoading;
  const isError = eventsQuery.isError || projectsQuery.isError;

  return (
    <BillingProjectBreakdownView
      rows={rows}
      isLoading={isLoading}
      isError={isError}
    />
  );
}

export function BillingProjectBreakdownView({
  rows,
  isLoading = false,
  isError = false,
}: {
  rows: BillingProjectBreakdownRow[];
  isLoading?: boolean;
  isError?: boolean;
}) {
  return (
    <section className="space-y-3" aria-labelledby="usage-by-project-heading">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="usage-by-project-heading" className="font-semibold">
          Usage by project
        </h2>
        <span className="text-xs text-base-content/50">Last 30 days</span>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <div key={index} className="skeleton h-16 w-full" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-base-300 bg-base-100 p-4 text-sm text-base-content/60">
          We couldn&rsquo;t load usage by project right now.
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-base-300 bg-base-100 p-4 text-sm text-base-content/40">
          No projects or usage recorded yet
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
          {rows.map((row) => (
            <details
              key={row.id}
              className="group border-b border-base-300 last:border-b-0"
            >
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 hover:bg-base-200/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{row.name}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-base-content/45">
                    {row.archivedAt ? <span>Archived</span> : null}
                    {row.id === "workspace" ? (
                      <span>Usage not linked to a project</span>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <div className="text-[0.6875rem] text-base-content/45">
                      Current usage
                    </div>
                    <div className="text-sm font-semibold tabular-nums">
                      {formatProjectUsageUsd(row.usd)}
                    </div>
                  </div>
                  <ChevronDown className="size-4 text-base-content/40 transition-transform group-open:rotate-180" />
                </div>
              </summary>

              <div className="border-t border-base-300 bg-base-200/30 px-4 py-3">
                {row.features.length === 0 ? (
                  <p className="text-xs text-base-content/45">
                    No usage recorded in this period.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {row.features.map((feature) => (
                      <li
                        key={feature.label}
                        className="flex items-baseline justify-between gap-4 text-xs"
                      >
                        <span className="text-base-content/60">
                          {feature.label}
                        </span>
                        <span className="tabular-nums text-base-content/70">
                          {formatProjectUsageUsd(feature.usd)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
