import { siteTag } from '@etabli/shared/revalidate'
import type { FastifyBaseLogger } from 'fastify'
import type { Revalidator } from '../deps'

/**
 * Drops the cached pages of a site after an edit has committed. A failure is only logged: the edit
 * is saved, and the pages refresh by themselves within the hour. Tells whether they were dropped.
 */
export async function revalidateSite(
  revalidator: Revalidator,
  slug: string,
  log: Pick<FastifyBaseLogger, 'warn'>,
): Promise<boolean> {
  try {
    await revalidator.revalidate([siteTag(slug)])
    return true
  } catch (error) {
    log.warn({ err: error, slug }, 'Site revalidation failed')
    return false
  }
}
