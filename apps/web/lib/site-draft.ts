import {
  type ServicesUpdate,
  servicesUpdateSchema,
  type SiteEdit,
  siteSettingsUpdateSchema,
  type SiteSettingsUpdate,
} from '@etabli/shared/site'

/** `key` tells the services apart on the page: a new one has no `id` yet. */
export type ServiceDraft = ServicesUpdate['services'][number] & { key: string }
export type SiteDraft = SiteSettingsUpdate & { services: ServiceDraft[] }

/** What "Mon site" publishes at once: the bodies of its two API routes, side by side. */
export const siteUpdateSchema = siteSettingsUpdateSchema.extend(servicesUpdateSchema.shape)

/** The draft the editor starts from: what the API holds. */
export function toDraft({ settings, services }: SiteEdit): SiteDraft {
  return {
    ...siteSettingsUpdateSchema.parse(settings),
    services: services.map(({ id, title, description, bullets, visible }) => ({
      key: id,
      id,
      title,
      description,
      bullets,
      visible,
    })),
  }
}

/** The draft as it is checked and sent: the blank lines typed among the bullets do not count. */
export function toUpdate(draft: SiteDraft): SiteDraft {
  return {
    ...draft,
    services: draft.services.map((service) => ({
      ...service,
      bullets: service.bullets.filter((bullet) => bullet.trim() !== ''),
    })),
  }
}
