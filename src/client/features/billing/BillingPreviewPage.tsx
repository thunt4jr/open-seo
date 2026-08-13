import {
  BillingProjectBreakdownView,
  getBillingProjectBreakdownRows,
  type BillingUsageProject,
} from "./BillingProjectBreakdown";
import type { BillingUsageEvent } from "@/serverFunctions/billing";

const mockProjects: BillingUsageProject[] = [
  { id: "northstar-coffee", name: "Northstar Coffee Co.", archivedAt: null },
  { id: "juniper-dental", name: "Juniper Ridge Dental", archivedAt: null },
  {
    id: "copperline-creative",
    name: "Copperline Creative",
    archivedAt: "2026-08-12T16:00:00.000Z",
  },
  { id: "bluebird-home", name: "Bluebird Home Services", archivedAt: null },
];

const mockUsageEvents: BillingUsageEvent[] = [
  {
    value: 184,
    properties: {
      project_id: "northstar-coffee",
      creditFeature: "keyword_research",
    },
  },
  {
    value: 141,
    properties: {
      project_id: "northstar-coffee",
      creditFeature: "rank_tracking",
    },
  },
  {
    value: 120,
    properties: { project_id: "northstar-coffee", creditFeature: "backlinks" },
  },
  {
    value: 219,
    properties: {
      project_id: "juniper-dental",
      creditFeature: "domain_overview",
    },
  },
  {
    value: 170,
    properties: { project_id: "juniper-dental", creditFeature: "agent" },
  },
  {
    value: 3,
    properties: {
      project_id: "copperline-creative",
      creditFeature: "local_seo",
    },
  },
  { value: 24, properties: { creditFeature: "onboarding" } },
];

const featureUsage = [
  { label: "Domain Overview", value: 0.219, width: "54%" },
  { label: "Keyword Research", value: 0.184, width: "45%" },
  { label: "AI Agent", value: 0.17, width: "42%" },
  { label: "Rank Tracking", value: 0.141, width: "35%" },
  { label: "Backlinks", value: 0.12, width: "30%" },
];

export function BillingPreviewPage() {
  const projectRows = getBillingProjectBreakdownRows(
    mockUsageEvents,
    mockProjects,
  );

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 p-4 py-10 md:p-6 md:py-12">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Billing</h1>
        <span className="badge badge-soft badge-sm">Local preview</span>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="flex flex-col justify-between gap-4 rounded-lg border border-base-300 bg-base-100 p-4">
          <div>
            <div className="text-2xl font-semibold tabular-nums">
              $19.16{" "}
              <span className="text-sm font-normal text-base-content/50">
                remaining
              </span>
            </div>
            <div className="mt-1 flex gap-3 text-xs text-base-content/50">
              <span>Monthly $9.16</span>
              <span>&middot;</span>
              <span>Top-ups $10.00</span>
            </div>
          </div>
          <div className="text-sm">
            <span className="font-medium">Plan</span>{" "}
            <span className="text-base-content/50">Base Plan</span>
          </div>
          <button type="button" className="btn btn-soft btn-sm w-full">
            Manage subscription
          </button>
        </div>

        <div className="space-y-3 rounded-lg border border-base-300 bg-base-100 p-4">
          <div>
            <span className="font-semibold">Current usage</span>
            <p className="mt-1 text-sm text-base-content/60">
              Mock usage for the last 30 days.
            </p>
          </div>
          <div className="text-3xl font-semibold tabular-nums">$0.86</div>
          <div className="h-2 overflow-hidden rounded-full bg-base-200">
            <div className="h-full w-[8.6%] rounded-full bg-primary" />
          </div>
          <p className="text-xs text-base-content/45">
            $0.86 of $10.00 monthly credits used
          </p>
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-base-300 bg-base-100 p-4">
        <div className="flex items-baseline justify-between gap-4">
          <span className="font-semibold">Usage by feature</span>
          <span className="text-xs text-base-content/50">Last 30 days</span>
        </div>
        <ul className="space-y-2.5">
          {featureUsage.map((feature) => (
            <li key={feature.label} className="space-y-1">
              <div className="flex items-baseline justify-between gap-4 text-sm">
                <span>{feature.label}</span>
                <span className="tabular-nums text-base-content/70">
                  ${feature.value.toFixed(2)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-base-200">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: feature.width }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <BillingProjectBreakdownView rows={projectRows} />

      <p className="text-xs text-base-content/40">
        Preview data is local and is never sent to Stripe or Autumn.
      </p>
    </div>
  );
}
