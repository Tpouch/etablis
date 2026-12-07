import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { apiErrorSchema } from '@etabli/shared/errors'
import {
  requestDetailSchema,
  requestListQuerySchema,
  requestListSchema,
} from '@etabli/shared/requests'
import { z } from 'zod'
import { getOrg } from '../../plugins/tenancy'
import { listRequests, loadRequestDetail, markRequestRead } from './queries'

const requestParamsSchema = z.object({ id: z.string() })
const NOT_FOUND = { error: 'not_found' } as const

/**
 * The inbox of the workspace, under `/api/app/requests`. The tenancy plugin runs
 * `requireActiveOrg` before each route; every query is scoped to `getOrg(request).id`.
 */
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  app.get(
    '/app/requests',
    {
      schema: {
        querystring: requestListQuerySchema,
        response: { 200: requestListSchema, 400: apiErrorSchema },
      },
    },
    (request) => listRequests(app.deps.db, getOrg(request).id, request.query),
  )

  app.get(
    '/app/requests/:id',
    {
      schema: {
        params: requestParamsSchema,
        response: { 200: requestDetailSchema, 404: apiErrorSchema },
      },
    },
    async (request, reply) => {
      const { db, now } = app.deps
      const orgId = getOrg(request).id
      await markRequestRead(db, orgId, request.params.id, now())
      const detail = await loadRequestDetail(db, orgId, request.params.id)
      return detail ?? reply.code(404).send(NOT_FOUND)
    },
  )
  done()
}

export default routes
