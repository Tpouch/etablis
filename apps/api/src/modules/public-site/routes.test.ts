import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { apiErrorSchema } from '@etabli/shared/errors'
import {
  MAX_PHOTO_BYTES,
  type QuoteRequestCreate,
  quoteRequestCreatedSchema,
} from '@etabli/shared/quote-request'
import { siteViewSchema } from '@etabli/shared/site'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'
import { LAMBERT_ORG_ID, seedTemplates } from '../../../seed/seed'
import { createTestApp } from '../../../test/app'
import { createOrgWithOwner } from '../../../test/auth'
import { getTestDb, truncateAll } from '../../../test/db'
import { InMemoryStorage, RecordingMailer } from '../../../test/fakes'
import {
  demoInstance,
  organization,
  quoteRequest,
  quoteRequestPhoto,
  service,
  siteSettings,
} from '../../db/schema'

const db = getTestDb()
const photosDir = fileURLToPath(new URL('../../../seed/photos', import.meta.url))
const fakeJpg = await readFile(new URL('../../../test/fixtures/fake.jpg', import.meta.url))
let jpeg: Buffer
let slugCount = 0

const payload: QuoteRequestCreate = {
  serviceId: null,
  workType: 'Autre projet',
  description: 'Remplacer les volets battants de la maison par des volets en mélèze.',
  commune: 'Seynod (74600)',
  budget: '2k_5k',
  timeframe: 'within_month',
  timeframeDependsOnOtherWork: false,
  name: 'Claire Martin',
  email: 'claire.martin@mail.example',
  phone: '06 39 98 12 34',
  contactPreference: 'phone',
  consent: true,
}

/** The multipart body the quote form sends. */
function form(body: unknown, photos: Buffer[] = []): FormData {
  const data = new FormData()
  data.append('payload', JSON.stringify(body))
  photos.forEach((bytes, index) => {
    data.append(
      'photos',
      new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' }),
      `${String(index)}.jpg`,
    )
  })
  return data
}

/** A fresh app (and rate limiter), with a business site that takes requests. */
async function setup() {
  const mailer = new RecordingMailer()
  const storage = new InMemoryStorage()
  const { app, deps } = await createTestApp({ mailer, storage })
  slugCount += 1
  const slug = `atelier-${String(slugCount)}`
  const { orgId } = await createOrgWithOwner(deps, { slug, name: 'Atelier Test' })
  await db.insert(siteSettings).values({
    organizationId: orgId,
    tagline: 'Menuiserie',
    description: 'Une menuiserie de test.',
    phone: '04 50 00 00 00',
    email: `contact@${slug}.example`,
    address: '1 rue du Test, 74000 Annecy',
  })
  const post = (data: FormData, target = slug, remoteAddress = '203.0.113.7') =>
    app.inject({
      method: 'POST',
      url: `/api/public/sites/${target}/quote-requests`,
      // The quote form posts from the showcase subdomain.
      headers: { origin: `http://${target}.localhost:3000` },
      payload: data,
      remoteAddress,
    })
  const requestsOf = (id: string) => db.$count(quoteRequest, eq(quoteRequest.organizationId, id))
  return { app, mailer, storage, slug, orgId, post, requestsOf }
}

function errorOf(response: { json: () => unknown }) {
  return apiErrorSchema.parse(response.json())
}

function referenceOf(response: { json: () => unknown }) {
  return quoteRequestCreatedSchema.strict().parse(response.json()).reference
}

beforeAll(async () => {
  await truncateAll(db)
  await seedTemplates({ db, storage: new InMemoryStorage() }, { photosDir })
  jpeg = await sharp({ create: { width: 8, height: 6, channels: 3, background: '#2747d6' } })
    .jpeg()
    .toBuffer()
}, 60_000)

