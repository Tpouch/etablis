import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { apiErrorSchema } from '@etabli/shared/errors'
import { projectCreateSchema, projectSchema, projectUpdateSchema } from '@etabli/shared/project'
import { z } from 'zod'
import { getOrg } from '../../plugins/tenancy'
import { siteChanged } from '../../sites/site-changed'
import { createProject, deleteProject, listProjects, loadProject, updateProject } from './queries'

const paramsSchema = z.object({ id: z.string() })

/**
 * "Réalisations" in the workspace, under `/api/app/projects`. The tenancy plugin runs
 * `requireActiveOrg` before each route; every query is scoped to `getOrg(request).id`. Each change
 * drops the cached pages of the showcase site.
 */
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  const { db } = app.deps

  app.get('/app/projects', { schema: { response: { 200: z.array(projectSchema) } } }, (request) =>
    listProjects(db, getOrg(request).id),
  )

  app.post(
    '/app/projects',
    {
      schema: {
        body: projectCreateSchema,
        response: {
          201: projectSchema,
          400: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const orgId = getOrg(request).id
      const id = await createProject(db, orgId, request.body)
      await siteChanged(request)
      return reply.code(201).send(await loadProject(db, orgId, id))
    },
  )

  app.patch(
    '/app/projects/:id',
    {
      schema: {
        params: paramsSchema,
        body: projectUpdateSchema,
        response: { 200: projectSchema, 400: apiErrorSchema, 404: apiErrorSchema },
      },
    },
    async (request) => {
      const orgId = getOrg(request).id
      const { id } = request.params
      await updateProject(db, orgId, id, request.body)
      await siteChanged(request)
      return loadProject(db, orgId, id)
    },
  )

  app.delete(
    '/app/projects/:id',
    { schema: { params: paramsSchema, response: { 204: z.null(), 404: apiErrorSchema } } },
    async (request, reply) => {
      await siteChanged(request, await deleteProject(db, getOrg(request).id, request.params.id))
      return reply.code(204).send(null)
    },
  )
  done()
}

export default routes
