'use server'

import {
  servicesUpdateSchema,
  type SiteEdit,
  siteEditSchema,
  siteSettingsUpdateSchema,
} from '@etabli/shared/site'
import { z } from 'zod'

import { type SiteDraft, siteUpdateSchema } from '../../../../lib/site-draft'
import { FAILED, otherBusinessError, workspaceWrite } from '../../../../lib/workspace-write'
import type { WriteResult } from '../../../../lib/write-result'

/** Publishes the draft of "Mon site". Safe to repeat: each route replaces what it holds. */
export async function saveSite(
  organizationId: string,
  draft: SiteDraft,
): Promise<WriteResult<SiteEdit>> {
  // Both halves are checked before the first is written. The editor has shown the errors already.
  const update = siteUpdateSchema.safeParse(draft)
  if (!update.success) return { error: update.error.issues[0]?.message ?? FAILED }
  const refusal = await otherBusinessError(organizationId)
  if (refusal !== null) return { error: refusal }

  const settings = siteSettingsUpdateSchema.parse(update.data)
  const written = await workspaceWrite('PUT', '/api/app/site', settings, siteEditSchema)
  if (written.error !== null) return written
  const services = servicesUpdateSchema.parse(update.data)
  return workspaceWrite('PUT', '/api/app/site/services', services, siteEditSchema)
}

export async function removeLogo(organizationId: string): Promise<WriteResult> {
  const refusal = await otherBusinessError(organizationId)
  if (refusal !== null) return { error: refusal }
  return workspaceWrite('DELETE', '/api/app/site/logo', undefined, z.undefined())
}