describe('GET /api/public/sites/:slug', () => {
  it('serves the public view of a site', async () => {
    const { app } = await setup()

    const response = await app.inject({
      method: 'GET',
      url: '/api/public/sites/menuiserie-lambert',
    })

    expect(response.statusCode).toBe(200)
    const view = siteViewSchema.parse(response.json())
    expect(view.organization.slug).toBe('menuiserie-lambert')
    expect(view.acceptsRequests).toBe(false)
  })

  it('answers 404 for an unknown site', async () => {
    const { app } = await setup()

    const response = await app.inject({ method: 'GET', url: '/api/public/sites/nope' })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: 'site_not_found' })
  })

  describe('rate limit', () => {
    // The test app trusts the loopback proxy (`TRUST_PROXY` default).
    const PROXY = '127.0.0.1'
    interface Read {
      remoteAddress: string
      forwardedFor?: string
      method?: 'GET' | 'HEAD'
    }
    const read = (app: FastifyInstance, { remoteAddress, forwardedFor, method = 'GET' }: Read) =>
      app.inject({
        method,
        url: '/api/public/sites/nope',
        remoteAddress,
        headers: forwardedFor === undefined ? {} : { 'x-forwarded-for': forwardedFor },
      })

    it.each(['GET', 'HEAD'] as const)(
      'answers 429 past 120 %s reads a minute from one address without X-Forwarded-For',
      async (method) => {
        const { app } = await setup()

        for (let attempt = 0; attempt < 120; attempt += 1) {
          expect((await read(app, { remoteAddress: '203.0.113.9', method })).statusCode).toBe(404)
        }

        expect((await read(app, { remoteAddress: '203.0.113.9', method })).statusCode).toBe(429)
        expect((await read(app, { remoteAddress: '198.51.100.9', method })).statusCode).toBe(404)
      },
    )

    it('ignores an X-Forwarded-For sent by an untrusted address', async () => {
      const { app } = await setup()
      const spoofed = (attempt: number) => ({
        remoteAddress: '203.0.113.9',
        forwardedFor: `198.51.100.${String(attempt)}`,
      })

      for (let attempt = 0; attempt < 120; attempt += 1) {
        expect((await read(app, spoofed(attempt))).statusCode).toBe(404)
      }

      expect((await read(app, spoofed(120))).statusCode).toBe(429)
    })

    // HEAD: the web proxy's existence check, which relays the visitor's address.
    it.each(['GET', 'HEAD'] as const)(
      'counts a %s forwarded by a trusted proxy by the visitor’s address, never exempt',
      async (method) => {
        const { app } = await setup()
        const visitor = { remoteAddress: PROXY, forwardedFor: '203.0.113.9', method }

        for (let attempt = 0; attempt < 120; attempt += 1) {
          expect((await read(app, visitor)).statusCode).toBe(404)
        }

        expect((await read(app, visitor)).statusCode).toBe(429)
        expect((await read(app, { ...visitor, forwardedFor: '198.51.100.9' })).statusCode).toBe(404)
      },
    )

    it.each(['GET', 'HEAD'] as const)(
      'never limits the web server’s own %s reads, from a trusted proxy without X-Forwarded-For',
      async (method) => {
        const { app } = await setup()

        for (let attempt = 0; attempt < 121; attempt += 1) {
          expect((await read(app, { remoteAddress: PROXY, method })).statusCode).toBe(404)
        }
      },
    )
  })
})

