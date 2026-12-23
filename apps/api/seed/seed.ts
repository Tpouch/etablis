import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { TemplateSlug } from '@etabli/shared/demo'
import { formatReference } from '@etabli/shared/reference'
import { eq, inArray } from 'drizzle-orm'
import type { PgTable, PgInsertValue } from 'drizzle-orm/pg-core'
import { v5 as uuidv5 } from 'uuid'
import type { Tx } from '../src/db/client'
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
import type { AppDeps } from '../src/deps'
import { type ProcessedImage, processImage } from '../src/storage/images'
import { hashedName, privateKey, publicKey } from '../src/storage/keys'
import lambertContent from './data/lambert.json' with { type: 'json' }
import morelContent from './data/morel.json' with { type: 'json' }
import { type TemplateBusiness, templateBusinessSchema } from './data/template'

/** Namespace of the seed's name-based (v5) UUIDs: the same name always gives the same id. */
const NAMESPACE = '6f1d3c52-8a4e-4b7f-9c21-5e0a7b3d9f14'
/** When the templates were created; every seeded date comes after it. */
export const SEED_EPOCH = new Date('2026-11-01T09:00:00Z')
const REFERENCE_YEAR = 2026

/**
 * The template businesses, checked against their schema when loaded: one for each of the shared
 * `TEMPLATE_SLUGS`, in the same order.
 */
export const TEMPLATES: readonly TemplateBusiness[] = [lambertContent, morelContent].map(
  (content) => templateBusinessSchema.parse(content),
)

/** Organization id of a template, stable across runs and databases. */
export const templateOrgId = (slug: TemplateSlug): string => seedId(slug)

export const LAMBERT_ORG_ID = templateOrgId('menuiserie-lambert')
export const MOREL_ORG_ID = templateOrgId('morel-paysage')

export interface SeedOptions {
  /**
   * Folder of the template photos. Given by the caller, because the seed runs both from source
   * (`seed/photos`) and bundled in the API image, where the photos are copied next to the bundle.
   */
  photosDir: string
  templates?: readonly TemplateBusiness[]
}

/**
 * Writes the template businesses, their sites and their inbox. Idempotent: each run replaces the
 * templates (rows and files) with the same content and the same ids, and touches nothing else.
 */
export async function seedTemplates(
  deps: Pick<AppDeps, 'db' | 'storage'>,
  { photosDir, templates = TEMPLATES }: SeedOptions,
): Promise<void> {
  for (const template of templates) await seedTemplate(deps, photosDir, template)
}

/**
 * Writes the templates the database does not have yet, and returns their slugs. Those already
 * there are left as they are.
 */
export async function seedMissingTemplates(
  deps: Pick<AppDeps, 'db' | 'storage'>,
  { photosDir }: Pick<SeedOptions, 'photosDir'>,
): Promise<TemplateSlug[]> {
  const ids = TEMPLATES.map(({ slug }) => templateOrgId(slug))
  const rows = await deps.db
    .select({ id: organization.id })
    .from(organization)
    .where(inArray(organization.id, ids))
  const present = new Set(rows.map(({ id }) => id))
  const missing = TEMPLATES.filter(({ slug }) => !present.has(templateOrgId(slug)))
  await seedTemplates(deps, { photosDir, templates: missing })
  return missing.map(({ slug }) => slug)
}

