import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TEMPLATE_SLUGS } from '@etabli/shared/demo'
import { canTransition } from '@etabli/shared/status'
import { quoteRequestCreateSchema } from '@etabli/shared/quote-request'
import { projectCreateSchema } from '@etabli/shared/project'
import { siteEditSchema } from '@etabli/shared/site'
import { slugSchema } from '@etabli/shared/slug'
import { asc, count, eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  organization,
  project,
  projectPhoto,
  quoteRequest,
  quoteRequestNote,
  quoteRequestPhoto,
  quoteRequestStatusHistory,
  service,
  siteSettings,
} from '../src/db/schema'
import { publicUrl } from '../src/storage/keys'
import { getTestDb, truncateAll } from '../test/db'
import { InMemoryStorage } from '../test/fakes'
import {
  LAMBERT_ORG_ID,
  MOREL_ORG_ID,
  SEED_EPOCH,
  seedMissingTemplates,
  seedTemplates,
  TEMPLATES,
} from './seed'
import type { TemplateBusiness } from './data/template'

const db = getTestDb()
const storage = new InMemoryStorage()
const photosDir = fileURLToPath(new URL('photos', import.meta.url))
const seed = (templates?: readonly TemplateBusiness[]) =>
  seedTemplates({ db, storage }, { photosDir, templates })

const tables = {
  organization,
  siteSettings,
  service,
  project,
  projectPhoto,
  quoteRequest,
  quoteRequestPhoto,
  quoteRequestNote,
  quoteRequestStatusHistory,
}

/** Every row of every seeded table, in a stable order. */
async function snapshot() {
  const rows: Record<string, string[]> = {}
  for (const [name, table] of Object.entries(tables)) {
    rows[name] = (await db.select().from(table))
      .map((row) => JSON.stringify(row))
      .sort((a, b) => a.localeCompare(b))
  }
  return rows
}

/** Every stored file with its bytes, by key. */
function storedFiles() {
  return new Map([...storage.files].map(([key, file]) => [key, { ...file }]))
}

async function referencedKeys(): Promise<string[]> {
  const keys = [
    ...(await db.select({ key: siteSettings.heroPhotoKey }).from(siteSettings)),
    ...(await db.select({ key: service.photoKey }).from(service)),
    ...(await db.select({ key: projectPhoto.storageKey }).from(projectPhoto)),
    ...(await db.select({ key: quoteRequestPhoto.storageKey }).from(quoteRequestPhoto)),
  ].flatMap(({ key }) => (key ? [key] : []))
  return [...new Set(keys)].sort((a, b) => a.localeCompare(b))
}

function lambertTemplate(): TemplateBusiness {
  const lambert = TEMPLATES.find((template) => template.slug === 'menuiserie-lambert')
  if (!lambert) throw new Error('Missing Lambert')
  return structuredClone(lambert)
}

async function lambertHeroKey(): Promise<string | null | undefined> {
  const [settings] = await db
    .select({ key: siteSettings.heroPhotoKey })
    .from(siteSettings)
    .where(eq(siteSettings.organizationId, LAMBERT_ORG_ID))
  return settings?.key
}

beforeAll(async () => {
  await truncateAll(db)
  await seed()
}, 60_000)

describe('TEMPLATES', () => {
  it('holds one business for each shared template slug, in the same order', () => {
    expect(TEMPLATES.map((template) => template.slug)).toEqual([...TEMPLATE_SLUGS])
  })
})

