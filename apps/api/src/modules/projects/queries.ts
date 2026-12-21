import type { PhotoRole } from '@etabli/shared/enums'
import {
  MAX_PROJECT_PHOTOS,
  MAX_PROJECTS,
  type Project,
  type ProjectCreate,
  type ProjectUpdate,
} from '@etabli/shared/project'
import { and, asc, eq, sql } from 'drizzle-orm'
import type { Db, Tx } from '../../db/client'
import { lockOrganization } from '../../db/lock-organization'
import { project, projectPhoto } from '../../db/schema'
import { notFound, Refusal } from '../../refusal'
import { publicUrl } from '../../storage/keys'

// Every query below filters by `organization_id`: a project of another organization reads as
// missing, and the functions given its id throw a 404 `Refusal`.

const byIdInOrganization = (organizationId: string, id: string) =>
  and(eq(project.organizationId, organizationId), eq(project.id, id))

/** The organization's projects in display order, unpublished ones included; only `id` if given. */
export async function listProjects(
  db: Db,
  organizationId: string,
  id?: string,
): Promise<Project[]> {
  const rows = await db.query.project.findMany({
    where: and(
      eq(project.organizationId, organizationId),
      id === undefined ? undefined : eq(project.id, id),
    ),
    orderBy: [asc(project.position), asc(project.id)],
    with: {
      photos: {
        where: eq(projectPhoto.organizationId, organizationId),
        orderBy: [asc(projectPhoto.position), asc(projectPhoto.id)],
      },
    },
  })
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category,
    city: row.city,
    year: row.year,
    description: row.description,
    published: row.published,
    position: row.position,
    photos: row.photos.map(({ id: photoId, storageKey, role }) => ({
      id: photoId,
      url: publicUrl(storageKey),
      role,
    })),
  }))
}

export async function loadProject(db: Db, organizationId: string, id: string): Promise<Project> {
  const [found] = await listProjects(db, organizationId, id)
  if (!found) throw notFound()
  return found
}

/** Adds a project after the others and returns its id. Throws a 409 `Refusal` past the limit. */
export function createProject(
  db: Db,
  organizationId: string,
  input: ProjectCreate,
): Promise<string> {
  return db.transaction(async (tx) => {
    await lockOrganization(tx, organizationId)
    const [last] = await tx
      .select({
        count: sql<number>`count(*)::int`,
        position: sql<number>`coalesce(max(${project.position}), -1)`,
      })
      .from(project)
      .where(eq(project.organizationId, organizationId))
    const { count, position } = last ?? { count: 0, position: -1 }
    if (count >= MAX_PROJECTS) {
      throw new Refusal(409, {
        error: 'too_many_projects',
        message: `Vous avez déjà ${String(MAX_PROJECTS)} réalisations : supprimez-en une pour en ajouter.`,
      })
    }
    const [created] = await tx
      .insert(project)
      .values({ ...input, organizationId, position: position + 1 })
      .returning({ id: project.id })
    if (!created) throw new Error('createProject: no row returned')
    return created.id
  })
}

/** Changes the given fields; `position` moves the project to that place among the others. */
export async function updateProject(
  db: Db,
  organizationId: string,
  id: string,
  { position, ...fields }: ProjectUpdate,
): Promise<void> {
  await db.transaction(async (tx) => {
    await lockOrganization(tx, organizationId)
    const [current] = await tx
      .select({ id: project.id })
      .from(project)
      .where(byIdInOrganization(organizationId, id))
    if (!current) throw notFound()
    // Drizzle refuses an update without values.
    if (Object.keys(fields).length > 0) {
      await tx.update(project).set(fields).where(byIdInOrganization(organizationId, id))
    }
    if (position !== undefined) await moveProject(tx, organizationId, id, position)
  })
}

type ProjectPlace = Pick<typeof project.$inferSelect, 'id' | 'position'>

