import { createFileRoute } from "@tanstack/react-router";
import { SavedProspectsPage } from "@/client/features/outreach/SavedProspectsPage";

export const Route = createFileRoute(
  "/_project/p/$projectId/outreach/prospects",
)({
  component: SavedProspectsRoute,
});

function SavedProspectsRoute() {
  const { projectId } = Route.useParams();
  return <SavedProspectsPage projectId={projectId} />;
}
