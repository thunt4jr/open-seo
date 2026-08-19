import { Link } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { getStandardErrorMessage } from "@/client/lib/error-messages";

export function OutreachHeader({ projectId }: { projectId: string }) {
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

export function OutreachPageStatus({
  projectId,
  error,
  onRetry,
}: {
  projectId: string;
  error?: unknown;
  onRetry?: () => void;
}) {
  return (
    <div className="h-full overflow-auto bg-base-100 px-4 py-8 md:px-6 md:py-12">
      <div className="mx-auto max-w-6xl space-y-8">
        <OutreachHeader projectId={projectId} />
        {error ? (
          <div className="alert alert-error">
            <span>
              {getStandardErrorMessage(
                error,
                "Could not load outreach campaigns. Try again.",
              )}
            </span>
            <button type="button" className="btn btn-sm" onClick={onRetry}>
              Retry
            </button>
          </div>
        ) : (
          <div className="flex justify-center py-12">
            <span className="loading loading-spinner loading-md" />
          </div>
        )}
      </div>
    </div>
  );
}
