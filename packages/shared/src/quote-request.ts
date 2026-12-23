import { z } from 'zod'

import { budgetSchema, contactPreferenceSchema, timeframeSchema } from './enums'
import { emailSchema, phoneSchema, singleLineField, textField } from './fields'

export const MAX_QUOTE_PHOTOS = 5
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024
/** The only photo formats a quote request accepts. */
export const PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export type PhotoMimeType = (typeof PHOTO_MIME_TYPES)[number]

const FORMAT_NAMES: Record<PhotoMimeType, string> = {
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
}

/** `JPG, PNG ou WebP`: a list of accepted formats, as the forms and the error messages name it. */
export function formatNames(types: readonly PhotoMimeType[]): string {
  return new Intl.ListFormat('fr', { type: 'disjunction' }).format(
    types.map((type) => FORMAT_NAMES[type]),
  )
}

const CHOOSE_WORK_TYPE = 'Choisissez un type de travaux.'

/** Step 1. `serviceId` is `null` for "Autre projet"; `workType` keeps the title shown. */
export const quoteWorkStepSchema = z.object({
  /**
   * Resolved server-side within the caller's organization; `workType` is derived from the service
   * on the server when `serviceId` is set.
   */
  serviceId: z.string({ error: CHOOSE_WORK_TYPE }).min(1, { error: CHOOSE_WORK_TYPE }).nullable(),
  workType: singleLineField(1, 80, { tooShort: CHOOSE_WORK_TYPE }),
})

/** Step 2. */
export const quoteDescriptionStepSchema = z.object({
  description: textField(20, 2000, {
    tooShort: 'Décrivez votre projet en 20 caractères au moins.',
  }),
  commune: singleLineField(2, 80, { tooShort: 'Indiquez la commune des travaux.' }),
})

/** Step 4 (step 3 holds the photos, sent as files next to the payload). */
export const quoteBudgetStepSchema = z.object({
  budget: budgetSchema,
})

/** Step 5. */
export const quoteTimeframeStepSchema = z.object({
  timeframe: timeframeSchema,
  timeframeDependsOnOtherWork: z.boolean({
    error: "Indiquez si la date dépend d'un autre chantier.",
  }),
})

/** Step 6. */
export const quoteContactStepSchema = z.object({
  name: singleLineField(2, 80, { tooShort: 'Indiquez votre nom.' }),
  email: emailSchema,
  phone: phoneSchema,
  contactPreference: contactPreferenceSchema,
})

/** Step 7. */
export const quoteConsentStepSchema = z.object({
  consent: z.literal(true, { error: 'Votre accord est nécessaire pour envoyer la demande.' }),
})

/** The whole request, sent once at step 7 as the `payload` field of a multipart body. */
export const quoteRequestCreateSchema = z.object({
  ...quoteWorkStepSchema.shape,
  ...quoteDescriptionStepSchema.shape,
  ...quoteBudgetStepSchema.shape,
  ...quoteTimeframeStepSchema.shape,
  ...quoteContactStepSchema.shape,
  ...quoteConsentStepSchema.shape,
  /**
   * Honeypot: hidden from people, so only bots fill it. Any value passes validation on purpose:
   * the API answers a filled honeypot with a fake success and stores nothing, so bots learn nothing.
   */
  website: z.string().optional(),
  /** The same for every attempt to send the same request, so that a retry is recorded once. */
  submissionId: z.uuid({ error: 'Identifiant invalide.' }).optional(),
})
export type QuoteRequestCreate = z.infer<typeof quoteRequestCreateSchema>

export const quoteRequestCreatedSchema = z.object({
  reference: z.string(),
})
export type QuoteRequestCreated = z.infer<typeof quoteRequestCreatedSchema>
