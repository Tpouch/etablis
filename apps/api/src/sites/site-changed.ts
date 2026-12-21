import type { FastifyRequest } from 'fastify'
import { getOrg } from '../plugins/tenancy'
import { deleteUnusedFiles } from '../storage/unused-files'
import { revalidateSite } from './revalidate-site'

/**
 * Runs once a workspace change of the active organization's site has committed: drops the cached
 * pages of the site, then deletes the files it stopped using. Never fails the change. Pages that
 * could not be dropped still show the old files, so these are kept: they go with the
 * organization's folder.
 */
export async function siteChanged(
  request: FastifyRequest,
  oldKeys: (string | null)[] = [],
): Promise<void> {
  const { deps } = request.server
  const org = getOrg(request)
  const keys = oldKeys.filter((key) => key !== null)
  if (await revalidateSite(deps.revalidator, org.slug, request.log)) {
    await deleteUnusedFiles(deps, org.id, keys, request.log)
  } else if (keys.length > 0) {
    request.log.warn({ keys }, 'Old files kept: cached pages may still show them')
  }
}
