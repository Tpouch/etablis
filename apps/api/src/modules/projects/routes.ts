import { randomUUID } from 'node:crypto'
import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { type PhotoRole, photoRoleSchema } from '@etabli/shared/enums'
import { apiErrorSchema } from '@etabli/shared/errors'
import { projectCreateSchema, projectSchema, projectUpdateSchema } from '@etabli/shared/project'
import { z } from 'zod'
import { getOrg } from '../../plugins/tenancy'
import { invalidRequest } from '../../refusal'
import { siteChanged } from '../../sites/site-changed'
import { processImage } from '../../storage/images'
import { hashedName, publicKey } from '../../storage/keys'
import { storeImage } from '../../storage/store-image'
import {
  readImageUpload,
  UPLOAD_ERRORS,
  UPLOAD_RATE_LIMIT,
} from '../../multipart/read-image-upload'
import {
  addProjectPhoto,
  createProject,
  deleteProject,
  deleteProjectPhoto,
  listProjects,
  loadProject,
  updateProject,
} from './queries'

const paramsSchema = z.object({ id: z.string() })
const photoParamsSchema = paramsSchema.extend({ photoId: z.string() })

/**
 * "Réalisations" in the workspace, under `/api/app/projects`. The tenancy plugin runs
 * `requireActiveOrg` before each route; every query is scoped to `getOrg(request).id`. Each change
 * drops the cached pages of the showcase site.
 */
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  const { db, storage } = app.deps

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

  app.post(
    '/app/projects/:id/photos',
    {
      schema: {
        // Multipart: one `photo` file and an optional `role` field, `before` or `after`.
        consumes: ['multipart/form-data'],
        params: paramsSchema,
        response: { 200: projectSchema, ...UPLOAD_ERRORS, 409: apiErrorSchema },
      },
      config: { rateLimit: UPLOAD_RATE_LIMIT },
    },
    async (request) => {
      const orgId = getOrg(request).id
      const projectId = request.params.id
      // Checked again when the photo is saved; here, it spares reading the image for nothing.
      await loadProject(db, orgId, projectId)
      const { image, fields } = await readImageUpload(request, 'photo', processImage)
      const role = parseRole(fields.get('role'))

      const id = randomUUID()
      const storageKey = publicKey(orgId, 'projects', projectId, hashedName(id, image.bytes))
      await storeImage(
        storage,
        storageKey,
        image,
        () => addProjectPhoto(db, orgId, projectId, { id, storageKey, role }),
        request.log,
      )
      await siteChanged(request)
      return loadProject(db, orgId, projectId)
    },
  )

  app.delete(
    '/app/projects/:id/photos/:photoId',
    {
      schema: {
        params: photoParamsSchema,
        response: { 200: projectSchema, 404: apiErrorSchema },
      },
    },
    async (request) => {
      const orgId = getOrg(request).id
      const { id, photoId } = request.params
      await siteChanged(request, [await deleteProjectPhoto(db, orgId, id, photoId)])
      return loadProject(db, orgId, id)
    },
  )
  done()
}

/** The `role` field of the form; missing or empty means neither. */
function parseRole(value: string | undefined): PhotoRole | null {
  if (!value) return null
  const role = photoRoleSchema.safeParse(value)
  if (role.success) return role.data
  throw invalidRequest(role.error.issues.map(({ message }) => ({ path: ['role'], message })))
}

export default routes
