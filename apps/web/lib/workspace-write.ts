import { apiErrorSchema } from '@etabli/shared/errors'
import { revalidatePath } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'
import type { ZodType } from 'zod'

import { ApiError, type ApiMethod } from './api'
import { getWorkspaceSession, workspaceSend } from './session'
import { OTHER_BUSINESS, type WriteResult } from './write-result'

export const FAILED = "L'enregistrement a échoué. Réessayez dans un instant."
const GONE = "Cet élément n'existe plus dans cette entreprise. Rechargez la page."

/** `workspaceSend` for a Server Action: renders the workspace again, and puts a failure in words. */
export async function workspaceWrite<T>(
  method: ApiMethod,
  path: string,
  body: unknown,
  schema: ZodType<T>,
): Promise<WriteResult<T>> {
  try {
    const data = await workspaceSend(method, path, body, schema)
    return data === null ? { error: GONE } : { error: null, data }
  } catch (error) {
    // The redirect of an expired session is thrown too.
    unstable_rethrow(error)
    if (error instanceof ApiError && error.status === 409) {
      // A limit reached, in the API's own French words.
      return { error: apiErrorSchema.safeParse(error.body).data?.message ?? FAILED }
    }
    console.error(error)
    return { error: FAILED }
  } finally {
    // After a refusal too: the page then shows what the API holds.
    revalidatePath('/app', 'layout')
  }
}

/**
 * Why a page rendered for a business may not write, or `null`. The API writes to the active one,
 * which another tab may have changed since: the page would then overwrite the other business.
 */
export async function otherBusinessError(organizationId: string): Promise<string | null> {
  try {
    const session = await getWorkspaceSession()
    // Signed out: the write itself leads to the login page.
    if (session === null || session.activeOrganization?.id === organizationId) return null
    return OTHER_BUSINESS
  } catch (error) {
    console.error(error)
    return FAILED
  }
}
