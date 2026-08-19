import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderPlus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { ProspectEditor } from "./ProspectEditor";
import {
  OutreachPipelineSummary,
  OutreachProspectTable,
  OutreachWorkspaceFilters,
} from "./OutreachWorkspaceTable";
import {
  filterOutreachProspects,
  type OutreachWorkspaceFilter,
} from "./outreachWorkspace";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import {
  createOutreachProspectList,
  getOutreachProspectLists,
  getOutreachProspects,
  renameOutreachProspectList,
} from "@/serverFunctions/outreach";

export function SavedProspectsPage({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [selectedProspectId, setSelectedProspectId] = useState<string | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<OutreachWorkspaceFilter>("all");
  const [newListName, setNewListName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");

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

  const selectedList = lists.find((list) => list.id === selectedListId) ?? null;
  const visibleProspects = useMemo(
    () =>
      filterOutreachProspects(prospects, {
        campaignId: selectedListId,
        filter,
        search,
      }),
    [filter, prospects, search, selectedListId],
  );
  const campaignProspects = useMemo(
    () =>
      prospects.filter(
        (prospect) => !selectedListId || prospect.listId === selectedListId,
      ),
    [prospects, selectedListId],
  );
  const selectedProspect =
    prospects.find((prospect) => prospect.id === selectedProspectId) ?? null;

  const invalidateWorkspace = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["outreachProspects", projectId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["outreachProspectLists", projectId],
      }),
    ]).then(() => undefined);

  const createListMutation = useMutation({
    mutationFn: () =>
      createOutreachProspectList({ data: { projectId, name: newListName } }),
    onSuccess: async (list) => {
      setNewListName("");
      setSelectedListId(list.id);
      setSelectedProspectId(null);
      await invalidateWorkspace();
      toast.success("Campaign created");
    },
    onError: (error) =>
      toast.error(
        getStandardErrorMessage(error, "Could not create the campaign."),
      ),
  });
  const renameListMutation = useMutation({
    mutationFn: () =>
      renameOutreachProspectList({
        data: {
          projectId,
          listId: selectedListId ?? "",
          name: renameValue,
        },
      }),
    onSuccess: async () => {
      setRenaming(false);
      await invalidateWorkspace();
      toast.success("Campaign renamed");
    },
    onError: (error) =>
      toast.error(
        getStandardErrorMessage(error, "Could not rename the campaign."),
      ),
  });

  if (prospectsQuery.isPending || listsQuery.isPending) {
    return (
      <WorkspaceShell projectId={projectId}>
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-md" />
        </div>
      </WorkspaceShell>
    );
  }

  if (prospectsQuery.isError || listsQuery.isError) {
    const error = prospectsQuery.error ?? listsQuery.error;
    return (
      <WorkspaceShell projectId={projectId}>
        <div className="alert alert-error">
          <span>
            {getStandardErrorMessage(
              error,
              "Could not load the outreach workspace. Try again.",
            )}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              void prospectsQuery.refetch();
              void listsQuery.refetch();
            }}
          >
            Retry
          </button>
        </div>
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell projectId={projectId}>
      <CampaignToolbar
        {...{
          lists,
          selectedListId,
          setSelectedListId,
          selectedList,
          newListName,
          setNewListName,
          renaming,
          setRenaming,
          renameValue,
          setRenameValue,
        }}
        createPending={createListMutation.isPending}
        renamePending={renameListMutation.isPending}
        onCreate={() => createListMutation.mutate()}
        onRename={() => renameListMutation.mutate()}
        onCampaignChanged={() => setSelectedProspectId(null)}
      />

      <OutreachPipelineSummary prospects={campaignProspects} />

      <section className="min-w-0 space-y-4">
        <OutreachWorkspaceFilters
          {...{ search, setSearch, filter, setFilter }}
        />
        <OutreachProspectTable
          prospects={visibleProspects}
          selectedProspectId={selectedProspectId}
          onSelect={setSelectedProspectId}
        />
      </section>

      <section>
        {selectedProspect ? (
          <ProspectEditor
            key={`${selectedProspect.id}:${selectedProspect.updatedAt}`}
            projectId={projectId}
            prospect={selectedProspect}
            lists={lists}
            onChanged={invalidateWorkspace}
            onDeleted={async () => {
              setSelectedProspectId(null);
              await invalidateWorkspace();
            }}
          />
        ) : (
          <div className="flex min-h-40 items-center justify-center rounded-xl border border-dashed border-base-300 px-6 text-center text-sm text-base-content/50">
            Choose a prospect to add contact details and prepare a backlink
            request.
          </div>
        )}
      </section>
    </WorkspaceShell>
  );
}

