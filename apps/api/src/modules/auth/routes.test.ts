import { randomUUID } from 'node:crypto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../../../test/app'
import { cookieHeader, insertOrganization } from '../../../test/auth'
import { getTestDb, truncateAll } from '../../../test/db'
import { CLIENT_IP_HEADER } from '../../auth/auth'
import { addMember, createCredentialUser, signIn as signInOnServer } from '../../auth/users'
import { session as sessionTable } from '../../db/schema'

const credentials = { email: 'julien@lambert.example', password: randomUUID() }

async function setup() {
  const { app, deps } = await createTestApp()
  const origin = deps.env.PUBLIC_ORIGIN
  const signIn = () =>
    app.inject({
      method: 'POST',
      url: '/api/auth/sign-in/email',
      headers: { origin },
      payload: credentials,
    })
  return { app, deps, origin, signIn }
}

describe('auth routes', () => {
  beforeEach(async () => {
    await truncateAll(getTestDb())
  })

  it('refuses public sign-up', async () => {
    const { app, origin } = await setup()

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-up/email',
      headers: { origin },
      payload: { ...credentials, name: 'Julien' },
    })

    expect(response.statusCode).toBe(404)
  })

  it('signs in a user created on the server and returns its session', async () => {
    const { app, deps, signIn } = await setup()
    const { userId } = await createCredentialUser(deps, { ...credentials, name: 'Julien' })

    const signedIn = await signIn()
    expect(signedIn.statusCode).toBe(200)
    expect(signedIn.headers['set-cookie']).toBeDefined()

    const session = await app.inject({
      method: 'GET',
      url: '/api/auth/get-session',
      headers: { cookie: cookieHeader(signedIn.headers['set-cookie']) },
    })
    expect(session.statusCode).toBe(200)
    expect(session.json()).toMatchObject({ user: { id: userId, email: credentials.email } })
  })

  it('refuses a wrong password', async () => {
    const { deps, signIn } = await setup()
    await createCredentialUser(deps, { ...credentials, password: randomUUID(), name: 'Julien' })

    expect((await signIn()).statusCode).toBe(401)
  })

  it('signs a user in on the server with a cookie the routes accept', async () => {
    const { app, deps } = await setup()
    const { userId } = await createCredentialUser(deps, { ...credentials, name: 'Julien' })

    const { setCookie } = await signInOnServer(deps, credentials.email, credentials.password)

    const session = await app.inject({
      method: 'GET',
      url: '/api/auth/get-session',
      headers: { cookie: cookieHeader(setCookie) },
    })
    expect(session.json()).toMatchObject({ user: { id: userId } })
  })

  it('lets a member make its organization the active one, and only a member', async () => {
    const { app, deps, origin } = await setup()
    const { userId } = await createCredentialUser(deps, { ...credentials, name: 'Julien' })
    const own = await insertOrganization(deps.db, { slug: 'menuiserie-test' })
    const foreign = await insertOrganization(deps.db, { slug: 'paysage-test' })
    await addMember(deps.db, { userId, organizationId: own, role: 'owner' })
    const { setCookie } = await signInOnServer(deps, credentials.email, credentials.password)
    const setActive = (organizationId: string) =>
      app.inject({
        method: 'POST',
        url: '/api/auth/organization/set-active',
        headers: { origin, cookie: cookieHeader(setCookie) },
        payload: { organizationId },
      })

    expect((await setActive(foreign)).statusCode).toBe(403)
    expect((await setActive(own)).statusCode).toBe(200)
    const session = await app.inject({
      method: 'GET',
      url: '/api/auth/get-session',
      headers: { cookie: cookieHeader(setCookie) },
    })
    expect(session.json()).toMatchObject({ session: { activeOrganizationId: own } })
  })

  it('refuses a cookie-carrying write from a showcase site', async () => {
    const { app, deps } = await createTestApp()
    // Better Auth skips its origin check when NODE_ENV is `test`
    // (`advanced.disableOriginCheck` defaults to it): turn it on, as in production.
    const context = await deps.auth.$context
    context.skipOriginCheck = false
    const { userId } = await createCredentialUser(deps, { ...credentials, name: 'Julien' })
    const organizationId = await insertOrganization(deps.db, { slug: 'menuiserie-test' })
    await addMember(deps.db, { userId, organizationId, role: 'owner' })
    const { setCookie } = await signInOnServer(deps, credentials.email, credentials.password)
    const setActiveFrom = (origin: string) =>
      app.inject({
        method: 'POST',
        url: '/api/auth/organization/set-active',
        headers: { origin, cookie: cookieHeader(setCookie) },
        payload: { organizationId },
      })

    expect((await setActiveFrom('http://menuiserie-lambert.localhost:3000')).statusCode).toBe(403)
    expect((await setActiveFrom(deps.env.PUBLIC_ORIGIN)).statusCode).toBe(200)
  })

  it('gives Better Auth the client IP Fastify trusts, whatever the client claims', async () => {
    const { app, deps, origin } = await setup()
    await createCredentialUser(deps, { ...credentials, name: 'Julien' })
    const spoofed = { [CLIENT_IP_HEADER]: '198.51.100.1', 'x-forwarded-for': '198.51.100.2' }
    const signInFrom = (remoteAddress: string) =>
      app.inject({
        method: 'POST',
        url: '/api/auth/sign-in/email',
        remoteAddress,
        headers: { origin, ...spoofed },
        payload: credentials,
      })

    // A client connecting directly: no forwarded header is trusted.
    expect((await signInFrom('203.0.113.7')).statusCode).toBe(200)
    // Behind the trusted proxy (loopback here): its X-Forwarded-For is the client.
    expect((await signInFrom('127.0.0.1')).statusCode).toBe(200)

    const sessions = await deps.db.select({ ip: sessionTable.ipAddress }).from(sessionTable)
    expect(sessions.map(({ ip }) => ip).sort()).toEqual(['198.51.100.2', '203.0.113.7'])
  })

  it('answers 404 on an organization endpoint the workspace does not use', async () => {
    const { app, origin } = await setup()

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/organization/update',
      headers: { origin },
      payload: { data: { name: 'Autre nom' } },
    })

    expect(response.statusCode).toBe(404)
  })
})
