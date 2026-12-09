import { TEMPLATE_SLUGS } from '@etabli/shared/demo'
import { photoRoleSchema, quoteStatusSchema } from '@etabli/shared/enums'
import { projectCreateSchema } from '@etabli/shared/project'
import {
  MAX_QUOTE_PHOTOS,
  quoteBudgetStepSchema,
  quoteContactStepSchema,
  quoteDescriptionStepSchema,
  quoteTimeframeStepSchema,
  quoteWorkStepSchema,
} from '@etabli/shared/quote-request'
import {
  MAX_SERVICES,
  organizationProfileSchema,
  servicesUpdateSchema,
  siteSettingsUpdateSchema,
} from '@etabli/shared/site'
import { z } from 'zod'

const date = z.iso.datetime().transform((value) => new Date(value))
/** Names the rows of one business: they derive the seeded ids. */
const key = z.string().regex(/^[a-z0-9-]+$/)
/** A file of `seed/photos/`, never a path. */
const photoFile = z.string().regex(/^[a-z0-9-]+\.jpg$/)

/** A service as "Mon site" edits it; the seed gives it its id. */
const serviceFields = servicesUpdateSchema.shape.services.element.omit({ id: true })

/**
 * A seeded business, written as content in `<name>.json`: rows get their ids from these keys, so
 * every run of the seed produces the same data. Photos are file names in `seed/photos/`.
 *
 * The businesses are fictional: phone numbers use ranges reserved for fiction and every email
 * address ends in `.example`. Lambert keeps a hidden service and an unpublished project, so the
 * public site can be checked to leave them out; its staircase before/after pair shows two similar
 * staircases, captioned neutrally rather than claimed as the same one.
 */
export const templateBusinessSchema = organizationProfileSchema.extend({
  slug: z.enum(TEMPLATE_SLUGS),
  settings: siteSettingsUpdateSchema.omit({ profile: true }).extend({ heroPhoto: photoFile }),
  services: z.array(serviceFields.extend({ key, photo: photoFile.nullable() })).max(MAX_SERVICES),
  projects: z.array(
    projectCreateSchema.extend({
      key,
      photos: z.array(z.object({ file: photoFile, role: photoRoleSchema.nullable() })),
    }),
  ),
  requests: z.array(
    z.object({
      /** The reference is `DEV-2026-<sequence>`. */
      sequence: z.int().min(1),
      /** `null` for "Autre projet". */
      serviceKey: key.nullable(),
      /** The title shown when the request was sent, kept as typed even if the service is renamed. */
      workType: quoteWorkStepSchema.shape.workType,
      ...quoteDescriptionStepSchema.shape,
      ...quoteBudgetStepSchema.shape,
      timeframe: quoteTimeframeStepSchema.shape.timeframe,
      timeframeDepends: quoteTimeframeStepSchema.shape.timeframeDependsOnOtherWork,
      ...quoteContactStepSchema.shape,
      receivedAt: date,
      /** `null` while unread. */
      readAt: date.nullable(),
      /** Status changes after the initial `new`, in order. */
      history: z.array(z.object({ status: quoteStatusSchema, at: date })),
      notes: z.array(z.object({ content: z.string().trim().min(1), at: date })),
      photos: z.array(photoFile).max(MAX_QUOTE_PHOTOS),
    }),
  ),
})

export type TemplateBusiness = z.infer<typeof templateBusinessSchema>
