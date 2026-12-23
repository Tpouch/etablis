import { z } from 'zod'

import { budgetSchema, contactPreferenceSchema, quoteStatusSchema, timeframeSchema } from './enums'
import { textField } from './fields'

export const REQUESTS_PAGE_SIZE = 20

const INVALID_PAGE = 'Numéro de page invalide.'

/** Query string of the inbox: `?status&q&page`. */
export const requestListQuerySchema = z.object({
  status: quoteStatusSchema.optional(),
  /** Matches name, reference, commune or work type, case-insensitive. */
  q: z.string().trim().max(80, { error: 'Saisissez au plus 80 caractères.' }).optional(),
  page: z.coerce
    .number({ error: INVALID_PAGE })
    .int({ error: INVALID_PAGE })
    .min(1, { error: INVALID_PAGE })
    .default(1),
})
export type RequestListQuery = z.infer<typeof requestListQuerySchema>

/** Number of requests per status; every status is present. */
export const countsByStatusSchema = z.record(quoteStatusSchema, z.int().min(0))
export type CountsByStatus = z.infer<typeof countsByStatusSchema>

export const requestListItemSchema = z.object({
  id: z.string(),
  reference: z.string(),
  workType: z.string(),
  commune: z.string(),
  name: z.string(),
  status: quoteStatusSchema,
  createdAt: z.iso.datetime(),
  unread: z.boolean(),
  photoCount: z.int().min(0),
})
export type RequestListItem = z.infer<typeof requestListItemSchema>

export const requestListSchema = z.object({
  items: z.array(requestListItemSchema),
  /** Total matching the filters, across all pages. */
  total: z.int().min(0),
  /** Counts for the status tabs, ignoring the status filter. */
  countsByStatus: countsByStatusSchema,
  /** Requests of the business never opened yet, ignoring every filter. */
  unreadCount: z.int().min(0),
})
export type RequestList = z.infer<typeof requestListSchema>

export const requestDetailSchema = requestListItemSchema.extend({
  description: z.string(),
  budget: budgetSchema,
  timeframe: timeframeSchema,
  timeframeDependsOnOtherWork: z.boolean(),
  email: z.string(),
  phone: z.string(),
  contactPreference: contactPreferenceSchema,
  consentAt: z.iso.datetime(),
  photos: z.array(z.object({ id: z.string(), url: z.string() })),
  notes: z.array(
    z.object({
      id: z.string(),
      /** `null` once the author's account is deleted: the note stays, `author_id` is set to null. */
      authorName: z.string().nullable(),
      content: z.string(),
      createdAt: z.iso.datetime(),
    }),
  ),
  history: z.array(
    z.object({
      id: z.string(),
      previousStatus: quoteStatusSchema.nullable(),
      newStatus: quoteStatusSchema,
      /** `null` when the change was not made by a person, such as the creation of the request. */
      authorName: z.string().nullable(),
      createdAt: z.iso.datetime(),
    }),
  ),
})
export type RequestDetail = z.infer<typeof requestDetailSchema>

export const statusChangeSchema = z.object({
  status: quoteStatusSchema,
})
export type StatusChange = z.infer<typeof statusChangeSchema>

export const noteCreateSchema = z.object({
  content: textField(1, 2000, { tooShort: "Écrivez une note avant de l'ajouter." }),
})
export type NoteCreate = z.infer<typeof noteCreateSchema>
