import type { ServicesUpdate, SiteEdit, SiteSettingsUpdate } from '@etabli/shared/site'
import { and, asc, eq, inArray } from 'drizzle-orm'
import type { Db } from '../../db/client'
import { lockOrganization } from '../../db/lock-organization'
import { organization, service, siteSettings } from '../../db/schema'
import { notFound } from '../../refusal'
import { urlOf } from '../../sites/load-site-view'

// Every query below is scoped to one organization.

/**
 * What "Mon site" edits: the settings and every service, hidden ones included. Throws a 404
 * `Refusal` when the organization has no site, as `updateSiteSettings` does.
 */
export async function loadSiteEdit(db: Db, organizationId: string): Promise<SiteEdit> {
  const [site] = await db
    .select({ org: organization, settings: siteSettings })
    .from(siteSettings)
    .innerJoin(organization, eq(organization.id, siteSettings.organizationId))
    .where(eq(siteSettings.organizationId, organizationId))
  if (!site) throw notFound()
  const services = await db
    .select()
    .from(service)
    .where(eq(service.organizationId, organizationId))
    .orderBy(asc(service.position), asc(service.id))

  const { org, settings } = site
  return {
    settings: {
      profile: { name: org.name, shortName: org.shortName, trade: org.trade, city: org.city },
      tagline: settings.tagline,
      description: settings.description,
      phone: settings.phone,
      email: settings.email,
      address: settings.address,
      accent: settings.accent,
      serviceArea: settings.serviceArea,
      logoUrl: urlOf(settings.logoKey),
      heroPhotoUrl: urlOf(settings.heroPhotoKey),
    },
    services: services.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      bullets: item.bullets,
      visible: item.visible,
      photoUrl: urlOf(item.photoKey),
    })),
  }
}

/** Saves the settings and the business profile together. The slug is the site URL: it stays. */
export async function updateSiteSettings(
  db: Db,
  organizationId: string,
  { profile, ...settings }: SiteSettingsUpdate,
): Promise<void> {
  await db.transaction(async (tx) => {
    await lockOrganization(tx, organizationId)
    const updated = await tx
      .update(siteSettings)
      .set(settings)
      .where(eq(siteSettings.organizationId, organizationId))
      .returning({ id: siteSettings.organizationId })
    if (updated.length === 0) throw notFound()
    await tx.update(organization).set(profile).where(eq(organization.id, organizationId))
  })
}

/**
 * Replaces the services: the given ones are updated or created, in this order, and the others are
 * deleted. Returns the photo keys of the deleted ones. Throws a 404 `Refusal`, changing nothing,
 * for an id that is not one of the organization's services.
 */
export function replaceServices(
  db: Db,
  organizationId: string,
  { services }: ServicesUpdate,
): Promise<(string | null)[]> {
  return db.transaction(async (tx) => {
    await lockOrganization(tx, organizationId)
    const current = await tx
      .select({ id: service.id, photoKey: service.photoKey })
      .from(service)
      .where(eq(service.organizationId, organizationId))
    const currentIds = new Set(current.map(({ id }) => id))
    const keptIds = new Set(services.flatMap(({ id }) => (id === undefined ? [] : [id])))
    if ([...keptIds].some((id) => !currentIds.has(id))) throw notFound()

    const removed = current.filter(({ id }) => !keptIds.has(id))
    const removedIds = removed.map(({ id }) => id)
    await tx
      .delete(service)
      .where(and(eq(service.organizationId, organizationId), inArray(service.id, removedIds)))
    for (const [position, { id, ...fields }] of services.entries()) {
      await (id === undefined
        ? tx.insert(service).values({ ...fields, organizationId, position })
        : tx
            .update(service)
            .set({ ...fields, position })
            .where(and(eq(service.organizationId, organizationId), eq(service.id, id))))
    }
    return removed.map(({ photoKey }) => photoKey)
  })
}

/** The images of `site_settings`, by their key column. */
export type SiteImage = 'logoKey' | 'heroPhotoKey'

/**
 * Points the site at another image, or at none, and returns the key it replaces. Throws a 404
 * `Refusal` when the organization has no site.
 */
export function setSiteImage(
  db: Db,
  organizationId: string,
  image: SiteImage,
  key: string | null,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    await lockOrganization(tx, organizationId)
    const [previous] = await tx
      .select({ key: siteSettings[image] })
      .from(siteSettings)
      .where(eq(siteSettings.organizationId, organizationId))
    if (!previous) throw notFound()
    await tx
      .update(siteSettings)
      .set({ [image]: key })
      .where(eq(siteSettings.organizationId, organizationId))
    return previous.key
  })
}
