import { fromNodeHeaders } from 'better-auth/node'
import { and, eq } from 'drizzle-orm'
import type { FastifyPluginCallback, FastifyReply, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import { member, organization } from '../db/schema'

/** The organization a workspace request acts on, set by `requireActiveOrg`. */
export interface ActiveOrganization {
  id: string
  slug: string
  name: string
  role: string
  demoInstanceId: string | null
}

/**
 * preHandler: sets `request.user` and `request.authSession` from the session
 * cookie, or answers 401. When Better Auth extends the session, its new cookie
 * is forwarded. Running it twice on a request costs nothing the second time.
 */
export async function requireSession(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<FastifyReply | undefined> {
  if (request.user) return undefined
  const { headers, response } = await request.server.deps.auth.api.getSession({
    headers: fromNodeHeaders(request.headers),
    returnHeaders: true,
  })
  const cookies = headers.getSetCookie()
  if (cookies.length > 0) reply.header('set-cookie', cookies)
  if (!response) return reply.code(401).send({ error: 'unauthenticated' })
  request.user = response.user
  request.authSession = response.session
  return undefined
}

/**
 * preHandler for every workspace route: after `requireSession`, loads the
 * user's membership of the session's active organization and sets
 * `request.org`, or answers 403. Handlers filter every query by its id.
 */
export async function requireActiveOrg(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<FastifyReply | undefined> {
  if (request.org) return undefined
  await requireSession(request, reply)
  if (reply.sent) return reply

  const userId = getUser(request).id
  const organizationId = request.authSession?.activeOrganizationId
  // The membership check matters: the session stores any id it is given.
  const [membership] = organizationId
    ? await request.server.deps.db
        .select({
          id: organization.id,
          slug: organization.slug,
          name: organization.name,
          role: member.role,
          demoInstanceId: organization.demoInstanceId,
        })
        .from(member)
        .innerJoin(organization, eq(organization.id, member.organizationId))
        .where(and(eq(member.userId, userId), eq(member.organizationId, organizationId)))
        .limit(1)
    : []
  if (!membership) return reply.code(403).send({ error: 'no_active_organization' })
  request.org = membership
  return undefined
}

/** The signed-in user, in a route behind `requireSession`; throws (500) otherwise. */
export function getUser(request: FastifyRequest): NonNullable<FastifyRequest['user']> {
  if (!request.user) throw new Error('getUser needs the requireSession guard')
  return request.user
}

/** The active organization, in a route behind `requireActiveOrg`; throws (500) otherwise. */
export function getOrg(request: FastifyRequest): ActiveOrganization {
  if (!request.org) throw new Error('getOrg needs the requireActiveOrg guard')
  return request.org
}

/**
 * Declares the request properties the guards set, as `null` until they run.
 * Wrapped with fastify-plugin so they exist on every route of the API.
 */
const tenancy: FastifyPluginCallback = (app, _options, done) => {
  app.decorateRequest('user', null)
  app.decorateRequest('authSession', null)
  app.decorateRequest('org', null)
  done()
}

export default fp(tenancy, { name: 'tenancy' })
