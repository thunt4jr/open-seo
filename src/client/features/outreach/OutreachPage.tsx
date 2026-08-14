import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, FolderPlus, Loader2, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import {
  createOutreachProspectList,
  getOutreachLinkGap,
  getOutreachProspectLists,
  getOutreachProspects,
  saveOutreachProspects,
} from "@/serverFunctions/outreach";
import { normalizeOutreachDomain } from "@/shared/outreach";

function parseCompetitorDomains(value: string) {
  return [
    ...new Set(
      value.split(/[\n,]/).map(normalizeOutreachDomain).filter(Boolean),
    ),
  ];
}

function formatMetric(value: number | null) {
  return value == null ? "Not available" : value.toLocaleString();
}

function OutreachHeader({ projectId }: { projectId: string }) {
  return (
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Link outreach</h1>
        <p className="max-w-3xl text-sm text-base-content/60">
          Find domains that link to competitors but not to your site.
        </p>
      </div>
      <Link
        to="/p/$projectId/outreach/prospects"
        params={{ projectId }}
        className="btn btn-outline btn-sm"
      >
        <Users className="size-4" /> Outreach workspace
      </Link>
    </header>
  );
}

function toggleSelectedDomains(
  current: Set<string>,
  domains: string[],
  select: boolean,
) {
  const next = new Set(current);
  for (const domain of domains) {
    if (select) next.add(domain);
    else next.delete(domain);
  }
  return next;
}

