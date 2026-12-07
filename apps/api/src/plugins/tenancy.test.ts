import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../../test/app'
import { cookieHeader, insertOrganization } from '../../test/auth'
import { getTestDb, truncateAll } from '../../test/db'
import { addMember, createCredentialUser, signIn } from '../auth/users'
import { session } from '../db/schema'
import { getOrg, getUser, requireActiveOrg, requireSession } from './tenancy'

const credentials = { email: 'julien@lambert.example', password: randomUUID() }

async function setup() {
  const { app, deps } = await createTestApp()
  app.get('/api/test/session', { preHandler: requireSession }, (request) => ({
    userId: getUser(request).id,
  }))
  app.get('/api/test/org', { preHandler: requireActiveOrg }, (request) => getOrg(request))
  app.get('/api/test/unguarded', (request) => getOrg(request))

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
})
