import { z } from 'zod'

import { countsByStatusSchema, requestListItemSchema } from './requests'

export const DASHBOARD_RANGES = ['30d', '90d'] as const
export const dashboardRangeSchema = z.enum(DASHBOARD_RANGES, { error: 'Période inconnue.' })
export type DashboardRange = z.infer<typeof dashboardRangeSchema>

export const dashboardQuerySchema = z.object({
  range: dashboardRangeSchema.default('30d'),
})
export type DashboardQuery = z.infer<typeof dashboardQuerySchema>

/** Figures over the requests created in `range`. */
export const dashboardSchema = z.object({
  range: dashboardRangeSchema,
  received: z.int().min(0),
  countsByStatus: countsByStatusSchema,
  won: z.int().min(0),
  /** `won / (won + lost)`, or `null` when no request is won or lost yet. */
  conversionRate: z.number().min(0).max(1).nullable(),
  /** The 5 newest requests, newest first. */
  recent: z.array(requestListItemSchema).max(5),
})
export type Dashboard = z.infer<typeof dashboardSchema>