export function OutreachPage({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [competitorInput, setCompetitorInput] = useState("");
  const [resultSearch, setResultSearch] = useState("");
  const [selectedDomains, setSelectedDomains] = useState<Set<string>>(
    new Set(),
  );
  const [selectedListId, setSelectedListId] = useState("");
  const [newListName, setNewListName] = useState("");

  const prospectsQuery = useQuery({
    queryKey: ["outreachProspects", projectId],
    queryFn: () => getOutreachProspects({ data: { projectId } }),
  });
  const listsQuery = useQuery({
    queryKey: ["outreachProspectLists", projectId],
    queryFn: () => getOutreachProspectLists({ data: { projectId } }),
  });
  const prospects = useMemo(
    () => prospectsQuery.data ?? [],
    [prospectsQuery.data],
  );
  const lists = useMemo(() => listsQuery.data ?? [], [listsQuery.data]);

  useEffect(() => {
    if (!selectedListId && lists[0]) setSelectedListId(lists[0].id);
  }, [lists, selectedListId]);

  const researchMutation = useMutation({
    mutationFn: () => {
      const competitorDomains = parseCompetitorDomains(competitorInput);
      if (competitorDomains.length === 0) {
        throw new Error("Add at least one competitor domain.");
      }
      if (competitorDomains.length > 5) {
        throw new Error("Compare up to five competitors at a time.");
      }
      return getOutreachLinkGap({
        data: { projectId, competitorDomains, page: 1, pageSize: 50 },
      });
    },
    onSuccess: () => setSelectedDomains(new Set()),
    onError: (error) =>
      toast.error(
        getStandardErrorMessage(error, "Could not compare backlink profiles."),
      ),
  });
  const createListMutation = useMutation({
    mutationFn: () =>
      createOutreachProspectList({
        data: { projectId, name: newListName },
      }),
    onSuccess: async (list) => {
      setNewListName("");
      setSelectedListId(list.id);
      await queryClient.invalidateQueries({
        queryKey: ["outreachProspectLists", projectId],
      });
      toast.success("Campaign created");
    },
    onError: (error) =>
      toast.error(
        getStandardErrorMessage(error, "Could not create the campaign."),
      ),
  });
  const saveMutation = useMutation({
    mutationFn: async () => {
      const rows = researchMutation.data?.rows ?? [];
      const selected = rows.filter((row) => selectedDomains.has(row.domain));
      return saveOutreachProspects({
        data: {
          projectId,
          listId: selectedListId || undefined,
          prospects: selected.map((row) => ({
            domain: row.domain,
            competitorDomains: row.competitorDomains,
            sourceUrl: `https://${row.domain}`,
            domainRank: row.domainRank,
            spamScore: row.spamScore,
          })),
        },
      });
    },
    onSuccess: async (saved) => {
      setSelectedDomains(new Set());
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["outreachProspects", projectId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["outreachProspectLists", projectId],
        }),
      ]);
      toast.success(
        `${saved.length} prospect${saved.length === 1 ? "" : "s"} saved`,
      );
    },
    onError: (error) =>
      toast.error(getStandardErrorMessage(error, "Could not save prospects.")),
  });

  const savedDomains = useMemo(
    () => new Set(prospects.map((prospect) => prospect.domain)),
    [prospects],
  );
  const resultRows = useMemo(() => {
    const query = resultSearch.trim().toLowerCase();
    const rows = researchMutation.data?.rows ?? [];
    if (!query) return rows;
    return rows.filter(
      (row) =>
        row.domain.toLowerCase().includes(query) ||
        row.competitorDomains.some((domain) =>
          domain.toLowerCase().includes(query),
        ),
    );
  }, [researchMutation.data, resultSearch]);
  const selectableRows = resultRows.filter(
    (row) => !savedDomains.has(row.domain),
  );
  const allVisibleSelected =
    selectableRows.length > 0 &&
    selectableRows.every((row) => selectedDomains.has(row.domain));

  const toggleVisible = () => {
    const domains = selectableRows.map((row) => row.domain);
    setSelectedDomains((current) =>
      toggleSelectedDomains(current, domains, !allVisibleSelected),
    );
  };

  return (
    <div className="h-full overflow-auto bg-base-100 px-4 py-8 pb-24 md:px-6 md:py-12 md:pb-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <OutreachHeader projectId={projectId} />

        <section className="rounded-xl border border-base-300 bg-base-100 p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <Search className="mt-0.5 size-5 text-primary" />
            <div className="min-w-0 flex-1 space-y-4">
              <div>
                <h2 className="font-semibold">Competitor link gap</h2>
                <p className="mt-1 text-sm text-base-content/60">
                  Enter up to five competitor domains. This uses your DataForSEO
                  backlink credits.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
                  <span className="font-medium">Competitor domains</span>
                  <textarea
                    className="textarea textarea-bordered min-h-20 w-full"
                    placeholder={"competitor-one.com\ncompetitor-two.com"}
                    value={competitorInput}
                    onChange={(event) => setCompetitorInput(event.target.value)}
                    maxLength={1400}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={researchMutation.isPending}
                  onClick={() => researchMutation.mutate()}
                >
                  {researchMutation.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Search className="size-4" />
                  )}
                  Find opportunities
                </button>
              </div>
            </div>
          </div>

          {researchMutation.data ? (
            <div className="mt-6 space-y-4 border-t border-base-300 pt-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <label className="input input-bordered input-sm flex max-w-sm items-center gap-2">
                  <Search className="size-4 text-base-content/40" />
                  <input
                    type="search"
                    className="grow"
                    placeholder="Search results"
                    value={resultSearch}
                    onChange={(event) => setResultSearch(event.target.value)}
                  />
                </label>
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex flex-col gap-1 text-xs font-medium">
                    Save to campaign
                    <select
                      className="select select-bordered select-sm min-w-40"
                      value={selectedListId}
                      onChange={(event) =>
                        setSelectedListId(event.target.value)
                      }
                    >
                      {lists.map((list) => (
                        <option key={list.id} value={list.id}>
                          {list.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={
                      selectedDomains.size === 0 ||
                      !selectedListId ||
                      saveMutation.isPending
                    }
                    onClick={() => saveMutation.mutate()}
                  >
                    {saveMutation.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Check className="size-4" />
                    )}
                    Save selected ({selectedDomains.size})
                  </button>
                </div>
              </div>

              <form
                className="flex max-w-md gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (newListName.trim()) createListMutation.mutate();
                }}
              >
                <input
                  className="input input-bordered input-sm min-w-0 flex-1"
                  placeholder="New campaign name"
                  value={newListName}
                  onChange={(event) => setNewListName(event.target.value)}
                  maxLength={120}
                />
                <button
                  type="submit"
                  className="btn btn-outline btn-sm"
                  disabled={!newListName.trim() || createListMutation.isPending}
                >
                  <FolderPlus className="size-4" /> Create campaign
                </button>
              </form>

              {resultRows.length === 0 ? (
                <p className="py-8 text-center text-sm text-base-content/60">
                  No matching link opportunities.
                </p>
              ) : (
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
                            onChange={toggleVisible}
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
                      {resultRows.map((row) => {
                        const saved = savedDomains.has(row.domain);
                        return (
                          <tr key={row.domain}>
                            <td>
                              <input
                                type="checkbox"
                                className="checkbox checkbox-sm"
                                aria-label={`Select ${row.domain}`}
                                disabled={saved}
                                checked={
                                  saved || selectedDomains.has(row.domain)
                                }
                                onChange={() =>
                                  setSelectedDomains((current) => {
                                    const next = new Set(current);
                                    if (next.has(row.domain))
                                      next.delete(row.domain);
                                    else next.add(row.domain);
                                    return next;
                                  })
                                }
                              />
                            </td>
                            <td className="font-medium">{row.domain}</td>
                            <td className="max-w-72 truncate text-base-content/60">
                              {row.competitorDomains.join(", ")}
                            </td>
                            <td className="text-right">
                              {formatMetric(row.domainRank)}
                            </td>
                            <td className="text-right">
                              {formatMetric(row.backlinks)}
                            </td>
                            <td className="text-right">
                              {formatMetric(row.spamScore)}
                            </td>
                            <td className="text-right text-xs text-base-content/50">
                              {saved ? "Saved" : ""}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
