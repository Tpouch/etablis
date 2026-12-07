import { fromNodeHeaders } from 'better-auth/node'
import { and, eq } from 'drizzle-orm'
import type { FastifyPluginCallback, FastifyReply, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import { member, organization } from '../db/schema'
import { recordDemoActivity } from '../demo/activity'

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
 * onRequest hook: answers 403 unless the `Origin` header is the web origin.
 *
 * `SameSite=Lax` does not stop cross-site writes here: showcase sites live on
 * subdomains, which are same-site, so their pages could post to the API with
 * the owner's cookie. Browsers send `Origin` on every non-GET request,
 * `sendBeacon` included.
 */
export async function requireSameOrigin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<FastifyReply | undefined> {
  const expected = new URL(request.server.deps.env.PUBLIC_ORIGIN).origin
  if (request.headers.origin !== expected) return reply.code(403).send({ error: 'bad_origin' })
  return undefined
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
/**
 * Routes that take writes from other origins: the quote form posts from the
 * showcase subdomains, and Better Auth runs its own origin check.
 */
const CROSS_ORIGIN_PREFIXES = ['/api/public', '/api/auth']

const WORKSPACE_PREFIX = '/api/app'

const isUnder = (route: string, prefix: string) =>
  route === prefix || route.startsWith(`${prefix}/`)

/**
 * Declares the request properties the guards set, as `null` until they run.
 * Runs `requireSameOrigin` before every state-changing route outside the
 * cross-origin ones, and `requireActiveOrg` before every route under /api/app.
 * Both match the route Fastify resolved, not the raw URL, so an encoded
 * spelling of the path cannot skip them. Wrapped with fastify-plugin so all of
 * this covers every route of the API.
 */
const tenancy: FastifyPluginCallback = (app, _options, done) => {
  app.decorateRequest('user', null)
  app.decorateRequest('authSession', null)
  app.decorateRequest('org', null)

  app.addHook('onRequest', async (request, reply) => {
    const route = request.routeOptions.url
    // No route: the not-found handler answers.
    if (route === undefined || SAFE_METHODS.has(request.method)) return undefined
    if (CROSS_ORIGIN_PREFIXES.some((prefix) => isUnder(route, prefix))) return undefined
    return requireSameOrigin(request, reply)
  })

  // Every workspace route is behind the guard, even one that forgets to declare it.
  app.addHook('preHandler', async (request, reply) => {
    const route = request.routeOptions.url
    if (route === undefined || !isUnder(route, WORKSPACE_PREFIX)) return undefined
    await requireActiveOrg(request, reply)
    if (reply.sent) return reply
    const { demoInstanceId } = getOrg(request)
    // A demo used in the workspace is neither left nor idle.
    if (demoInstanceId) await recordDemoActivity(request.server.deps, demoInstanceId)
    return undefined
  })
  done()
}

export default fp(tenancy, { name: 'tenancy' })