describe('seedTemplates', () => {
  it('creates the two template businesses', async () => {
    const orgs = await db.select().from(organization).orderBy(asc(organization.slug))

    expect(orgs.map((org) => org.slug)).toEqual([...TEMPLATE_SLUGS])
    expect(orgs.map((org) => org.id)).toEqual([LAMBERT_ORG_ID, MOREL_ORG_ID])
    expect(orgs.every((org) => org.isTemplate && org.demoInstanceId === null)).toBe(true)
    for (const org of orgs) expect(slugSchema.parse(org.slug)).toBe(org.slug)
    expect(orgs[0]).toMatchObject({ shortName: 'Lambert', trade: 'Menuiserie', city: 'Annecy' })
    expect(orgs[1]).toMatchObject({ shortName: 'Morel', trade: 'Paysagiste', city: 'Chambéry' })
  })

  it('gives each business 7 quote requests and at least 3 published projects', async () => {
    for (const orgId of [LAMBERT_ORG_ID, MOREL_ORG_ID]) {
      const [requests] = await db
        .select({ n: count() })
        .from(quoteRequest)
        .where(eq(quoteRequest.organizationId, orgId))
      const published = await db
        .select()
        .from(project)
        .where(eq(project.organizationId, orgId))
        .then((rows) => rows.filter((row) => row.published))
      expect(requests?.n).toBe(7)
      expect(published.length).toBeGreaterThanOrEqual(3)
    }
    expect(await db.$count(quoteRequest)).toBe(14)
  })

  it('keeps the statuses of the Figma inbox', async () => {
    const rows = await db
      .select()
      .from(quoteRequest)
      .where(eq(quoteRequest.organizationId, LAMBERT_ORG_ID))
      .orderBy(asc(quoteRequest.reference))

    expect(rows.map((row) => [row.reference, row.name, row.status])).toEqual([
      ['DEV-2026-0136', 'Léa Mercier', 'in_progress'],
      ['DEV-2026-0137', 'Hugo Fontaine', 'lost'],
      ['DEV-2026-0138', 'Emma Roux', 'won'],
      ['DEV-2026-0139', 'Lucas Petit', 'quote_sent'],
      ['DEV-2026-0140', 'Sophie Bernard', 'in_progress'],
      ['DEV-2026-0141', 'Thomas Girard', 'new'],
      ['DEV-2026-0142', 'Claire Martin', 'new'],
    ])
    expect(rows.filter((row) => row.readAt === null).map((row) => row.name)).toEqual([
      'Thomas Girard',
      'Claire Martin',
    ])
  })

  it('records a history that ends on each request status, through allowed transitions', async () => {
    const requests = await db.select().from(quoteRequest)
    const history = await db
      .select()
      .from(quoteRequestStatusHistory)
      .orderBy(asc(quoteRequestStatusHistory.createdAt))

    for (const request of requests) {
      const steps = history.filter((step) => step.quoteRequestId === request.id)
      expect(steps[0]).toMatchObject({ previousStatus: null, newStatus: 'new' })
      expect(steps[0]?.createdAt).toEqual(request.createdAt)
      expect(steps.at(-1)?.newStatus).toBe(request.status)
      for (const step of steps.slice(1)) {
        expect(step.previousStatus && canTransition(step.previousStatus, step.newStatus)).toBe(true)
        expect(step.organizationId).toBe(request.organizationId)
      }
    }
  })

  it('stores what each request would have passed the public form with', async () => {
    const requests = await db.select().from(quoteRequest)

    for (const request of requests) {
      const input = {
        ...request,
        timeframeDependsOnOtherWork: request.timeframeDepends,
        consent: true,
        // The seed writes the rows itself: no form sent them.
        submissionId: undefined,
      }
      expect(quoteRequestCreateSchema.safeParse(input).error).toBeUndefined()
      expect(request.email).toMatch(/\.example$/)
      expect(request.consentAt).toEqual(request.createdAt)
    }
  })

  it('seeds sites that the "Mon site" contract accepts', async () => {
    for (const template of TEMPLATES) {
      const [org] = await db.select().from(organization).where(eq(organization.slug, template.slug))
      if (!org) throw new Error(`Missing ${template.slug}`)
      const [settings] = await db
        .select()
        .from(siteSettings)
        .where(eq(siteSettings.organizationId, org.id))
      if (!settings) throw new Error(`Missing settings for ${template.slug}`)
      const services = await db
        .select()
        .from(service)
        .where(eq(service.organizationId, org.id))
        .orderBy(asc(service.position))

      const edit = siteEditSchema.parse({
        settings: {
          ...settings,
          profile: { name: org.name, shortName: org.shortName, trade: org.trade, city: org.city },
          logoUrl: null,
          heroPhotoUrl: settings.heroPhotoKey && publicUrl(settings.heroPhotoKey),
        },
        services: services.map((row) => ({
          ...row,
          photoUrl: row.photoKey && publicUrl(row.photoKey),
        })),
      })
      expect(edit.services.map((row) => row.title)).toEqual(
        template.services.map((row) => row.title),
      )
    }
  })

  it('seeds projects that the project contract accepts, with the before/after staircase', async () => {
    const projects = await db.select().from(project)
    for (const row of projects) expect(projectCreateSchema.parse(row).title).toBe(row.title)

    const photos = await db.select().from(projectPhoto)
    const staircase = projects.find((row) => row.title === 'Escalier rénové en frêne')
    expect(
      photos
        .filter((photo) => photo.projectId === staircase?.id)
        .sort((a, b) => a.position - b.position)
        .map((photo) => photo.role),
    ).toEqual(['before', 'after'])
  })

  it('stores every referenced file as a WebP under its organization', async () => {
    const keys = await referencedKeys()

    expect(keys.length).toBeGreaterThan(10)
    for (const key of keys) {
      const file = await storage.get(key)
      expect(file?.mime, key).toBe('image/webp')
    }
    expect([...storage.files.keys()].sort((a, b) => a.localeCompare(b))).toEqual(keys)
  })

  it('names files after their content: a new version never overwrites a file in use', async () => {
    const keys = await referencedKeys()

    for (const key of keys) expect(key).toMatch(/\/[a-z0-9-]+-[0-9a-f]{12}\.webp$/)
  })

  it('keeps request photos private, with their real size', async () => {
    const photos = await db.select().from(quoteRequestPhoto)

    expect(photos).toHaveLength(2)
    for (const photo of photos) {
      expect(photo.storageKey).toMatch(/^orgs\/[^/]+\/private\/requests\//)
      expect(photo.mime).toBe('image/webp')
      expect(photo.sizeBytes).toBe((await storage.get(photo.storageKey))?.bytes.length)
    }
  })

  it('writes the copy without dashes or middle dots used as separators', async () => {
    for (const name of ['lambert', 'morel']) {
      const content = await readFile(new URL(`data/${name}.json`, import.meta.url), 'utf8')
      expect(content).not.toMatch(/[\u2013\u2014\u00B7]/)
    }
  })

  it('dates every request event after the seed epoch, in order', () => {
    for (const request of TEMPLATES.flatMap((template) => template.requests)) {
      const events = [request.receivedAt, ...request.history.map((step) => step.at)]
      expect(request.receivedAt.getTime()).toBeGreaterThanOrEqual(SEED_EPOCH.getTime())
      expect(events).toEqual([...events].sort((a, b) => a.getTime() - b.getTime()))
      for (const note of request.notes) expect(note.at >= request.receivedAt).toBe(true)
    }
  })

  it('is idempotent: a second run leaves the same rows and files', async () => {
    const rows = await snapshot()
    const files = storedFiles()

    await seed()

    expect(await snapshot()).toEqual(rows)
    expect(storedFiles()).toEqual(files)
  })

  it('reads the photos from the folder it is given', async () => {
    const rows = await snapshot()

    await expect(
      seedTemplates({ db, storage }, { photosDir: join(photosDir, 'missing') }),
    ).rejects.toThrow(/ENOENT/)

    expect(await snapshot()).toEqual(rows)
  })

  it('leaves other businesses alone', async () => {
    const other = { id: 'other-org', slug: 'autre-entreprise' }
    await db.insert(organization).values({
      ...other,
      name: 'Autre entreprise',
      shortName: 'Autre',
      trade: 'Plomberie',
      city: 'Lyon',
      createdAt: new Date(),
    })
    await storage.put('orgs/other-org/public/logo.webp', Buffer.from('x'), 'image/webp')

    await seed()

    expect(await db.$count(organization, eq(organization.id, other.id))).toBe(1)
    expect(await storage.get('orgs/other-org/public/logo.webp')).not.toBeNull()
  })

  // Last: these runs change Lambert's hero photo, then seed the real templates back.
  it('keeps the previous rows and files when the transaction fails', async () => {
    const rows = await snapshot()
    const files = storedFiles()
    const broken = lambertTemplate()
    broken.settings.heroPhoto = 'porte.jpg'
    // Only the database checks that a request's service exists: the insert fails in the transaction.
    for (const request of broken.requests) request.serviceKey = 'inconnue'

    await expect(seed([broken])).rejects.toThrow()

    expect(await snapshot()).toEqual(rows)
    for (const [key, file] of files) expect(storage.files.get(key), key).toEqual(file)
  })

  it('deletes the files the new rows no longer reference, once they are committed', async () => {
    const changed = lambertTemplate()
    changed.settings.heroPhoto = 'porte.jpg'
    const oldHero = await lambertHeroKey()

    await seed([changed])

    const newHero = await lambertHeroKey()
    expect(newHero).not.toBe(oldHero)
    expect(newHero && storage.files.has(newHero)).toBe(true)
    expect(oldHero && storage.files.has(oldHero)).toBe(false)

    await seed()
    expect(await lambertHeroKey()).toBe(oldHero)
  })
})

describe('seedMissingTemplates', () => {
  const seedMissing = () => seedMissingTemplates({ db, storage }, { photosDir })

  it('writes every template into an empty database', async () => {
    await truncateAll(db)
    await seed()
    const expected = await snapshot()
    await truncateAll(db)

    expect(await seedMissing()).toEqual(TEMPLATE_SLUGS)
    expect(await snapshot()).toEqual(expected)
  })

  it('adds the missing template, and leaves the other as it is', async () => {
    await seed()
    await db
      .update(organization)
      .set({ name: 'Changed since' })
      .where(eq(organization.id, LAMBERT_ORG_ID))
    await db.delete(organization).where(eq(organization.id, MOREL_ORG_ID))

    expect(await seedMissing()).toEqual(['morel-paysage'])
    const names = await db.select({ name: organization.name }).from(organization)
    expect(names.map(({ name }) => name).sort((a, b) => a.localeCompare(b))).toEqual([
      'Changed since',
      TEMPLATES[1]?.name,
    ])
  })

  it('changes nothing when both are there', async () => {
    await seed()
    const before = await snapshot()

    expect(await seedMissing()).toEqual([])
    expect(await snapshot()).toEqual(before)
  })
})
