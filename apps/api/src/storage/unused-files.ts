import { and, eq, or } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import type { Db } from '../db/client'
import { projectPhoto, service, siteSettings } from '../db/schema'
import type { AppDeps } from '../deps'

/**
 * Deletes the public files that rows of the organization stopped using. Call it once the change
 * has committed, so a row never points at a missing file. A file another row still uses is kept:
 * seeded and copied keys are named after their content, so two rows may share one. A failure is
 * only logged: the edit is saved, and the file goes with its organization's folder at the latest.
 */
export async function deleteUnusedFiles(
  { db, storage }: Pick<AppDeps, 'db' | 'storage'>,
  organizationId: string,
  keys: (string | null)[],
  log: Pick<FastifyBaseLogger, 'warn'>,
): Promise<void> {
  for (const key of keys) {
    if (key === null) continue
    try {
      if (!(await isUsed(db, organizationId, key))) await storage.delete(key)
    } catch (error) {
      log.warn({ err: error, key }, 'Unused file not deleted')
    }
  }
}

/** Only the organization's own rows can hold its keys: the database checks their prefix. */
async function isUsed(db: Db, organizationId: string, key: string): Promise<boolean> {
  const uses = await Promise.all([
    db.$count(
      siteSettings,
      and(
        eq(siteSettings.organizationId, organizationId),
        or(eq(siteSettings.logoKey, key), eq(siteSettings.heroPhotoKey, key)),
      ),
    ),
    db.$count(service, and(eq(service.organizationId, organizationId), eq(service.photoKey, key))),
    db.$count(
      projectPhoto,
      and(eq(projectPhoto.organizationId, organizationId), eq(projectPhoto.storageKey, key)),
    ),
  ])
  return uses.some((count) => count > 0)
}
