import { apiErrorSchema } from '@etabli/shared/errors'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { z, type ZodType } from 'zod'

import { ApiError, apiGet, type ApiInit, type ApiMethod, apiSend } from './api'

/** Outside the guarded pages, so that redirecting to them cannot loop. */
export const LOGIN_PATH = '/app/connexion'
export const CHOOSE_ORGANIZATION_PATH = '/app/entreprise'

// The part of Better Auth's answers the workspace reads.
const userSchema = z.object({ id: z.string(), name: z.string(), email: z.string() })
const organizationSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  trade: z.string(),
  city: z.string(),
  /** Set for the businesses of a demo instance. */
  demoInstanceId: z.string().nullish(),
})
const sessionSchema = z
  .object({
    user: userSchema,
    session: z.object({ activeOrganizationId: z.string().nullish() }),
  })
  .nullable()

export type WorkspaceUser = z.infer<typeof userSchema>
export type WorkspaceOrganization = z.infer<typeof organizationSchema>
export type WorkspaceSession = {
  user: WorkspaceUser
  /** `null` until the user picks a business: signing in does not pick one. */
  activeOrganization: WorkspaceOrganization | null
  organizations: WorkspaceOrganization[]
}

/**
 * Every workspace request is made as the visitor, and its answer is theirs alone: it must never
 * enter a cache that another business could be served from. `x-forwarded-for` lets the API's rate
 * limits count the visitor, not the web server.
 */
async function asVisitor(): Promise<ApiInit> {
  const incoming = await headers()
  const forwarded = new Headers()
  for (const name of ['cookie', 'x-forwarded-for']) {
    const value = incoming.get(name)
    if (value !== null) forwarded.set(name, value)
  }
  return { headers: forwarded, cache: 'no-store' }
}

/**
 * The visitor's session, or `null` when they are signed out or their session has expired. Read
 * once per render. The active organization is one of the user's own, as the API requires.
 */
export const getWorkspaceSession = cache(async (): Promise<WorkspaceSession | null> => {
  const init = await asVisitor()
  try {
    const session = await apiGet('/api/auth/get-session', sessionSchema, init)
    if (session === null) return null
    const organizations =
      (await apiGet('/api/auth/organization/list', z.array(organizationSchema), init)) ?? []
    const activeId = session.session.activeOrganizationId
    return {
      user: session.user,
      activeOrganization: organizations.find(({ id }) => id === activeId) ?? null,
      organizations,
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
})

/** Sends the visitor where they can fix a refused session; any other error is thrown again. */
function handleRefusal(error: unknown): never {
  if (error instanceof ApiError) {
    if (error.status === 401) redirect(LOGIN_PATH)
    const code = apiErrorSchema.safeParse(error.body).data?.error
    if (code === 'no_active_organization') redirect(CHOOSE_ORGANIZATION_PATH)
  }
  throw error
}

/** `apiGet` for the signed-in visitor, from a Server Component. `null` means 404. */
export async function workspaceGet<T>(path: string, schema: ZodType<T>): Promise<T | null> {
  const init = await asVisitor()
  return apiGet(path, schema, init).catch(handleRefusal)
}

/** `apiSend` for the signed-in visitor, from a Server Action. `null` means 404. */
export async function workspaceSend<T>(
  method: ApiMethod,
  path: string,
  body: unknown,
  schema: ZodType<T>,
): Promise<T | null> {
  const init = await asVisitor()
  return apiSend(method, path, body, schema, init).catch(handleRefusal)
}
