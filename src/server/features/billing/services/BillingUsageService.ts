import { ProjectRepository } from "@/server/features/projects/repositories/ProjectRepository";

async function listProjectSummaries(organizationId: string) {
  const [activeProjects, archivedProjects] = await Promise.all([
    ProjectRepository.listProjects(organizationId),
    ProjectRepository.listArchivedProjects(organizationId),
  ]);

  return [...activeProjects, ...archivedProjects].map((project) => ({
    id: project.id,
    name: project.name,
    archivedAt: project.archivedAt,
  }));
}

export const BillingUsageService = {
  listProjectSummaries,
} as const;