/** The organization's projects in display order. */
function projectPlaces(tx: Tx, organizationId: string): Promise<ProjectPlace[]> {
  return tx
    .select({ id: project.id, position: project.position })
    .from(project)
    .where(eq(project.organizationId, organizationId))
    .orderBy(asc(project.position), asc(project.id))
}

/** Numbers the projects from 0 in the given order: a position is always a place in the list. */
async function numberProjects(
  tx: Tx,
  organizationId: string,
  ordered: ProjectPlace[],
): Promise<void> {
  for (const [index, { id, position }] of ordered.entries()) {
    if (position === index) continue
    await tx.update(project).set({ position: index }).where(byIdInOrganization(organizationId, id))
  }
}

/** Moves the project to `position` among the others. A place past the end means last. */
async function moveProject(
  tx: Tx,
  organizationId: string,
  id: string,
  position: number,
): Promise<void> {
  const places = await projectPlaces(tx, organizationId)
  const moved = places.filter((place) => place.id === id)
  const others = places.filter((place) => place.id !== id)
  await numberProjects(tx, organizationId, others.toSpliced(position, 0, ...moved))
}

/**
 * Deletes the project and its photo rows, and closes the gap it leaves. Returns the keys of the
 * photos.
 */
export function deleteProject(db: Db, organizationId: string, id: string): Promise<string[]> {
  return db.transaction(async (tx) => {
    // No photo can be added between the read and the delete.
    await lockOrganization(tx, organizationId)
    const photos = await tx
      .select({ storageKey: projectPhoto.storageKey })
      .from(projectPhoto)
      .where(and(eq(projectPhoto.organizationId, organizationId), eq(projectPhoto.projectId, id)))
    const deleted = await tx
      .delete(project)
      .where(byIdInOrganization(organizationId, id))
      .returning({ id: project.id })
    if (deleted.length === 0) throw notFound()
    await numberProjects(tx, organizationId, await projectPlaces(tx, organizationId))
    return photos.map(({ storageKey }) => storageKey)
  })
}

/**
 * Adds a photo after the others of the project. A project shows one "before" and one "after": the
 * new photo takes its role from the one that held it. Throws a 409 `Refusal` past the limit.
 */
export function addProjectPhoto(
  db: Db,
  organizationId: string,
  projectId: string,
  photo: { id: string; storageKey: string; role: PhotoRole | null },
): Promise<void> {
  const ofProject = and(
    eq(projectPhoto.organizationId, organizationId),
    eq(projectPhoto.projectId, projectId),
  )
  return db.transaction(async (tx) => {
    await lockOrganization(tx, organizationId)
    const [owner] = await tx
      .select({ id: project.id })
      .from(project)
      .where(byIdInOrganization(organizationId, projectId))
    if (!owner) throw notFound()
    const positions = await tx
      .select({ position: projectPhoto.position })
      .from(projectPhoto)
      .where(ofProject)
    if (positions.length >= MAX_PROJECT_PHOTOS) {
      throw new Refusal(409, {
        error: 'too_many_project_photos',
        message: `Une réalisation a ${String(MAX_PROJECT_PHOTOS)} photos au plus : supprimez-en une pour en ajouter.`,
      })
    }
    if (photo.role !== null) {
      await tx
        .update(projectPhoto)
        .set({ role: null })
        .where(and(ofProject, eq(projectPhoto.role, photo.role)))
    }
    await tx.insert(projectPhoto).values({
      ...photo,
      organizationId,
      projectId,
      position: Math.max(-1, ...positions.map(({ position }) => position)) + 1,
    })
  })
}

/** Deletes a photo of the project and returns its key. */
export async function deleteProjectPhoto(
  db: Db,
  organizationId: string,
  projectId: string,
  photoId: string,
): Promise<string> {
  const [deleted] = await db
    .delete(projectPhoto)
    .where(
      and(
        eq(projectPhoto.organizationId, organizationId),
        eq(projectPhoto.projectId, projectId),
        eq(projectPhoto.id, photoId),
      ),
    )
    .returning({ storageKey: projectPhoto.storageKey })
  if (!deleted) throw notFound()
  return deleted.storageKey
}
