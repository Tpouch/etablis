import type { SiteEdit, SiteSettingsUpdate } from '@etabli/shared/site'
import { asc, eq } from 'drizzle-orm'
import type { Db } from '../../db/client'
import { lockOrganization } from '../../db/lock-organization'
import { organization, service, siteSettings } from '../../db/schema'
import { notFound } from '../../refusal'
import { urlOf } from '../../sites/load-site-view'

// Every query below is scoped to one organization. Each function throws a 404 `Refusal` when the
// organization has no site.

/** What "Mon site" edits: the settings and every service, hidden ones included. */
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
