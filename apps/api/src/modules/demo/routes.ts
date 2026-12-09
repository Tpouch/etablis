import {
  demoInstanceCreatedSchema,
  demoMailSchema,
  demoMailSummarySchema,
  demoSessionSchema,
} from '@etabli/shared/demo'
import { apiErrorSchema } from '@etabli/shared/errors'
import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { fromNodeHeaders } from 'better-auth/node'
import { and, asc, eq, isNull } from 'drizzle-orm'
import type { FastifyBaseLogger, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { recordDemoActivity } from '../../demo/activity'
import { createInstance, signInToInstance } from '../../demo/create-instance'
import { endInstance, purgeInstance } from '../../demo/destroy-instance'
import { startSweeper, sweepInstances } from '../../demo/sweeper'
import { demoInstance, organization } from '../../db/schema'
import type { Env } from '../../env'
import { demoMailTag } from '../../mail/quote-mails'
import { getUser, requireSession } from '../../plugins/tenancy'

const notFound = { 404: apiErrorSchema }
// Per IP; IPv6 clients are counted per /64, the block one subscriber usually holds (as the public
// routes do).
const IPV6_SUBNET = 64
/** Mailpit message ids are short UUIDs: letters and digits. Rules out its `latest` alias. */
const MAILPIT_ID = /^[A-Za-z0-9]{16,32}$/
const noContent = { 204: z.null(), ...notFound }

/** `<slug>.<ROOT_DOMAIN>`, with the scheme and port of the web origin. */
function showcaseUrl(env: Env, slug: string): string {
  const url = new URL(env.PUBLIC_ORIGIN)
  url.hostname = `${slug}.${env.ROOT_DOMAIN}`
  return url.origin
}

// Registered by app.ts under /api. Every route but the first acts on the signed-in visitor's own
// instance, found from their user: the instance key is public, so it is never read from the request.
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  const { deps } = app
  const { db } = deps

  /** The user's running instance, or `null` (404) for any other user. */
  async function runningInstanceOf(userId: string) {
    const [instance] = await db
      .select()
      .from(demoInstance)
      .where(and(eq(demoInstance.userId, userId), isNull(demoInstance.endedAt)))
    return instance ?? null
  }
  const ownInstance = (request: FastifyRequest) => runningInstanceOf(getUser(request).id)

  /**
   * Ends an instance, then purges it. A failed purge is only logged: the instance is already
   * gone for the visitor, and the sweeper finishes the purge.
   */
  async function endAndPurge(instanceId: string, log: FastifyBaseLogger): Promise<void> {
    await endInstance(deps, instanceId)
    try {
      await purgeInstance(deps, instanceId)
    } catch (error) {
      log.error({ err: error, instanceId }, 'Demo purge failed; the sweeper retries it')
    }
  }
  const sendNotFound = (reply: FastifyReply) => reply.code(404).send({ error: 'not_found' })

  app.post(
    '/demo/instances',
    {
      config: { rateLimit: { max: 3, timeWindow: '1 hour', ipv6Subnet: IPV6_SUBNET } },
      schema: { response: { 201: demoInstanceCreatedSchema, 503: apiErrorSchema } },
    },
    async (request, reply) => {
      // A visitor starting over leaves their previous demo: it would only wait for its sweep.
      const session = await deps.auth.api.getSession({ headers: fromNodeHeaders(request.headers) })
      const previous = session && (await runningInstanceOf(session.user.id))
      if (previous) await endAndPurge(previous.id, request.log)

      // A soft cap: two concurrent starts may both pass it, which is fine for a bound on load.
      const running = await db.$count(demoInstance, isNull(demoInstance.endedAt))
      if (running >= deps.env.DEMO_MAX_LIVE_INSTANCES) {
        return reply.code(503).send({
          error: 'demo_capacity',
          message: 'Trop de démos sont en cours. Réessayez dans quelques minutes.',
        })
      }

      const created = await createInstance(deps)
      let setCookie: string[]
      try {
        setCookie = await signInToInstance(deps, created)
      } catch (error) {
        // An instance nobody can open would only wait for its 72 hours.
        await endAndPurge(created.instanceId, request.log)
        throw error
      }
      return (
        reply
          .code(201)
          .header('set-cookie', setCookie)
          // The only answer carrying the password: no cache may keep it.
          .header('cache-control', 'no-store')
          .send({
            key: created.key,
            expiresAt: created.expiresAt.toISOString(),
            redirectTo: '/app' as const,
            credentials: { email: created.userEmail, password: created.password },
          })
      )
    },
  )

  app.get(
    '/demo/session',
    { preHandler: requireSession, schema: { response: { 200: demoSessionSchema, ...notFound } } },
    async (request, reply) => {
      const instance = await ownInstance(request)
      if (!instance) return sendNotFound(reply)
      // The visitor is back, e.g. from their showcase site: the instance stays.
      await recordDemoActivity(deps, instance.id)
      const orgs = await db
        .select({
          id: organization.id,
          slug: organization.slug,
          name: organization.name,
          shortName: organization.shortName,
        })
        .from(organization)
        .where(eq(organization.demoInstanceId, instance.id))
        .orderBy(asc(organization.slug))
      return {
        key: instance.key,
        expiresAt: instance.expiresAt.toISOString(),
        organizations: orgs.map((org) => ({
          ...org,
          showcaseUrl: showcaseUrl(deps.env, org.slug),
        })),
        credentials: { email: getUser(request).email },
      }
    },
  )

  app.post(
    '/demo/end',
    { preHandler: requireSession, schema: { response: noContent } },
    async (request, reply) => {
      const instance = await ownInstance(request)
      if (!instance) return sendNotFound(reply)
      await endAndPurge(instance.id, request.log)
      // The session went with the user; this only expires the browser's cookies.
      const { headers } = await deps.auth.api.signOut({
        headers: fromNodeHeaders(request.headers),
        returnHeaders: true,
      })
      return reply.code(204).header('set-cookie', headers.getSetCookie()).send(null)
    },
  )

  // Sent by `navigator.sendBeacon` when the page closes, as `text/plain`, which Fastify parses.
  app.post(
    '/demo/leave',
    { preHandler: requireSession, schema: { response: noContent } },
    async (request, reply) => {
      const instance = await ownInstance(request)
      if (!instance) return sendNotFound(reply)
      await db
        .update(demoInstance)
        .set({ leftAt: deps.now() })
        .where(eq(demoInstance.id, instance.id))
      return reply.code(204).send(null)
    },
  )

  app.get(
    '/demo/mails',
    {
      preHandler: requireSession,
      schema: { response: { 200: z.array(demoMailSummarySchema), ...notFound } },
    },
    async (request, reply) => {
      const instance = await ownInstance(request)
      if (!instance) return sendNotFound(reply)
      return deps.mailArchive.list(demoMailTag(instance.key))
    },
  )

  app.get(
    '/demo/mails/:id',
    {
      preHandler: requireSession,
      schema: {
        params: z.object({ id: z.string().regex(MAILPIT_ID) }),
        response: { 200: demoMailSchema, ...notFound },
      },
    },
    async (request, reply) => {
      const instance = await ownInstance(request)
      if (!instance) return sendNotFound(reply)
      // `null` too for a message of another instance: its id says nothing about it.
      const message = await deps.mailArchive.get(demoMailTag(instance.key), request.params.id)
      return message ?? sendNotFound(reply)
    },
  )

  // In the API process: the sweeps are small and V1 runs a single API container.
  if (deps.env.DEMO_SWEEP_ENABLED) {
    let stop: (() => Promise<void>) | undefined
    app.addHook('onReady', (hookDone) => {
      stop = startSweeper(
        () => sweepInstances(deps),
        (error) => {
          app.log.error({ err: error }, 'Demo sweep failed')
        },
      )
      hookDone()
    })
    // Waits for a running sweep, so it never writes to a closed database pool.
    app.addHook('onClose', async () => {
      await stop?.()
    })
  }

  done()
}

export default routes
