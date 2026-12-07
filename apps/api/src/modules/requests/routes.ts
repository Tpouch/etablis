import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { apiErrorSchema } from '@etabli/shared/errors'
import {
  noteCreateSchema,
  requestDetailSchema,
  requestListQuerySchema,
  requestListSchema,
  statusChangeSchema,
} from '@etabli/shared/requests'
import { z } from 'zod'
import { getOrg, getUser } from '../../plugins/tenancy'
import {
  addRequestNote,
  changeRequestStatus,
  listRequests,
  loadRequestDetail,
  markRequestRead,
} from './queries'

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

  app.patch(
    '/app/requests/:id/status',
    {
      schema: {
        params: requestParamsSchema,
        body: statusChangeSchema,
        response: {
          200: requestDetailSchema,
          400: apiErrorSchema,
          404: apiErrorSchema,
          422: apiErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { db } = app.deps
      const orgId = getOrg(request).id
      const result = await changeRequestStatus(db, orgId, request.params.id, {
        status: request.body.status,
        authorId: getUser(request).id,
      })
      if (result === 'not_found') return reply.code(404).send(NOT_FOUND)
      if (result === 'invalid_transition') {
        return reply.code(422).send({ error: 'invalid_transition' })
      }
      const detail = await loadRequestDetail(db, orgId, request.params.id)
      return detail ?? reply.code(404).send(NOT_FOUND)
    },
  )

  app.post(
    '/app/requests/:id/notes',
    {
      schema: {
        params: requestParamsSchema,
        body: noteCreateSchema,
        response: { 201: requestDetailSchema, 400: apiErrorSchema, 404: apiErrorSchema },
      },
    },
    async (request, reply) => {
      const { db } = app.deps
      const orgId = getOrg(request).id
      const added = await addRequestNote(db, orgId, request.params.id, {
        authorId: getUser(request).id,
        content: request.body.content,
      })
      const detail = added ? await loadRequestDetail(db, orgId, request.params.id) : null
      if (!detail) return reply.code(404).send(NOT_FOUND)
      return reply.code(201).send(detail)
    },
  )
  done()
}

export default routes
