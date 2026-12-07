import { demoInstanceCreatedSchema, demoMailSchema, demoSessionSchema } from '@etabli/shared/demo'
import { eq, isNull } from 'drizzle-orm'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestApp, testEnv } from '../../../test/app'
import { cookieHeader, createOrgWithOwner } from '../../../test/auth'
import { getTestDb, truncateAll } from '../../../test/db'
import { seedDemoTemplates, warmUpSeed } from '../../../test/demo'
import { type ArchivedMail, FakeMailArchive, RecordingRevalidator } from '../../../test/fakes'
import { createAuth } from '../../auth/auth'
import { sweepInstances } from '../../demo/sweeper'
import { demoInstance, organization, user } from '../../db/schema'
import type { AppDeps } from '../../deps'

const db = getTestDb()
beforeAll(() => warmUpSeed(db), 60_000)
const SHOWCASE_ORIGIN = 'http://menuiserie-lambert.localhost:3000'

function mail(id: string, tag: string): ArchivedMail {
  return {
    id,
    tags: [tag],
    from: { name: 'Établi', address: 'no-reply@etabli.devgoblin.fr' },
    to: [{ name: '', address: `${tag}@demo.etabli.invalid` }],
    subject: 'Nouvelle demande DEV-2026-0143',
    snippet: 'C••••• M••••• vous a envoyé une demande',
    createdAt: '2026-12-07T10:00:00.000Z',
    html: '<p>C••••• M••••• vous a envoyé une demande</p>',
    text: 'C••••• M••••• vous a envoyé une demande',
  }
}

// Mailpit ids: 22 letters and digits.
const OWN_MAIL = '4gPh2Wor9DqhWl2lupmPX3'
const OTHER_MAIL = 'Rw7xk2LQmZ8bT3nYv5Hc9a'

async function setup(overrides: Partial<AppDeps> = {}) {
  const mailArchive = new FakeMailArchive()
  const revalidator = new RecordingRevalidator()
  const { app, deps } = await createTestApp({ mailArchive, revalidator, ...overrides })
  await seedDemoTemplates(deps)
  const origin = deps.env.PUBLIC_ORIGIN

  /** Starts a demo as the browser does, and returns its answer and session cookie. */
  async function start(headers: Record<string, string> = {}) {
    const response = await app.inject({
      method: 'POST',
      url: '/api/demo/instances',
      headers: { origin, ...headers },
    })
    expect(response.statusCode).toBe(201)
    return {
      response,
      body: demoInstanceCreatedSchema.parse(response.json()),
      cookie: cookieHeader(response.headers['set-cookie']),
    }
  }
  const get = (url: string, cookie: string) =>
    app.inject({ method: 'GET', url, headers: { cookie } })
  const post = (url: string, cookie: string, headers: Record<string, string> = {}) =>
    app.inject({ method: 'POST', url, headers: { origin, cookie, ...headers } })

  return { app, deps, mailArchive, revalidator, start, get, post }
}

async function instanceOf(key: string) {
  const [row] = await db.select().from(demoInstance).where(eq(demoInstance.key, key))
  if (!row) throw new Error(`No instance ${key}`)
  return row
}

