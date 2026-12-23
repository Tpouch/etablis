import { z } from 'zod'

import { accentSchema, photoRoleSchema, serviceAreaBandSchema } from './enums'
import { emailSchema, phoneSchema, singleLineField, textField } from './fields'
import { publicFileUrlSchema } from './files'
import type { PhotoMimeType } from './quote-request'

export const MAX_SERVICES = 12
export const MAX_SERVICE_BULLETS = 6
export const MAX_SERVICE_AREA_COMMUNES = 60
/**
 * The only logo formats: no JPEG, since a logo needs transparency, and never SVG, which can carry
 * scripts.
 */
export const LOGO_MIME_TYPES = [
  'image/png',
  'image/webp',
] as const satisfies readonly PhotoMimeType[]

export const serviceAreaSchema = z.object({
  communes: z
    .array(
      z.object({
        name: singleLineField(2, 80),
        band: serviceAreaBandSchema,
      }),
    )
    .max(MAX_SERVICE_AREA_COMMUNES, {
      error: `Saisissez ${String(MAX_SERVICE_AREA_COMMUNES)} communes au plus.`,
    }),
})
export type ServiceArea = z.infer<typeof serviceAreaSchema>

/**
 * The business profile shown in the site header, footer and legal notice. The slug is not part of
 * it: it is the site URL, so it never changes.
 */
export const organizationProfileSchema = z.object({
  name: singleLineField(2, 80),
  /** The giant word of the showcase hero. */
  shortName: singleLineField(1, 12),
  trade: singleLineField(2, 60),
  city: singleLineField(2, 80),
})
export type OrganizationProfile = z.infer<typeof organizationProfileSchema>

/** The site settings a business edits on "Mon site". Files (logo, hero photo) have their own routes. */
export const siteSettingsUpdateSchema = z.object({
  profile: organizationProfileSchema,
  tagline: textField(1, 120),
  description: textField(1, 300),
  phone: phoneSchema,
  email: emailSchema,
  address: textField(1, 200),
  accent: accentSchema,
  serviceArea: serviceAreaSchema,
})
export type SiteSettingsUpdate = z.infer<typeof siteSettingsUpdateSchema>

const serviceFieldsSchema = z.object({
  title: singleLineField(2, 80),
  description: textField(0, 500),
  bullets: z.array(textField(1, 120)).max(MAX_SERVICE_BULLETS, {
    error: `Saisissez ${String(MAX_SERVICE_BULLETS)} points au plus.`,
  }),
  visible: z.boolean(),
})

function hasUniqueIds(services: { id?: string }[]): boolean {
  const ids = services.flatMap((service) => (service.id === undefined ? [] : [service.id]))
  return new Set(ids).size === ids.length
}

/**
 * Full replacement of a business's services; the array order is the display order.
 * A service without `id` is created; an existing service missing from the array is deleted.
 */
export const servicesUpdateSchema = z.object({
  services: z
    .array(
      serviceFieldsSchema.extend({
        /** Resolved server-side within the caller's organization. */
        id: z.string().min(1).optional(),
      }),
    )
    .max(MAX_SERVICES, { error: `Saisissez ${String(MAX_SERVICES)} prestations au plus.` })
    .refine(hasUniqueIds, { error: 'Une même prestation apparaît deux fois.' }),
})
export type ServicesUpdate = z.infer<typeof servicesUpdateSchema>

/**
 * What "Mon site" loads: the editable settings and every service, hidden ones included.
 * The file URLs are read-only here: the logo and the hero photo have their own upload routes.
 */
export const siteEditSchema = z.object({
  settings: siteSettingsUpdateSchema.extend({
    logoUrl: publicFileUrlSchema.nullable(),
    heroPhotoUrl: publicFileUrlSchema.nullable(),
  }),
  services: z.array(
    serviceFieldsSchema.extend({ id: z.string(), photoUrl: publicFileUrlSchema.nullable() }),
  ),
})
export type SiteEdit = z.infer<typeof siteEditSchema>

export const siteLogoSchema = z.object({ logoUrl: publicFileUrlSchema })
export type SiteLogo = z.infer<typeof siteLogoSchema>

export const siteHeroPhotoSchema = z.object({ heroPhotoUrl: publicFileUrlSchema })
export type SiteHeroPhoto = z.infer<typeof siteHeroPhotoSchema>

/** Public view of a showcase site: visible services and published projects only, in order. */
export const siteViewSchema = z.object({
  organization: z.object({
    slug: z.string(),
    name: z.string(),
    shortName: z.string(),
    trade: z.string(),
    city: z.string(),
  }),
  /** `false` on template sites: their quote form invites the visitor to launch a demo instead. */
  acceptsRequests: z.boolean(),
  settings: z.object({
    tagline: z.string(),
    description: z.string(),
    phone: z.string(),
    email: z.string(),
    address: z.string(),
    accent: accentSchema,
    logoUrl: publicFileUrlSchema.nullable(),
    heroPhotoUrl: publicFileUrlSchema.nullable(),
    serviceArea: serviceAreaSchema,
  }),
  services: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      bullets: z.array(z.string()),
      photoUrl: publicFileUrlSchema.nullable(),
    }),
  ),
  projects: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      category: z.string(),
      city: z.string(),
      year: z.int(),
      description: z.string(),
      photos: z.array(z.object({ url: publicFileUrlSchema, role: photoRoleSchema.nullable() })),
    }),
  ),
})
export type SiteView = z.infer<typeof siteViewSchema>