async function seedTemplate(
  { db, storage }: Pick<AppDeps, 'db' | 'storage'>,
  photosDir: string,
  template: TemplateBusiness,
): Promise<void> {
  const orgId = templateOrgId(template.slug)
  const id = (...parts: (string | number)[]) => seedId(template.slug, ...parts)
  // Every file is named after its content, so new files never overwrite the ones in use.
  const files = new Map<string, ProcessedImage>()
  const store = async (file: string, keyOf: (name: string) => string, stem: string) => {
    const image = await photo(join(photosDir, file))
    const key = keyOf(hashedName(stem, image.bytes))
    files.set(key, image)
    return { key, image }
  }

  const { key: heroPhotoKey } = await store(
    template.settings.heroPhoto,
    (name) => publicKey(orgId, 'site', name),
    'hero',
  )

  const services = await Promise.all(
    template.services.map(async ({ key, photo: file, ...fields }, position) => {
      const serviceId = id('service', key)
      return {
        ...fields,
        id: serviceId,
        organizationId: orgId,
        position,
        photoKey:
          file && (await store(file, (name) => publicKey(orgId, 'services', name), serviceId)).key,
        createdAt: SEED_EPOCH,
      }
    }),
  )

  const projects = template.projects.map((fields, position) => ({
    id: id('project', fields.key),
    title: fields.title,
    category: fields.category,
    city: fields.city,
    year: fields.year,
    description: fields.description,
    published: fields.published,
    organizationId: orgId,
    position,
    createdAt: SEED_EPOCH,
  }))
  const projectPhotos = await Promise.all(
    template.projects.flatMap(({ key, photos }) =>
      photos.map(async ({ file, role }, position) => {
        const projectId = id('project', key)
        return {
          id: id('project', key, 'photo', position),
          organizationId: orgId,
          projectId,
          storageKey: (
            await store(
              file,
              (name) => publicKey(orgId, 'projects', projectId, name),
              String(position),
            )
          ).key,
          position,
          role,
          createdAt: SEED_EPOCH,
        }
      }),
    ),
  )

  const requests = template.requests.map((request) => ({
    id: id('request', request.sequence),
    organizationId: orgId,
    reference: formatReference(REFERENCE_YEAR, request.sequence),
    serviceId: request.serviceKey && id('service', request.serviceKey),
    workType: request.workType,
    description: request.description,
    commune: request.commune,
    budget: request.budget,
    timeframe: request.timeframe,
    timeframeDepends: request.timeframeDepends,
    name: request.name,
    email: request.email,
    phone: request.phone,
    contactPreference: request.contactPreference,
    status: request.history.at(-1)?.status ?? 'new',
    consentAt: request.receivedAt,
    readAt: request.readAt,
    createdAt: request.receivedAt,
  }))
  const history = template.requests.flatMap((request) => {
    const requestId = id('request', request.sequence)
    const steps = [{ status: 'new' as const, at: request.receivedAt }, ...request.history]
    return steps.map((step, index) => ({
      id: id('request', request.sequence, 'history', index),
      organizationId: orgId,
      quoteRequestId: requestId,
      previousStatus: steps[index - 1]?.status ?? null,
      newStatus: step.status,
      authorId: null,
      createdAt: step.at,
    }))
  })
  const notes = template.requests.flatMap((request) =>
    request.notes.map((note, index) => ({
      id: id('request', request.sequence, 'note', index),
      organizationId: orgId,
      quoteRequestId: id('request', request.sequence),
      authorId: null,
      content: note.content,
      createdAt: note.at,
    })),
  )
  const requestPhotos = await Promise.all(
    template.requests.flatMap((request) =>
      request.photos.map(async (file, index) => {
        const requestId = id('request', request.sequence)
        const { key, image } = await store(
          file,
          (name) => privateKey(orgId, 'requests', requestId, name),
          String(index + 1),
        )
        return {
          id: id('request', request.sequence, 'photo', index),
          organizationId: orgId,
          quoteRequestId: requestId,
          storageKey: key,
          sizeBytes: image.bytes.length,
          mime: 'image/webp',
          createdAt: request.receivedAt,
        }
      }),
    ),
  )

  // New files first, next to the old ones: until the commit, the old rows keep reading theirs.
  for (const [key, image] of files) await storage.put(key, image.bytes, image.mime)

  const previousKeys = await db.transaction(async (tx) => {
    const previous = await storageKeys(tx, orgId)
    // Cascades to every row of the template; demo copies are other organizations.
    await tx.delete(organization).where(eq(organization.id, orgId))
    await tx.insert(organization).values({
      id: orgId,
      name: template.name,
      slug: template.slug,
      shortName: template.shortName,
      trade: template.trade,
      city: template.city,
      isTemplate: true,
      createdAt: SEED_EPOCH,
    })
    const { tagline, description, phone, email, address, accent, serviceArea } = template.settings
    await tx.insert(siteSettings).values({
      organizationId: orgId,
      tagline,
      description,
      phone,
      email,
      address,
      accent,
      serviceArea,
      heroPhotoKey,
      createdAt: SEED_EPOCH,
      updatedAt: SEED_EPOCH,
    })
    await insertAll(tx, service, services)
    await insertAll(tx, project, projects)
    await insertAll(tx, projectPhoto, projectPhotos)
    await insertAll(tx, quoteRequest, requests)
    await insertAll(tx, quoteRequestStatusHistory, history)
    await insertAll(tx, quoteRequestNote, notes)
    await insertAll(tx, quoteRequestPhoto, requestPhotos)
    return previous
  })

  // Only once the new rows are committed: a failed run leaves the old rows and their files whole.
  for (const key of previousKeys) if (!files.has(key)) await storage.delete(key)
}

/** Every file an organization's rows point at. */
async function storageKeys(tx: Tx, orgId: string): Promise<string[]> {
  const keys = [
    ...(await tx
      .select({ hero: siteSettings.heroPhotoKey, logo: siteSettings.logoKey })
      .from(siteSettings)
      .where(eq(siteSettings.organizationId, orgId))
      .then((rows) => rows.flatMap(({ hero, logo }) => [hero, logo]))),
    ...(await tx
      .select({ key: service.photoKey })
      .from(service)
      .where(eq(service.organizationId, orgId))
      .then((rows) => rows.map(({ key }) => key))),
    ...(await tx
      .select({ key: projectPhoto.storageKey })
      .from(projectPhoto)
      .where(eq(projectPhoto.organizationId, orgId))
      .then((rows) => rows.map(({ key }) => key))),
    ...(await tx
      .select({ key: quoteRequestPhoto.storageKey })
      .from(quoteRequestPhoto)
      .where(eq(quoteRequestPhoto.organizationId, orgId))
      .then((rows) => rows.map(({ key }) => key))),
  ]
  return keys.filter((key) => key !== null)
}

// Drizzle refuses an insert without rows.
async function insertAll<T extends PgTable>(
  tx: Tx,
  table: T,
  rows: PgInsertValue<T>[],
): Promise<void> {
  if (rows.length > 0) await tx.insert(table).values(rows)
}

function seedId(...parts: (string | number)[]): string {
  return uuidv5(parts.join('/'), NAMESPACE)
}

// Several rows share a photo, and tests seed many times: each file is processed once per process.
const processed = new Map<string, Promise<ProcessedImage>>()

function photo(path: string): Promise<ProcessedImage> {
  let image = processed.get(path)
  if (!image) {
    image = readFile(path).then((bytes) => processImage(bytes))
    processed.set(path, image)
  }
  return image
}
