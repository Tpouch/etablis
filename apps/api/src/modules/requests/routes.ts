import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { apiErrorSchema } from '@etabli/shared/errors'
import { requestListQuerySchema, requestListSchema } from '@etabli/shared/requests'
import { getOrg } from '../../plugins/tenancy'
import { listRequests } from './queries'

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
  done()
}

export default routes
