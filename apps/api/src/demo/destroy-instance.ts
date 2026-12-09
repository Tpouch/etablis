import { siteTag } from '@etabli/shared/revalidate'
import { asc, eq } from 'drizzle-orm'
import { demoInstance, organization, user } from '../db/schema'
import type { AppDeps } from '../deps'
import { demoMailTag } from '../mail/quote-mails'
import { orgPrefix } from '../storage/keys'

type PurgeDeps = Pick<AppDeps, 'db' | 'storage' | 'mailArchive' | 'revalidator' | 'now'>

/**
 * Ends a demo instance, then purges what it left outside the database. Idempotent: an ended or
 * unknown instance is left alone, and a purge that failed is finished on the next call (the
 * sweeper makes it).
 */
export async function destroyInstance(deps: PurgeDeps, instanceId: string): Promise<void> {
  await endInstance(deps, instanceId)
  await purgeInstance(deps, instanceId)
}

/**
 * Deletes the instance's organizations (with every business row, by cascade) and its user (with
 * its sessions), and sets `ended_at`, in one transaction that locks the instance row: the
 * "Terminer la démo" button and the sweeper cannot end it twice. The organizations' ids and slugs
 * are saved on the instance first, for the purge. Only rows change here, so a failure leaves the
 * instance whole and running.
 */
export async function endInstance(
  deps: Pick<AppDeps, 'db' | 'now'>,
  instanceId: string,
): Promise<void> {
  await deps.db.transaction(async (tx) => {
    const [instance] = await tx
      .select({ userId: demoInstance.userId, endedAt: demoInstance.endedAt })
      .from(demoInstance)
      .where(eq(demoInstance.id, instanceId))
      .for('update')
    if (!instance || instance.endedAt) return

    const organizations = await tx
      .select({ id: organization.id, slug: organization.slug })
      .from(organization)
      .where(eq(organization.demoInstanceId, instanceId))
      .orderBy(asc(organization.slug))
    await tx.delete(organization).where(eq(organization.demoInstanceId, instanceId))
    if (instance.userId) await tx.delete(user).where(eq(user.id, instance.userId))
    await tx
      .update(demoInstance)
      .set({ endedAt: deps.now(), organizations })
      .where(eq(demoInstance.id, instanceId))
  })
}

/**
 * After the end has committed: deletes the files and the mails, then drops the cached showcase
 * pages, and sets `purged_at`. Every step can run again, so a failure (Mailpit or the web app
 * down) throws and the sweeper retries until `purged_at` is set. A running instance is never
 * purged.
 *
 * The visitors' personal data (photos, mails) goes first, so a web app that cannot revalidate
 * never holds it back. The pages are revalidated after the commit, so they cannot be rendered
 * again from rows that still look alive.
 */
export async function purgeInstance(deps: PurgeDeps, instanceId: string): Promise<void> {
  const [instance] = await deps.db
    .select()
    .from(demoInstance)
    .where(eq(demoInstance.id, instanceId))
  if (!instance?.endedAt || instance.purgedAt) return

  const { key, organizations } = instance
  for (const org of organizations) await deps.storage.deletePrefix(orgPrefix(org.id))
  await deps.mailArchive.deleteByTag(demoMailTag(key))
  if (organizations.length > 0) {
    await deps.revalidator.revalidate(organizations.map((org) => siteTag(org.slug)))
  }
  await deps.db
    .update(demoInstance)
    .set({ purgedAt: deps.now() })
    .where(eq(demoInstance.id, instanceId))
}
