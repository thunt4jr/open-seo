import {
  ContactRound,
  FilePenLine,
  MailCheck,
  MessageSquareReply,
  Search,
  Trophy,
} from "lucide-react";
import type { OutreachProspect } from "./types";
import {
  getOutreachNextAction,
  getOutreachWorkspaceStage,
  OUTREACH_WORKSPACE_FILTER_LABELS,
  OUTREACH_WORKSPACE_FILTERS,
  type OutreachWorkspaceFilter,
  type OutreachWorkspaceStage,
} from "./outreachWorkspace";
import { BacklinkSpamScore } from "@/client/features/backlinks/BacklinkSpamScore";

const STAGE_BADGE: Record<OutreachWorkspaceStage, string> = {
  needs_contact: "badge-warning",
  ready: "badge-info",
  draft: "badge-primary",
  sent: "badge-neutral",
  replied: "badge-secondary",
  won: "badge-success",
  closed: "badge-ghost",
};

export function OutreachPipelineSummary({
  prospects,
}: {
  prospects: OutreachProspect[];
}) {
  const stages = prospects.map(getOutreachWorkspaceStage);
  const cards = [
    {
      label: "Needs contact",
      count: stages.filter((stage) => stage === "needs_contact").length,
      icon: ContactRound,
    },
    {
      label: "Draft ready",
      count: stages.filter((stage) => stage === "draft").length,
      icon: FilePenLine,
    },
    {
      label: "Sent",
      count: stages.filter((stage) => stage === "sent").length,
      icon: MailCheck,
    },
    {
      label: "Replies",
      count: stages.filter((stage) => stage === "replied").length,
      icon: MessageSquareReply,
    },
    {
      label: "Links acquired",
      count: stages.filter((stage) => stage === "won").length,
      icon: Trophy,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {cards.map(({ label, count, icon: Icon }) => (
        <div
          key={label}
          className="rounded-xl border border-base-300 bg-base-100 p-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-base-content/55">
              {label}
            </span>
            <Icon className="size-4 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{count}</p>
        </div>
      ))}
    </div>
  );
}

export function OutreachWorkspaceFilters({
  search,
  setSearch,
  filter,
  setFilter,
}: {
  search: string;
  setSearch: (value: string) => void;
  filter: OutreachWorkspaceFilter;
  setFilter: (value: OutreachWorkspaceFilter) => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <label className="input input-bordered input-sm flex min-w-0 flex-1 items-center gap-2">
        <Search className="size-4 text-base-content/40" />
        <input
          type="search"
          className="grow"
          placeholder="Search contacts, domains, or target pages"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      <select
        aria-label="Filter outreach stage"
        className="select select-bordered select-sm"
        value={filter}
        onChange={(event) => {
          const next = OUTREACH_WORKSPACE_FILTERS.find(
            (value) => value === event.target.value,
          );
          if (next) setFilter(next);
        }}
      >
        {OUTREACH_WORKSPACE_FILTERS.map((value) => (
          <option key={value} value={value}>
            {OUTREACH_WORKSPACE_FILTER_LABELS[value]}
          </option>
        ))}
      </select>
    </div>
  );
}

export function OutreachProspectTable({
  prospects,
  selectedProspectId,
  onSelect,
}: {
  prospects: OutreachProspect[];
  selectedProspectId: string | null;
  onSelect: (prospectId: string) => void;
}) {
  if (prospects.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-base-300 px-4 py-12 text-center text-sm text-base-content/60">
        No prospects match this campaign and stage.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-base-300">
      <table className="table table-sm">
        <thead>
          <tr>
            <th>Prospect</th>
            <th>Contact</th>
            <th>Stage</th>
            <th className="text-right">Rank</th>
            <th className="text-right">Spam</th>
            <th>Next action</th>
          </tr>
        </thead>
        <tbody>
          {prospects.map((prospect) => {
            const stage = getOutreachWorkspaceStage(prospect);
            return (
              <tr
                key={prospect.id}
                className={`cursor-pointer ${selectedProspectId === prospect.id ? "bg-primary/5" : "hover:bg-base-200/60"}`}
                onClick={() => onSelect(prospect.id)}
              >
                <td>
                  <span className="block font-medium">{prospect.domain}</span>
                  <span className="block max-w-48 truncate text-xs text-base-content/50">
                    {prospect.sourceUrl ?? "No relevant page set"}
                  </span>
                </td>
                <td>
                  <span className="block text-sm">
                    {prospect.contactName || "Contact needed"}
                  </span>
                  <span className="block max-w-52 truncate text-xs text-base-content/50">
                    {prospect.contactEmail || "No email added"}
                  </span>
                </td>
                <td>
                  <span className={`badge badge-sm ${STAGE_BADGE[stage]}`}>
                    {OUTREACH_WORKSPACE_FILTER_LABELS[stage]}
                  </span>
                </td>
                <td className="text-right tabular-nums">
                  {prospect.domainRank ?? "—"}
                </td>
                <td className="text-right">
                  <BacklinkSpamScore value={prospect.spamScore} />
                </td>
                <td className="text-sm font-medium text-primary">
                  {getOutreachNextAction(prospect)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