describe('POST /api/public/sites/:slug/quote-requests', () => {
  it('records a request with its photos and mails it', async () => {
    const { post, orgId, mailer, requestsOf, slug } = await setup()

    const response = await post(form(payload, [jpeg, jpeg]))

    expect(response.statusCode).toBe(201)
    expect(referenceOf(response)).toMatch(/^DEV-\d{4}-0001$/)
    expect(await requestsOf(orgId)).toBe(1)
    expect(mailer.sent.map((mail) => mail.to)).toEqual([
      'claire.martin@mail.example',
      `contact@${slug}.example`,
    ])
  })

  it('refuses a 6th photo with 413 and records nothing', async () => {
    const { post, orgId, requestsOf } = await setup()

    const response = await post(
      form(
        payload,
        Array.from({ length: 6 }, () => jpeg),
      ),
    )

    expect(response.statusCode).toBe(413)
    expect(errorOf(response).error).toBe('too_many_photos')
    expect(await requestsOf(orgId)).toBe(0)
  })

  it('refuses a photo over the size limit with 413', async () => {
    const { post, orgId, requestsOf } = await setup()

    const response = await post(form(payload, [Buffer.alloc(MAX_PHOTO_BYTES + 1)]))

    expect(response.statusCode).toBe(413)
    expect(errorOf(response).error).toBe('photo_too_large')
    expect(errorOf(response).message).toContain('Mo')
    expect(await requestsOf(orgId)).toBe(0)
  })

  it('refuses a file that is not an image with 415 and records nothing', async () => {
    const { post, orgId, requestsOf, mailer } = await setup()

    const response = await post(form(payload, [jpeg, fakeJpg]))

    expect(response.statusCode).toBe(415)
    expect(errorOf(response).error).toBe('unsupported_photo')
    expect(errorOf(response).message).toContain('Format non pris en charge')
    expect(await requestsOf(orgId)).toBe(0)
    expect(mailer.sent).toHaveLength(0)
  })

  it('answers 400 with the issues of an invalid payload', async () => {
    const { post, orgId, requestsOf } = await setup()

    const missingConsent = await post(form({ ...payload, consent: false, phone: '12' }))
    const garbled = new FormData()
    garbled.append('payload', '{nope')
    const unreadable = await post(garbled)

    expect(missingConsent.statusCode).toBe(400)
    const { error, issues } = errorOf(missingConsent)
    expect(error).toBe('invalid_request')
    expect(issues?.map((issue) => issue.path)).toEqual(
      expect.arrayContaining([['phone'], ['consent']]),
    )
    expect(unreadable.statusCode).toBe(400)
    expect(errorOf(unreadable).issues?.[0]?.path).toEqual(['payload'])
    expect(await requestsOf(orgId)).toBe(0)
  })

  it("answers 400 for a service of another organization, and uses the own service's title", async () => {
    const { post, orgId, requestsOf } = await setup()
    const [own] = await db
      .insert(service)
      .values({ organizationId: orgId, title: 'Cuisines', description: '', position: 0 })
      .returning()
    const [foreign] = await db
      .select({ id: service.id })
      .from(service)
      .where(eq(service.organizationId, LAMBERT_ORG_ID))
      .limit(1)

    const refused = await post(form({ ...payload, serviceId: foreign?.id }))
    const accepted = await post(form({ ...payload, serviceId: own?.id, workType: 'Autre' }))

    expect(refused.statusCode).toBe(400)
    expect(errorOf(refused).issues?.[0]?.path).toEqual(['serviceId'])
    expect(accepted.statusCode).toBe(201)
    const rows = await db.select().from(quoteRequest).where(eq(quoteRequest.organizationId, orgId))
    expect(rows.map((row) => row.workType)).toEqual(['Cuisines'])
    expect(await requestsOf(orgId)).toBe(1)
  })

  it('answers 400 when the service is removed while the request is sent, and keeps no photo', async () => {
    const { post, orgId, requestsOf, storage, mailer } = await setup()
    const [own] = await db
      .insert(service)
      .values({ organizationId: orgId, title: 'Cuisines', description: '', position: 0 })
      .returning()
    // The photos are stored once the request is checked, just before it is saved.
    const put = storage.put.bind(storage)
    storage.put = async (key, bytes, mime) => {
      await put(key, bytes, mime)
      await db.delete(service).where(eq(service.organizationId, orgId))
    }

    const response = await post(form({ ...payload, serviceId: own?.id }, [jpeg]))

    expect(response.statusCode).toBe(400)
    expect(errorOf(response)).toMatchObject({
      error: 'invalid_request',
      issues: [{ path: ['serviceId'] }],
    })
    expect(await requestsOf(orgId)).toBe(0)
    expect(storage.files.size).toBe(0)
    expect(mailer.sent).toHaveLength(0)
  })

  it('answers a valid request with a filled honeypot with a decoy, and records and sends nothing', async () => {
    const { post, orgId, requestsOf, mailer, storage } = await setup()
    const bot = { ...payload, website: 'https://spam.example' }

    const response = await post(form(bot, [jpeg]))

    expect(response.statusCode).toBe(201)
    expect(referenceOf(response)).toMatch(/^DEV-\d{4}-\d{4}$/)
    expect(await requestsOf(orgId)).toBe(0)
    expect(mailer.sent).toHaveLength(0)
    expect(storage.files.size).toBe(0)
    // The decoy reads nothing: the next real request still opens the sequence.
    expect(referenceOf(await post(form(payload)))).toMatch(/-0001$/)
  })

  it('refuses an invalid request with a filled honeypot like anyone else', async () => {
    const { post } = await setup()
    const bot = { ...payload, website: 'x' }

    const badService = await post(form({ ...bot, serviceId: 'nope' }))
    const badPhoto = await post(form(bot, [fakeJpg]))
    const badPayload = await post(form({ ...bot, consent: false }))

    expect(badService.statusCode).toBe(400)
    expect(errorOf(badService).issues?.[0]?.path).toEqual(['serviceId'])
    expect(badPhoto.statusCode).toBe(415)
    expect(badPayload.statusCode).toBe(400)
  })

  it('answers 413 to too many fields, too many parts or a payload over the field limit', async () => {
    const { post, orgId, requestsOf } = await setup()
    const fields = form(payload)
    for (let index = 0; index < 10; index += 1) fields.append(`extra${String(index)}`, 'x')
    const parts = form(
      payload,
      Array.from({ length: 5 }, () => jpeg),
    )
    for (let index = 0; index < 10; index += 1) parts.append(`extra${String(index)}`, 'x')
    const long = form({ ...payload, description: 'a'.repeat(70 * 1024) })

    const tooManyFields = await post(fields)
    const tooManyParts = await post(parts)
    const truncated = await post(long)

    expect(tooManyFields.statusCode).toBe(413)
    expect(errorOf(tooManyFields).error).toBe('too_many_fields')
    expect(tooManyParts.statusCode).toBe(413)
    expect(errorOf(tooManyParts).error).toBe('too_many_parts')
    expect(truncated.statusCode).toBe(413)
    expect(errorOf(truncated)).toMatchObject({ error: 'payload_too_large' })
    for (const response of [tooManyFields, tooManyParts, truncated]) {
      expect(errorOf(response).message).toBeTruthy()
    }
    expect(await requestsOf(orgId)).toBe(0)
  })

  it('answers 413 to a body cut short, as a proxy that truncated it would leave it', async () => {
    const { app, slug, orgId, requestsOf } = await setup()
    const encoded = new Response(form(payload, [jpeg]))
    const body = Buffer.from(await encoded.arrayBuffer())

    const response = await app.inject({
      method: 'POST',
      url: `/api/public/sites/${slug}/quote-requests`,
      headers: {
        origin: `http://${slug}.localhost:3000`,
        'content-type': encoded.headers.get('content-type') ?? '',
      },
      payload: body.subarray(0, body.length - 100),
    })

    expect(response.statusCode).toBe(413)
    expect(errorOf(response)).toMatchObject({ error: 'payload_too_large' })
    expect(errorOf(response).message).toBeTruthy()
    expect(await requestsOf(orgId)).toBe(0)
  })

  it('answers 415 to a body that is not multipart', async () => {
    const { app, slug, orgId, requestsOf } = await setup()

    const json = await app.inject({
      method: 'POST',
      url: `/api/public/sites/${slug}/quote-requests`,
      payload,
    })
    const text = await app.inject({
      method: 'POST',
      url: `/api/public/sites/${slug}/quote-requests`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify(payload),
    })

    for (const response of [json, text]) {
      expect(response.statusCode).toBe(415)
      expect(errorOf(response).error).toBe('unsupported_media_type')
    }
    expect(await requestsOf(orgId)).toBe(0)
  })

  it('drains a file sent under another name without storing it', async () => {
    const { post, storage, orgId } = await setup()
    const data = form(payload, [jpeg])
    data.append('attachment', new Blob([new Uint8Array(fakeJpg)]), 'notes.html')

    const response = await post(data)

    expect(response.statusCode).toBe(201)
    const [row] = await db.select().from(quoteRequest).where(eq(quoteRequest.organizationId, orgId))
    expect(
      await db.$count(quoteRequestPhoto, eq(quoteRequestPhoto.quoteRequestId, row?.id ?? '')),
    ).toBe(1)
    expect(storage.files.size).toBe(1)
  })

  it('answers 409 on a template site and records nothing', async () => {
    const { post, requestsOf, mailer } = await setup()
    const before = await requestsOf(LAMBERT_ORG_ID)

    const response = await post(form(payload), 'menuiserie-lambert')

    expect(response.statusCode).toBe(409)
    expect(errorOf(response).error).toBe('template_site')
    expect(await requestsOf(LAMBERT_ORG_ID)).toBe(before)
    expect(mailer.sent).toHaveLength(0)
  })

  it('answers 404 for an unknown site', async () => {
    const { post } = await setup()

    const response = await post(form(payload), 'nope')

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: 'site_not_found' })
  })

  it('answers 429 to the 6th post from one address within 10 minutes', async () => {
    const { post } = await setup()
    const spam = form({ ...payload, website: 'x' })

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await post(spam)).statusCode).toBe(201)
    }
    const blocked = await post(spam)
    const otherAddress = await post(spam, undefined, '198.51.100.4')

    expect(blocked.statusCode).toBe(429)
    expect(errorOf(blocked).error).toBe('too_many_requests')
    expect(otherAddress.statusCode).toBe(201)
  })

  it('counts the IPv6 addresses of one /64 together', async () => {
    const { post } = await setup()
    const spam = form({ ...payload, website: 'x' })

    for (let host = 1; host <= 5; host += 1) {
      expect((await post(spam, undefined, `2001:db8:0:1::${String(host)}`)).statusCode).toBe(201)
    }

    expect((await post(spam, undefined, '2001:db8:0:1:ffff::6')).statusCode).toBe(429)
    expect((await post(spam, undefined, '2001:db8:0:2::1')).statusCode).toBe(201)
  })

  it('sends the mails of a demo organization to its tagged mailbox only', async () => {
    const { post, orgId, mailer } = await setup()
    const [instance] = await db
      .insert(demoInstance)
      .values({ key: 'xyz567', expiresAt: new Date(Date.now() + 3600_000) })
      .returning()
    await db
      .update(organization)
      .set({ demoInstanceId: instance?.id ?? null })
      .where(eq(organization.id, orgId))

    const response = await post(form(payload))

    expect(response.statusCode).toBe(201)
    expect(mailer.sent).toHaveLength(2)
    for (const mail of mailer.sent) {
      expect(mail.to).toBe('demo-xyz567@demo.etabli.invalid')
      expect(mail.tags).toEqual(['demo-xyz567'])
      expect(mail.replyTo).toBeUndefined()
      expect(JSON.stringify(mail)).not.toContain('Claire Martin')
    }
  })
})
