import { readFile } from 'node:fs/promises'
import type { QuoteRequestCreate } from '@etabli/shared/quote-request'
import { formatReference } from '@etabli/shared/reference'
import { eq, sql } from 'drizzle-orm'
import sharp from 'sharp'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestApp } from '../../test/app'
import { insertOrganization } from '../../test/auth'
import { getTestDb, truncateAll } from '../../test/db'
import { InMemoryStorage, RecordingMailer } from '../../test/fakes'
import {
  demoInstance,
  organization,
  quoteRequest,
  quoteRequestPhoto,
  quoteRequestStatusHistory,
  service,
} from '../db/schema'
import type { AppDeps, Mailer } from '../deps'
import { UnsupportedImageError } from '../storage/images'
import {
  createQuoteRequest,
  decoyReference,
  UnknownServiceError,
  validateQuoteRequest,
} from './create-quote-request'

const db = getTestDb()
const NOW = new Date('2026-06-15T10:00:00Z')
const fakeJpg = await readFile(new URL('../../test/fixtures/fake.jpg', import.meta.url))
let jpeg: Buffer

const input: QuoteRequestCreate = {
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

const log = { error: vi.fn() }

async function setup(overrides: Partial<AppDeps> = {}) {
  const storage = new InMemoryStorage()
  const mailer = new RecordingMailer()
  const { deps } = await createTestApp({ storage, mailer, now: () => NOW, ...overrides })
  return { deps, storage, mailer }
}

async function businessOrg(slug: string) {
  const id = await insertOrganization(db, { slug, name: `Atelier ${slug}` })
  return { id, demoInstanceId: null, name: `Atelier ${slug}`, email: `contact@${slug}.example` }
}

beforeAll(async () => {
  jpeg = await sharp({ create: { width: 8, height: 6, channels: 3, background: '#a3341f' } })
    .jpeg()
    .toBuffer()
})

beforeEach(async () => {
  await truncateAll(db)
  log.error.mockClear()
})

describe('createQuoteRequest', () => {
  it('stores a new request with its first history row', async () => {
    const { deps } = await setup()
    const org = await businessOrg('atelier-a')

    const { id, reference } = await createQuoteRequest(deps, org, input, [], log)

    expect(reference).toBe('DEV-2026-0001')
    const [row] = await db.select().from(quoteRequest).where(eq(quoteRequest.id, id))
    expect(row).toMatchObject({
      organizationId: org.id,
      reference,
      serviceId: null,
      workType: 'Autre projet',
      commune: 'Seynod (74600)',
      timeframeDepends: false,
      name: 'Claire Martin',
      status: 'new',
      consentAt: NOW,
      createdAt: NOW,
      readAt: null,
    })
    const history = await db
      .select()
      .from(quoteRequestStatusHistory)
      .where(eq(quoteRequestStatusHistory.quoteRequestId, id))
    expect(history).toEqual([
      expect.objectContaining({
        organizationId: org.id,
        previousStatus: null,
        newStatus: 'new',
        authorId: null,
      }),
    ])
  })

  it('numbers concurrent requests of one organization one after the other', async () => {
    const { deps } = await setup()
    const org = await businessOrg('atelier-a')

    // Enough at once that, without the lock, two of them read the same last number.
    const created = await Promise.all(
      Array.from({ length: 8 }, () => createQuoteRequest(deps, org, input, [], log)),
    )

    expect(created.map(({ reference }) => reference).sort()).toEqual(
      Array.from({ length: 8 }, (_, index) => formatReference(2026, index + 1)),
    )
  })

  it('keeps one sequence per organization and per year', async () => {
    const { deps } = await setup()
    const a = await businessOrg('atelier-a')
    const b = await businessOrg('atelier-b')
    const { deps: lastYear } = await setup({ now: () => new Date('2025-12-31T10:00:00Z') })

    await createQuoteRequest(lastYear, a, input, [], log)
    await createQuoteRequest(deps, a, input, [], log)
    await createQuoteRequest(deps, a, input, [], log)

    expect((await createQuoteRequest(deps, b, input, [], log)).reference).toBe('DEV-2026-0001')
    expect((await createQuoteRequest(deps, a, input, [], log)).reference).toBe('DEV-2026-0003')
  })

  it('follows the calendar of Paris at the turn of the year', async () => {
    // 00:30 on 1 January in Paris.
    const { deps } = await setup({ now: () => new Date('2026-12-31T23:30:00Z') })
    const org = await businessOrg('atelier-a')

    expect((await createQuoteRequest(deps, org, input, [], log)).reference).toBe('DEV-2027-0001')
  })

  it('stores the photos as WebP under the private prefix of the request', async () => {
    const { deps, storage } = await setup()
    const org = await businessOrg('atelier-a')

    const { id } = await createQuoteRequest(deps, org, input, [jpeg, jpeg], log)

    const photos = await db
      .select()
      .from(quoteRequestPhoto)
      .where(eq(quoteRequestPhoto.quoteRequestId, id))
    expect(photos).toHaveLength(2)
    for (const photo of photos) {
      expect(photo.organizationId).toBe(org.id)
      expect(photo.mime).toBe('image/webp')
      expect(photo.storageKey).toMatch(
        new RegExp(String.raw`^orgs/${org.id}/private/requests/${id}/[12]-[0-9a-f]{12}\.webp$`),
      )
      const file = await storage.get(photo.storageKey)
      expect(file?.mime).toBe('image/webp')
      expect(photo.sizeBytes).toBe(file?.bytes.length)
    }
  })

  it('refuses a file that is not an image and stores nothing', async () => {
    const { deps, storage, mailer } = await setup()
    const org = await businessOrg('atelier-a')

    await expect(createQuoteRequest(deps, org, input, [jpeg, fakeJpg], log)).rejects.toThrow(
      UnsupportedImageError,
    )

    expect(await db.$count(quoteRequest)).toBe(0)
    expect(storage.files.size).toBe(0)
    expect(mailer.sent).toHaveLength(0)
  })

  it('removes the stored photos when the request cannot be saved', async () => {
    const { deps, storage } = await setup()
    const org = { ...(await businessOrg('atelier-a')), id: 'missing-organization' }

    await expect(createQuoteRequest(deps, org, input, [jpeg], log)).rejects.toThrow()

    expect(storage.files.size).toBe(0)
  })

  it('reports why the request was not saved even if its photos cannot be removed', async () => {
    const { deps, storage } = await setup()
    const org = { ...(await businessOrg('atelier-a')), id: 'missing-organization' }
    const cleanup = new Error('disk unplugged')
    vi.spyOn(storage, 'deletePrefix').mockRejectedValue(cleanup)

    await expect(createQuoteRequest(deps, org, input, [jpeg], log)).rejects.not.toBe(cleanup)

    expect(log.error).toHaveBeenCalledWith(
      expect.objectContaining({ err: cleanup }),
      expect.any(String),
    )
  })

  it('records a request sent again once, and mails it once', async () => {
    const { deps, storage, mailer } = await setup()
    const org = await businessOrg('atelier-a')
    const submission = { ...input, submissionId: '3f0c6f0e-8a57-4a39-9d43-0a4b7c1f2d11' }

    const first = await createQuoteRequest(deps, org, submission, [jpeg], log)
    const again = await createQuoteRequest(deps, org, submission, [jpeg], log)

    expect(again).toEqual(first)
    expect(await db.$count(quoteRequest)).toBe(1)
    expect(storage.files.size).toBe(1)
    expect(mailer.sent).toHaveLength(2)
  })

  it('never takes the request of another business for a retry', async () => {
    const { deps } = await setup()
    const submission = { ...input, submissionId: '3f0c6f0e-8a57-4a39-9d43-0a4b7c1f2d11' }

    const a = await createQuoteRequest(deps, await businessOrg('atelier-a'), submission, [], log)
    const b = await createQuoteRequest(deps, await businessOrg('atelier-b'), submission, [], log)

    expect(b.id).not.toBe(a.id)
    expect(await db.$count(quoteRequest)).toBe(2)
  })

  it('takes the work type from the service, read within the organization', async () => {
    const { deps } = await setup()
    const a = await businessOrg('atelier-a')
    const b = await businessOrg('atelier-b')
    const [ownService, foreignService, hiddenService] = await db
      .insert(service)
      .values([
        { organizationId: a.id, title: 'Cuisines', description: '', position: 0 },
        { organizationId: b.id, title: 'Terrasses', description: '', position: 0 },
        { organizationId: a.id, title: 'Parquets', description: '', position: 1, visible: false },
      ])
      .returning()

    const { id } = await createQuoteRequest(
      deps,
      a,
      { ...input, serviceId: ownService?.id ?? '', workType: 'Titre envoyé par le client' },
      [],
      log,
    )
    const [row] = await db.select().from(quoteRequest).where(eq(quoteRequest.id, id))
    expect(row).toMatchObject({ serviceId: ownService?.id, workType: 'Cuisines' })

    for (const serviceId of [foreignService?.id, hiddenService?.id, 'nope']) {
      await expect(
        createQuoteRequest(deps, a, { ...input, serviceId: serviceId ?? '' }, [], log),
      ).rejects.toThrow(UnknownServiceError)
    }
    expect(await db.$count(quoteRequest)).toBe(1)
  })

  it('waits for a service being removed, then refuses the request', async () => {
    const { deps } = await setup()
    const org = await businessOrg('atelier-a')
    const [own] = await db
      .insert(service)
      .values({ organizationId: org.id, title: 'Cuisines', description: '', position: 0 })
      .returning()
    let outcome: Promise<unknown> = Promise.resolve()

    await db.transaction(async (tx) => {
      await tx.delete(service).where(eq(service.organizationId, org.id))
      outcome = createQuoteRequest(
        deps,
        org,
        { ...input, serviceId: own?.id ?? null },
        [],
        log,
      ).catch((error: unknown) => error)
      // Commit the removal only once the request waits for it.
      await vi.waitFor(async () => {
        const { rows } = await db.execute(
          sql`select 1 from pg_stat_activity
              where datname = current_database() and wait_event_type = 'Lock'`,
        )
        expect(rows).toHaveLength(1)
      })
    })

    expect(await outcome).toBeInstanceOf(UnknownServiceError)
    expect(await db.$count(quoteRequest)).toBe(0)
  })

  it('mails the customer and the business', async () => {
    const { deps, mailer } = await setup()
    const org = await businessOrg('atelier-a')

    const { reference } = await createQuoteRequest(deps, org, input, [], log)

    expect(mailer.sent.map((mail) => [mail.to, mail.replyTo])).toEqual([
      ['claire.martin@mail.example', undefined],
      ['contact@atelier-a.example', 'claire.martin@mail.example'],
    ])
    for (const mail of mailer.sent) expect(mail.subject).toContain(reference)
  })

  it('sends the mails of a demo organization to its mailbox, masked', async () => {
    const { deps, mailer } = await setup()
    const org = await businessOrg('atelier-a')
    const [instance] = await db
      .insert(demoInstance)
      .values({ key: 'abc234', expiresAt: new Date(NOW.getTime() + 72 * 3600_000) })
      .returning()
    const demoInstanceId = instance?.id ?? ''
    await db.update(organization).set({ demoInstanceId }).where(eq(organization.id, org.id))

    await createQuoteRequest(deps, { ...org, demoInstanceId }, input, [], log)

    expect(mailer.sent).toHaveLength(2)
    for (const mail of mailer.sent) {
      expect(mail.to).toBe('demo-abc234@demo.etabli.invalid')
      expect(mail.tags).toEqual(['demo-abc234'])
      const serialized = JSON.stringify(mail)
      for (const raw of ['Claire Martin', 'claire.martin@mail.example', '06 39 98 12 34']) {
        expect(serialized).not.toContain(raw)
      }
    }
  })

  it('keeps the request when a mail fails, and logs the failure', async () => {
    const failing: Mailer = { send: () => Promise.reject(new Error('SMTP down')) }
    const { deps } = await setup({ mailer: failing })
    const org = await businessOrg('atelier-a')

    const { reference } = await createQuoteRequest(deps, org, input, [], log)

    expect(reference).toBe('DEV-2026-0001')
    expect(await db.$count(quoteRequest)).toBe(1)
    expect(log.error).toHaveBeenCalled()
  })
})

describe('validateQuoteRequest', () => {
  it('checks the service and the photos without storing anything', async () => {
    const { deps, storage } = await setup()
    const org = await businessOrg('atelier-a')

    const valid = await validateQuoteRequest(deps, org.id, input, [jpeg])

    expect(valid.workType).toBe('Autre projet')
    expect(valid.images.map((image) => image.mime)).toEqual(['image/webp'])
    await expect(
      validateQuoteRequest(deps, org.id, { ...input, serviceId: 'nope' }, []),
    ).rejects.toThrow(UnknownServiceError)
    await expect(validateQuoteRequest(deps, org.id, input, [fakeJpg])).rejects.toThrow(
      UnsupportedImageError,
    )
    expect(storage.files.size).toBe(0)
    expect(await db.$count(quoteRequest)).toBe(0)
  })
})

describe('decoyReference', () => {
  it('looks like a reference of the current year in Paris, with a random sequence', () => {
    const references = Array.from({ length: 50 }, () => decoyReference(NOW))

    for (const reference of references) expect(reference).toMatch(/^DEV-2026-\d{4}$/)
    expect(new Set(references).size).toBeGreaterThan(1)
    expect(decoyReference(new Date('2026-12-31T23:30:00Z'))).toMatch(/^DEV-2027-\d{4}$/)
  })
})
