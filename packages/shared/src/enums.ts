import { z } from 'zod'

export const QUOTE_STATUSES = ['new', 'in_progress', 'quote_sent', 'won', 'lost'] as const
export const quoteStatusSchema = z.enum(QUOTE_STATUSES, { error: 'Statut inconnu.' })
export type QuoteStatus = z.infer<typeof quoteStatusSchema>

export const BUDGETS = ['lt_2k', '2k_5k', '5k_10k', 'gt_10k', 'unknown'] as const
export const budgetSchema = z.enum(BUDGETS, { error: 'Choisissez un budget.' })
export type Budget = z.infer<typeof budgetSchema>

export const TIMEFRAMES = ['asap', 'within_month', 'within_3_months', 'no_date'] as const
export const timeframeSchema = z.enum(TIMEFRAMES, { error: 'Choisissez un délai.' })
export type Timeframe = z.infer<typeof timeframeSchema>

export const ACCENTS = ['cordeau', 'sapin', 'brique', 'ardoise', 'chantier'] as const
export const accentSchema = z.enum(ACCENTS, { error: 'Choisissez une des couleurs proposées.' })
export type Accent = z.infer<typeof accentSchema>

export const CONTACT_PREFERENCES = ['phone', 'email', 'any'] as const
export const contactPreferenceSchema = z.enum(CONTACT_PREFERENCES, {
  error: 'Choisissez comment vous préférez être contacté.',
})
export type ContactPreference = z.infer<typeof contactPreferenceSchema>

/** Role of a project photo in a before/after pair; `null` in the data model means neither. */
export const PHOTO_ROLES = ['before', 'after'] as const
export const photoRoleSchema = z.enum(PHOTO_ROLES, { error: 'Choisissez avant ou après.' })
export type PhotoRole = z.infer<typeof photoRoleSchema>

/** Distance band of a commune in a service area: under 15 km, or 15 to 30 km. */
export const SERVICE_AREA_BANDS = ['lt15', '15to30'] as const
export const serviceAreaBandSchema = z.enum(SERVICE_AREA_BANDS, {
  error: 'Choisissez une distance.',
})
export type ServiceAreaBand = z.infer<typeof serviceAreaBandSchema>