function WorkspaceShell({
  projectId,
  children,
}: {
  projectId: string;
  children: ReactNode;
}) {
  return (
    <div className="h-full overflow-auto bg-base-100 px-4 py-8 pb-24 md:px-6 md:py-12 md:pb-8">
      <div className="mx-auto max-w-[96rem] space-y-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Outreach workspace
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-base-content/60">
              Manage contacts, write backlink requests, send through your own
              provider, and track each conversation.
            </p>
          </div>
          <Link
            to="/p/$projectId/outreach"
            params={{ projectId }}
            className="btn btn-outline btn-sm"
          >
            Find link prospects
          </Link>
        </header>
        {children}
      </div>
    </div>
  );
}

function CampaignToolbar({
  lists,
  selectedListId,
  setSelectedListId,
  selectedList,
  newListName,
  setNewListName,
  renaming,
  setRenaming,
  renameValue,
  setRenameValue,
  createPending,
  renamePending,
  onCreate,
  onRename,
  onCampaignChanged,
}: {
  lists: Awaited<ReturnType<typeof getOutreachProspectLists>>;
  selectedListId: string | null;
  setSelectedListId: (value: string) => void;
  selectedList:
    | Awaited<ReturnType<typeof getOutreachProspectLists>>[number]
    | null;
  newListName: string;
  setNewListName: (value: string) => void;
  renaming: boolean;
  setRenaming: (value: boolean) => void;
  renameValue: string;
  setRenameValue: (value: string) => void;
  createPending: boolean;
  renamePending: boolean;
  onCreate: () => void;
  onRename: () => void;
  onCampaignChanged: () => void;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-base-300 p-4 shadow-sm lg:flex-row lg:items-end">
      <label className="flex min-w-52 flex-col gap-1.5 text-sm">
        <span className="font-medium">Campaign</span>
        <select
          className="select select-bordered select-sm"
          value={selectedListId ?? ""}
          onChange={(event) => {
            setSelectedListId(event.target.value);
            setRenaming(false);
            onCampaignChanged();
          }}
        >
          {lists.map((list) => (
            <option key={list.id} value={list.id}>
              {list.name} ({list.prospectCount})
            </option>
          ))}
        </select>
      </label>

      {renaming && selectedList ? (
        <form
          className="flex min-w-0 flex-1 gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (renameValue.trim()) onRename();
          }}
        >
          <input
            aria-label="Campaign name"
            className="input input-bordered input-sm min-w-0 flex-1"
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            maxLength={120}
            autoFocus
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!renameValue.trim() || renamePending}
          >
            Save
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setRenaming(false)}
          >
            Cancel
          </button>
        </form>
      ) : (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={!selectedList}
          onClick={() => {
            if (!selectedList) return;
            setRenameValue(selectedList.name);
            setRenaming(true);
          }}
        >
          <Pencil className="size-4" /> Rename campaign
        </button>
      )}

      {!renaming ? (
        <form
          className="flex min-w-0 flex-1 gap-2 lg:justify-end"
          onSubmit={(event) => {
            event.preventDefault();
            if (newListName.trim()) onCreate();
          }}
        >
          <input
            aria-label="New campaign name"
            className="input input-bordered input-sm min-w-0 max-w-xs flex-1"
            placeholder="New campaign name"
            value={newListName}
            onChange={(event) => setNewListName(event.target.value)}
            maxLength={120}
          />
          <button
            type="submit"
            className="btn btn-outline btn-sm"
            disabled={!newListName.trim() || createPending}
          >
            <FolderPlus className="size-4" /> Create campaign
          </button>
        </form>
      ) : null}
    </section>
  );
}
