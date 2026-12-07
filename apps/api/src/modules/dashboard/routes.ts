import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import {
  type Dashboard,
  type DashboardRange,
  dashboardQuerySchema,
  dashboardSchema,
} from '@etabli/shared/dashboard'
import { apiErrorSchema } from '@etabli/shared/errors'
import { gte } from 'drizzle-orm'
import type { Db } from '../../db/client'
import { quoteRequest } from '../../db/schema'
import { getOrg } from '../../plugins/tenancy'
import { countByStatus, listItems } from '../requests/queries'

const DAY_MS = 24 * 60 * 60 * 1000
const RANGE_DAYS: Record<DashboardRange, number> = { '30d': 30, '90d': 90 }
const RECENT_COUNT = 5

/**
 * The figures of the requests created in the range, and the newest requests whatever their date,
 * so the list is not empty for a business that has had no request lately.
 */
async function loadDashboard(
  db: Db,
  organizationId: string,
  range: DashboardRange,
  now: Date,
): Promise<Dashboard> {
  const since = new Date(now.getTime() - RANGE_DAYS[range] * DAY_MS)
  const [countsByStatus, recent] = await Promise.all([
    countByStatus(db, organizationId, gte(quoteRequest.createdAt, since)),
    listItems(db, organizationId, { limit: RECENT_COUNT }),
  ])
  const decided = countsByStatus.won + countsByStatus.lost
  return {
    range,
    countsByStatus,
    conversionRate: decided === 0 ? null : countsByStatus.won / decided,
    recent,
  }
}

/** `GET /api/app/dashboard?range`, behind `requireActiveOrg` like every route under /api/app. */
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  app.get(
    '/app/dashboard',
    {
      schema: {
        querystring: dashboardQuerySchema,
        response: { 200: dashboardSchema, 400: apiErrorSchema },
      },
    },
    (request) =>
      loadDashboard(app.deps.db, getOrg(request).id, request.query.range, app.deps.now()),
  )
  done()
}

export default routes