describe('demo routes', () => {
  beforeEach(async () => {
    await truncateAll(db)
  })

  describe('POST /api/demo/instances', () => {
    it('starts a demo, signs the visitor in and shows the password once', async () => {
      const { start, get } = await setup()

      const { response, body, cookie } = await start()

      expect(body.redirectTo).toBe('/app')
      expect(body.credentials.email).toBe(`julien.${body.key}@lambert.example`)
      expect(response.headers['cache-control']).toBe('no-store')
      const session = await get('/api/demo/session', cookie)
      expect(session.statusCode).toBe(200)
      const demo = demoSessionSchema.strict().parse(session.json())
      expect(demo).toEqual({
        key: body.key,
        expiresAt: body.expiresAt,
        organizations: [
          {
            id: expect.any(String) as string,
            slug: `menuiserie-lambert--${body.key}`,
            name: 'Menuiserie Lambert',
            shortName: 'Lambert',
            showcaseUrl: `http://menuiserie-lambert--${body.key}.localhost:3000`,
          },
          {
            id: expect.any(String) as string,
            slug: `morel-paysage--${body.key}`,
            name: 'Morel Paysage',
            shortName: 'Morel',
            showcaseUrl: `http://morel-paysage--${body.key}.localhost:3000`,
          },
        ],
        credentials: { email: body.credentials.email },
      })
      expect(session.body).not.toContain(body.credentials.password)
    })

    it('refuses a page of another origin, such as a showcase site', async () => {
      const { app } = await setup()

      const response = await app.inject({
        method: 'POST',
        url: '/api/demo/instances',
        headers: { origin: SHOWCASE_ORIGIN },
      })

      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({ error: 'bad_origin' })
      expect(await db.$count(demoInstance)).toBe(0)
    })

    it('starts at most 3 demos per hour from one address', async () => {
      const { app, deps, start } = await setup()
      for (let n = 0; n < 3; n++) await start()

      const response = await app.inject({
        method: 'POST',
        url: '/api/demo/instances',
        headers: { origin: deps.env.PUBLIC_ORIGIN },
      })

      expect(response.statusCode).toBe(429)
      expect(response.json()).toMatchObject({ error: 'too_many_requests' })
      expect(await db.$count(demoInstance)).toBe(3)
    })

    it('answers 503 once the running demos reach the cap', async () => {
      const env = { ...testEnv(), DEMO_MAX_LIVE_INSTANCES: 2 }
      const { app, start } = await setup({ env })
      const first = await start()
      await start()

      const response = await app.inject({
        method: 'POST',
        url: '/api/demo/instances',
        headers: { origin: env.PUBLIC_ORIGIN },
      })

      expect(response.statusCode).toBe(503)
      expect(response.json()).toEqual({
        error: 'demo_capacity',
        message: 'Trop de démos sont en cours. Réessayez dans quelques minutes.',
      })
      expect(await db.$count(demoInstance)).toBe(2)
      // A visitor already in a demo can start over: theirs ends first.
      // (From another address: this one has spent its 3 starts.)
      const again = await app.inject({
        method: 'POST',
        url: '/api/demo/instances',
        headers: { origin: env.PUBLIC_ORIGIN, cookie: first.cookie },
        remoteAddress: '192.0.2.10',
      })
      expect(again.statusCode).toBe(201)
    })

    it('counts the addresses of one IPv6 /64 network together', async () => {
      const { app, deps } = await setup()
      const startFrom = (remoteAddress: string) =>
        app.inject({
          method: 'POST',
          url: '/api/demo/instances',
          headers: { origin: deps.env.PUBLIC_ORIGIN },
          remoteAddress,
        })
      for (const address of ['2001:db8:1:2::1', '2001:db8:1:2::2', '2001:db8:1:2:ffff::3']) {
        expect((await startFrom(address)).statusCode).toBe(201)
      }

      expect((await startFrom('2001:db8:1:2::4')).statusCode).toBe(429)
      expect((await startFrom('2001:db8:1:3::1')).statusCode).toBe(201)
    })

    it('ends the demo the visitor was in before starting a new one', async () => {
      const { start } = await setup()
      const first = await start()

      const second = await start({ cookie: first.cookie })

      expect((await instanceOf(first.body.key)).endedAt).toBeInstanceOf(Date)
      expect((await instanceOf(second.body.key)).endedAt).toBeNull()
      expect(await db.$count(demoInstance, isNull(demoInstance.endedAt))).toBe(1)
    })

    it('destroys the new demo when signing in fails', async () => {
      const env = testEnv()
      const auth = createAuth(getTestDb(), env)
      vi.spyOn(auth.api, 'setActiveOrganization').mockRejectedValueOnce(new Error('auth down'))
      const { app } = await setup({ env, auth })

      const response = await app.inject({
        method: 'POST',
        url: '/api/demo/instances',
        headers: { origin: env.PUBLIC_ORIGIN },
      })

      expect(response.statusCode).toBe(500)
      const [instance] = await db.select().from(demoInstance)
      expect(instance).toMatchObject({ endedAt: expect.any(Date) as Date })
      expect(await db.$count(organization, eq(organization.isTemplate, false))).toBe(0)
      expect(await db.$count(user)).toBe(0)
    })
  })

  describe('GET /api/demo/session', () => {
    it('answers 401 without a session, and 404 for a user without a demo', async () => {
      const { deps, get } = await setup()
      const { cookie } = await createOrgWithOwner(deps, { slug: 'menuiserie-durand' })

      expect((await get('/api/demo/session', '')).statusCode).toBe(401)
      expect((await get('/api/demo/session', cookie)).statusCode).toBe(404)
    })
  })

  describe('without a running demo', () => {
    it('answers 404 to a signed-in user who has none, and 401 without a session', async () => {
      const { deps, get, post } = await setup()
      const { cookie } = await createOrgWithOwner(deps, { slug: 'menuiserie-durand' })

      for (const url of ['/api/demo/end', '/api/demo/leave']) {
        const response = await post(url, cookie)
        expect(response.statusCode, url).toBe(404)
        expect(response.json()).toEqual({ error: 'not_found' })
      }
      expect((await get('/api/demo/mails', cookie)).statusCode).toBe(404)
      expect((await get('/api/demo/mails', '')).statusCode).toBe(401)
      expect((await get(`/api/demo/mails/${OWN_MAIL}`, '')).statusCode).toBe(401)
    })
  })

  describe('POST /api/demo/leave', () => {
    it('marks the demo as left, until the next session request', async () => {
      const { start, get, post } = await setup()
      const { body, cookie } = await start()

      // As `navigator.sendBeacon` sends it.
      const left = await post('/api/demo/leave', cookie, { 'content-type': 'text/plain' })

      expect(left.statusCode).toBe(204)
      expect((await instanceOf(body.key)).leftAt).toBeInstanceOf(Date)
      await get('/api/demo/session', cookie)
      expect((await instanceOf(body.key)).leftAt).toBeNull()
    })

    it('keeps a demo used in the workspace alive, however long ago it looked left or idle', async () => {
      const { deps, start, get, post } = await setup()
      const { body, cookie } = await start()
      // The page-close signal fired, e.g. on the way to the showcase site and back.
      await post('/api/demo/leave', cookie, { 'content-type': 'text/plain' })
      // And it looked idle for 3 hours.
      await db
        .update(demoInstance)
        .set({ lastSeenAt: new Date(Date.now() - 3 * 60 * 60 * 1000) })
        .where(eq(demoInstance.key, body.key))

      expect((await get('/api/app/requests', cookie)).statusCode).toBe(200)

      expect((await instanceOf(body.key)).leftAt).toBeNull()
      expect((await instanceOf(body.key)).lastSeenAt.getTime()).toBeGreaterThan(Date.now() - 60_000)
      const later = new Date(Date.now() + 16 * 60 * 1000)
      expect(await sweepInstances({ ...deps, now: () => later })).toBe(0)
      expect((await instanceOf(body.key)).endedAt).toBeNull()
    })

    it('refuses a page of another origin', async () => {
      const { start, post } = await setup()
      const { body, cookie } = await start()

      const response = await post('/api/demo/leave', cookie, { origin: SHOWCASE_ORIGIN })

      expect(response.statusCode).toBe(403)
      expect((await instanceOf(body.key)).leftAt).toBeNull()
    })
  })

  describe('POST /api/demo/end', () => {
    it('destroys the demo and signs the visitor out', async () => {
      const { start, get, post, revalidator } = await setup()
      const { body, cookie } = await start()
      const orgIds = demoSessionSchema
        .parse((await get('/api/demo/session', cookie)).json())
        .organizations.map((org) => org.id)

      const ended = await post('/api/demo/end', cookie)

      expect(ended.statusCode).toBe(204)
      const cleared = [ended.headers['set-cookie'] ?? []].flat()
      expect(cleared.some((value) => /session_token=;.*Max-Age=0/i.test(value))).toBe(true)
      expect((await get('/api/demo/session', cookie)).statusCode).toBe(401)
      for (const id of orgIds) {
        expect(await db.$count(organization, eq(organization.id, id))).toBe(0)
      }
      expect((await instanceOf(body.key)).endedAt).toBeInstanceOf(Date)
      expect(revalidator.calls.flat()).toEqual([
        `site:menuiserie-lambert--${body.key}`,
        `site:morel-paysage--${body.key}`,
      ])
    })

    it('signs the visitor out even when the purge fails, and the sweeper finishes it', async () => {
      class FlakyRevalidator extends RecordingRevalidator {
        failures = 1
        override async revalidate(tags: string[]): Promise<void> {
          if (this.failures-- > 0) throw new Error('web is down')
          await super.revalidate(tags)
        }
      }
      const revalidator = new FlakyRevalidator()
      const { deps, start, get, post } = await setup({ revalidator })
      const { body, cookie } = await start()

      const ended = await post('/api/demo/end', cookie)

      expect(ended.statusCode).toBe(204)
      const cleared = [ended.headers['set-cookie'] ?? []].flat()
      expect(cleared.some((value) => /session_token=;.*Max-Age=0/i.test(value))).toBe(true)
      expect((await get('/api/demo/session', cookie)).statusCode).toBe(401)
      expect(await instanceOf(body.key)).toMatchObject({ purgedAt: null })

      expect(await sweepInstances(deps)).toBe(1)
      expect((await instanceOf(body.key)).purgedAt).toBeInstanceOf(Date)
      expect(revalidator.calls).toHaveLength(1)
    })

    it('refuses a page of another origin', async () => {
      const { start, post } = await setup()
      const { body, cookie } = await start()

      const response = await post('/api/demo/end', cookie, { origin: SHOWCASE_ORIGIN })

      expect(response.statusCode).toBe(403)
      expect((await instanceOf(body.key)).endedAt).toBeNull()
    })
  })

  describe('GET /api/demo/mails', () => {
    it('lists and opens only the mails of the visitor’s demo', async () => {
      const { start, get, mailArchive } = await setup()
      const { body, cookie } = await start()
      const other = await start()
      mailArchive.messages.push(
        mail(OWN_MAIL, `demo-${body.key}`),
        mail(OTHER_MAIL, `demo-${other.body.key}`),
      )

      const list = await get('/api/demo/mails', cookie)
      expect(list.statusCode).toBe(200)
      expect(list.json<{ id: string }[]>().map((message) => message.id)).toEqual([OWN_MAIL])

      const own = await get(`/api/demo/mails/${OWN_MAIL}`, cookie)
      expect(own.statusCode).toBe(200)
      expect(demoMailSchema.parse(own.json())).toMatchObject({
        id: OWN_MAIL,
        html: mail(OWN_MAIL, '').html,
      })

      const foreign = await get(`/api/demo/mails/${OTHER_MAIL}`, cookie)
      expect(foreign.statusCode).toBe(404)
      expect(foreign.json()).toEqual({ error: 'not_found' })
    })

    it('refuses an id Mailpit never gives, such as its "latest" alias', async () => {
      const { start, get } = await setup()
      const { cookie } = await start()

      for (const id of ['latest', '..%2Fsearch', 'a'.repeat(40)]) {
        expect((await get(`/api/demo/mails/${id}`, cookie)).statusCode, id).toBe(400)
      }
    })
  })
})

describe('demo module', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('runs the sweeper while the app runs, when enabled', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { app } = await createTestApp({ env: { ...testEnv(), DEMO_SWEEP_ENABLED: true } })

    await app.ready()
    expect(vi.getTimerCount()).toBe(1)
    await app.close()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not sweep when disabled', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { app } = await createTestApp({ env: { ...testEnv(), DEMO_SWEEP_ENABLED: false } })

    await app.ready()
    expect(vi.getTimerCount()).toBe(0)
  })
})
