import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../../test/app'
import { cookieHeader, createOrgWithOwner, insertOrganization } from '../../test/auth'
import { getTestDb, truncateAll } from '../../test/db'
import { addMember, createCredentialUser, signIn } from '../auth/users'
import { member, session } from '../db/schema'
import { getOrg, getUser, requireActiveOrg, requireSession } from './tenancy'

const credentials = { email: 'julien@lambert.example', password: randomUUID() }

async function setup() {
  const { app, deps } = await createTestApp()
  app.get('/api/test/session', { preHandler: requireSession }, (request) => ({
    userId: getUser(request).id,
  }))
  app.get('/api/test/org', { preHandler: requireActiveOrg }, (request) => getOrg(request))
  app.get('/api/test/unguarded', (request) => getOrg(request))
  // Workspace routes: one that forgets the guard, one that also declares it.
  app.get('/api/app/x', (request) => getOrg(request))
  app.get('/api/app/y', { preHandler: requireActiveOrg }, (request) => getOrg(request))

  const { userId } = await createCredentialUser(deps, { ...credentials, name: 'Julien' })
  const { setCookie } = await signIn(deps, credentials.email, credentials.password)
  const cookie = cookieHeader(setCookie)
  const updateSession = (values: Partial<typeof session.$inferInsert>) =>
    deps.db.update(session).set(values).where(eq(session.userId, userId))
  const get = (url: string, headers: Record<string, string> = { cookie }) =>
    app.inject({ method: 'GET', url, headers })

  return { deps, userId, updateSession, get }
}

describe('tenancy guards', () => {
  beforeEach(async () => {
    await truncateAll(getTestDb())
  })

  it('answers 401 without a session', async () => {
    const { get } = await setup()

    for (const url of ['/api/test/session', '/api/test/org']) {
      const response = await get(url, {})
      expect(response.statusCode).toBe(401)
      expect(response.json()).toEqual({ error: 'unauthenticated' })
    }
  })

  it('answers 401 with a forged session cookie', async () => {
    const { get } = await setup()

    const response = await get('/api/test/session', {
      cookie: 'better-auth.session_token=forged.token',
    })

    expect(response.statusCode).toBe(401)
  })

  it('exposes the signed-in user', async () => {
    const { get, userId } = await setup()

    const response = await get('/api/test/session')

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ userId })
  })

  it('forwards the cookie of a session Better Auth refreshed', async () => {
    const { deps, get, updateSession, userId } = await setup()
    // Better Auth extends a session once less than `expiresIn - updateAge` is left.
    await updateSession({ expiresAt: new Date(Date.now() + 60 * 60 * 1000) })

    const response = await get('/api/test/session')

    expect(response.statusCode).toBe(200)
    expect(cookieHeader(response.headers['set-cookie'])).toContain('session_token=')
    const [refreshed] = await deps.db.select().from(session).where(eq(session.userId, userId))
    expect(refreshed?.expiresAt.getTime()).toBeGreaterThan(Date.now() + 24 * 60 * 60 * 1000)
  })

  it('answers 403 when the session has no active organization', async () => {
    const { get } = await setup()

    const response = await get('/api/test/org')

    expect(response.statusCode).toBe(403)
    expect(response.json()).toEqual({ error: 'no_active_organization' })
  })

  it('exposes the active organization of a member', async () => {
    const { deps, get, updateSession, userId } = await setup()
    const organizationId = await insertOrganization(deps.db, {
      slug: 'menuiserie-test',
      name: 'Menuiserie Test',
    })
    await addMember(deps.db, { userId, organizationId, role: 'owner' })
    await updateSession({ activeOrganizationId: organizationId })

    const response = await get('/api/test/org')

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      id: organizationId,
      slug: 'menuiserie-test',
      name: 'Menuiserie Test',
      role: 'owner',
      demoInstanceId: null,
    })
  })

  it('answers 403 when the active organization is not one of the user', async () => {
    const { deps, get, updateSession, userId } = await setup()
    const own = await insertOrganization(deps.db, { slug: 'menuiserie-test' })
    const foreign = await insertOrganization(deps.db, { slug: 'paysage-test' })
    await addMember(deps.db, { userId, organizationId: own, role: 'owner' })
    await updateSession({ activeOrganizationId: foreign })

    const response = await get('/api/test/org')

    expect(response.statusCode).toBe(403)
    expect(response.json()).toEqual({ error: 'no_active_organization' })
  })

  it('fails closed when a handler reads the organization without the guard', async () => {
    const { get } = await setup()

    const response = await get('/api/test/unguarded')

    expect(response.statusCode).toBe(500)
  })

  it('guards every workspace route, even one that forgets the guard', async () => {
    const { deps, get, updateSession, userId } = await setup()

    expect((await get('/api/app/x', {})).statusCode).toBe(401)
    expect((await get('/api/app/x')).statusCode).toBe(403)

    const organizationId = await insertOrganization(deps.db, { slug: 'menuiserie-test' })
    await addMember(deps.db, { userId, organizationId, role: 'owner' })
    await updateSession({ activeOrganizationId: organizationId })
    for (const url of ['/api/app/x', '/api/app/y']) {
      const response = await get(url)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({ id: organizationId })
    }
  })
})

