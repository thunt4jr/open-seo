import { and, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { outreachProspectLists, outreachProspects } from "@/db/schema";
import { AppError } from "@/server/lib/errors";

const DEFAULT_LIST_NAME = "Backlink outreach";
const LEGACY_DEFAULT_LIST_NAME = "Saved prospects";

export async function getProspectList(projectId: string, listId: string) {
  const [list] = await db
    .select()
    .from(outreachProspectLists)
    .where(
      and(
        eq(outreachProspectLists.id, listId),
        eq(outreachProspectLists.projectId, projectId),
      ),
    )
    .limit(1);
  return list ?? null;
}

export async function ensureDefaultProspectList(projectId: string) {
  const [existing] = await db
    .select()
    .from(outreachProspectLists)
    .where(
      and(
        eq(outreachProspectLists.projectId, projectId),
        eq(outreachProspectLists.name, DEFAULT_LIST_NAME),
      ),
    )
    .limit(1);
  if (existing) return existing;

  const [legacyDefault] = await db
    .select()
    .from(outreachProspectLists)
    .where(
      and(
        eq(outreachProspectLists.projectId, projectId),
        eq(outreachProspectLists.name, LEGACY_DEFAULT_LIST_NAME),
      ),
    )
    .limit(1);
  if (legacyDefault) {
    const [renamed] = await db
      .update(outreachProspectLists)
      .set({ name: DEFAULT_LIST_NAME, updatedAt: new Date().toISOString() })
      .where(eq(outreachProspectLists.id, legacyDefault.id))
      .returning();
    if (renamed) return renamed;
  }

  await db
    .insert(outreachProspectLists)
    .values({
      id: crypto.randomUUID(),
      projectId,
      name: DEFAULT_LIST_NAME,
    })
    .onConflictDoNothing();

  const [created] = await db
    .select()
    .from(outreachProspectLists)
    .where(
      and(
        eq(outreachProspectLists.projectId, projectId),
        eq(outreachProspectLists.name, DEFAULT_LIST_NAME),
      ),
    )
    .limit(1);
  if (!created) throw new AppError("INTERNAL_ERROR");
  return created;
}

export async function prepareProjectProspectLists(projectId: string) {
  const defaultList = await ensureDefaultProspectList(projectId);
  await db
    .update(outreachProspects)
    .set({ listId: defaultList.id })
    .where(
      and(
        eq(outreachProspects.projectId, projectId),
        isNull(outreachProspects.listId),
      ),
    );
  return defaultList;
}

async function listProspectLists(projectId: string) {
  await prepareProjectProspectLists(projectId);
  const [lists, prospects] = await Promise.all([
    db
      .select()
      .from(outreachProspectLists)
      .where(eq(outreachProspectLists.projectId, projectId))
      .orderBy(outreachProspectLists.createdAt, outreachProspectLists.id),
    db
      .select({ listId: outreachProspects.listId })
      .from(outreachProspects)
      .where(eq(outreachProspects.projectId, projectId)),
  ]);
  const counts = new Map<string, number>();
  for (const prospect of prospects) {
    if (prospect.listId) {
      counts.set(prospect.listId, (counts.get(prospect.listId) ?? 0) + 1);
    }
  }
  return lists.map((list) => ({
    ...list,
    prospectCount: counts.get(list.id) ?? 0,
  }));
}

async function createProspectList(projectId: string, name: string) {
  const [existing] = await db
    .select({ id: outreachProspectLists.id })
    .from(outreachProspectLists)
    .where(
      and(
        eq(outreachProspectLists.projectId, projectId),
        eq(outreachProspectLists.name, name),
      ),
    )
    .limit(1);
  if (existing) {
    throw new AppError(
      "VALIDATION_ERROR",
      "A campaign with that name already exists.",
    );
  }
  const [list] = await db
    .insert(outreachProspectLists)
    .values({ id: crypto.randomUUID(), projectId, name })
    .returning();
  if (!list) throw new AppError("INTERNAL_ERROR");
  return list;
}

async function renameProspectList(
  projectId: string,
  listId: string,
  name: string,
) {
  const [duplicate] = await db
    .select({ id: outreachProspectLists.id })
    .from(outreachProspectLists)
    .where(
      and(
        eq(outreachProspectLists.projectId, projectId),
        eq(outreachProspectLists.name, name),
        ne(outreachProspectLists.id, listId),
      ),
    )
    .limit(1);
  if (duplicate) {
    throw new AppError(
      "VALIDATION_ERROR",
      "A list with that name already exists.",
    );
  }
  const [list] = await db
    .update(outreachProspectLists)
    .set({ name, updatedAt: new Date().toISOString() })
    .where(
      and(
        eq(outreachProspectLists.id, listId),
        eq(outreachProspectLists.projectId, projectId),
      ),
    )
    .returning();
  if (!list) throw new AppError("NOT_FOUND");
  return list;
}

export const OutreachProspectListRepository = {
  listProspectLists,
  createProspectList,
  renameProspectList,
} as const;
