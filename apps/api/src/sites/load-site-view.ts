import type { SiteView } from '@etabli/shared/site'
import { and, asc, eq } from 'drizzle-orm'
import type { Db } from '../db/client'
import { organization, project, projectPhoto, service, siteSettings } from '../db/schema'
import { publicUrl } from '../storage/keys'

/** The URL of a stored public file, `null` without one. */
export const urlOf = (key: string | null): string | null => (key === null ? null : publicUrl(key))

export interface Site {
  org: typeof organization.$inferSelect
  settings: typeof siteSettings.$inferSelect
}

/**
 * The organization behind the showcase site at `slug`, with its site settings. `null` when no
 * organization has that slug, or when it has no site yet. An ended demo instance has no
 * organizations left, so its sites read as unknown too.
 */
export async function findSite(db: Db, slug: string): Promise<Site | null> {
  const [site] = await db
    .select({ org: organization, settings: siteSettings })
    .from(organization)
    .innerJoin(siteSettings, eq(siteSettings.organizationId, organization.id))
    .where(eq(organization.slug, slug))
    .limit(1)
  return site ?? null
}

/**
 * The public view of the showcase site at `slug`: its visible services and published projects, in
 * display order. `null` when `findSite` finds no site.
 */
export async function loadSiteView(db: Db, slug: string): Promise<SiteView | null> {
  const site = await findSite(db, slug)
  if (!site) return null
  const { org, settings } = site

  const [services, projects] = await Promise.all([
    db
      .select()
      .from(service)
      .where(and(eq(service.organizationId, org.id), eq(service.visible, true)))
      .orderBy(asc(service.position), asc(service.id)),
    db.query.project.findMany({
      where: and(eq(project.organizationId, org.id), eq(project.published, true)),
      orderBy: [asc(project.position), asc(project.id)],
      with: {
        photos: {
          // Like every query on business data, scoped by organization.
          where: eq(projectPhoto.organizationId, org.id),
          orderBy: [asc(projectPhoto.position), asc(projectPhoto.id)],
        },
      },
    }),
  ])

  return {
    organization: {
      slug: org.slug,
      name: org.name,
      shortName: org.shortName,
      trade: org.trade,
      city: org.city,
    },
    acceptsRequests: !org.isTemplate,
    settings: {
      tagline: settings.tagline,
      description: settings.description,
      phone: settings.phone,
      email: settings.email,
      address: settings.address,
      accent: settings.accent,
      logoUrl: urlOf(settings.logoKey),
      heroPhotoUrl: urlOf(settings.heroPhotoKey),
      serviceArea: settings.serviceArea,
    },
    services: services.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      bullets: item.bullets,
      photoUrl: urlOf(item.photoKey),
    })),
    projects: projects.map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      city: item.city,
      year: item.year,
      description: item.description,
      photos: item.photos.map((photo) => ({ url: publicUrl(photo.storageKey), role: photo.role })),
    })),
  }
}