describe('createOrgWithOwner', () => {
  beforeEach(async () => {
    await truncateAll(getTestDb())
  })

  it('gives two isolated organizations, each opened by its own cookie', async () => {
    const { app, deps } = await createTestApp()
    app.get('/api/app/x', (request) => getOrg(request))
    const orgOf = async (cookie: string): Promise<unknown> =>
      (await app.inject({ method: 'GET', url: '/api/app/x', headers: { cookie } })).json()

    const a = await createOrgWithOwner(deps, { slug: 'menuiserie-a' })
    const b = await createOrgWithOwner(deps, { slug: 'paysage-b', name: 'Paysage B' })

    expect(await orgOf(a.cookie)).toMatchObject({ id: a.orgId, slug: 'menuiserie-a' })
    expect(await orgOf(b.cookie)).toMatchObject({ id: b.orgId, name: 'Paysage B' })
    const memberships = await deps.db
      .select({ userId: member.userId, organizationId: member.organizationId, role: member.role })
      .from(member)
    expect(memberships).toHaveLength(2)
    expect(memberships).toEqual(
      expect.arrayContaining([
        { userId: a.userId, organizationId: a.orgId, role: 'owner' },
        { userId: b.userId, organizationId: b.orgId, role: 'owner' },
      ]),
    )
  })
})

describe('requireSameOrigin', () => {
  const showcaseOrigins = [
    'http://menuiserie-lambert.localhost:3000',
    'https://lambert.etabli.devgoblin.fr',
  ]
  type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

  async function setupOrigin() {
    const { app, deps } = await createTestApp()
    for (const url of ['/api/app', '/api/demo', '/api/site/x', '/api/public/x']) {
      app.route({
        method: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
        url,
        handler: () => ({ ok: true }),
      })
    }
    const send = (method: Method, url: string, origin?: string) =>
      app.inject({ method, url, headers: origin === undefined ? {} : { origin } })
    return { app, publicOrigin: deps.env.PUBLIC_ORIGIN, send }
  }

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)(
    'refuses a %s from a showcase site on every module',
    async (method) => {
      const { send } = await setupOrigin()

      for (const url of ['/api/app', '/api/demo', '/api/site/x']) {
        for (const origin of showcaseOrigins) {
          const response = await send(method, url, origin)
          expect(response.statusCode).toBe(403)
          expect(response.json()).toEqual({ error: 'bad_origin' })
        }
      }
    },
  )

  it('refuses a state-changing request without a usable Origin header', async () => {
    const { send } = await setupOrigin()

    expect((await send('POST', '/api/site/x')).statusCode).toBe(403)
    expect((await send('POST', '/api/site/x', 'null')).statusCode).toBe(403)
  })

  it('guards the route, not the spelling of its path', async () => {
    const { send } = await setupOrigin()

    const response = await send('POST', '/api/%73ite/x?next=/api/public/', showcaseOrigins[0])

    expect(response.statusCode).toBe(403)
  })

  it('lets a state-changing request from the web origin through', async () => {
    const { publicOrigin, send } = await setupOrigin()

    expect((await send('POST', '/api/site/x', publicOrigin)).statusCode).toBe(200)
    expect((await send('DELETE', '/api/site/x', publicOrigin)).statusCode).toBe(200)
  })

  it('lets reads through from anywhere', async () => {
    const { send } = await setupOrigin()

    expect((await send('GET', '/api/site/x', showcaseOrigins[0])).statusCode).toBe(200)
  })

  it('leaves the public routes, posted from showcase sites, alone', async () => {
    const { send } = await setupOrigin()

    expect((await send('POST', '/api/public/x', showcaseOrigins[0])).statusCode).toBe(200)
  })

  it('leaves the auth routes to Better Auth, which checks origins itself', async () => {
    const { app } = await setupOrigin()

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-in/email',
      headers: { origin: showcaseOrigins[0] },
      payload: { email: 'nobody@lambert.example', password: randomUUID() },
    })

    // Unknown credentials: Better Auth answered, the Origin check did not.
    expect(response.statusCode).toBe(401)
  })
})
