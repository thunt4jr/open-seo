import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_project/p/$projectId/outreach")({
  component: OutreachLayout,
});

function OutreachLayout() {
  return <Outlet />;
}
