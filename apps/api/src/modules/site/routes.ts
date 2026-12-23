import { randomUUID } from 'node:crypto'
import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { apiErrorSchema } from '@etabli/shared/errors'
import {
  servicesUpdateSchema,
  siteEditSchema,
  siteHeroPhotoSchema,
  siteLogoSchema,
  siteSettingsUpdateSchema,
} from '@etabli/shared/site'
import type { FastifyRequest } from 'fastify'
import { z } from 'zod'
import { getOrg } from '../../plugins/tenancy'
import { siteChanged } from '../../sites/site-changed'
import { type ProcessedImage, processImage, processLogo } from '../../storage/images'
import { hashedName, publicKey, publicUrl } from '../../storage/keys'
import { storeImage } from '../../storage/store-image'
import {
  readImageUpload,
  UPLOAD_ERRORS,
  UPLOAD_RATE_LIMIT,
} from '../../multipart/read-image-upload'
import {
  loadSiteEdit,
  replaceServices,
  setSiteImage,
  type SiteImage,
  updateSiteSettings,
} from './queries'

/**
 * "Mon site" in the workspace, under `/api/app/site`. The tenancy plugin runs `requireActiveOrg`
 * before each route; every query is scoped to `getOrg(request).id`. Each change drops the cached
 * pages of the showcase site.
 */
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  const { db, storage } = app.deps

  /** Stores a new image of the site in place of the current one, and returns its URL. */
  const replaceImage = async (
    request: FastifyRequest,
    column: SiteImage,
    stem: string,
    image: ProcessedImage,
  ): Promise<string> => {
    const orgId = getOrg(request).id
    // The random part keeps the key new even when the same image is sent again.
    const key = publicKey(orgId, 'site', hashedName(`${stem}-${randomUUID()}`, image.bytes))
    const oldKey = await storeImage(
      storage,
      key,
      image,
      () => setSiteImage(db, orgId, column, key),
      request.log,
    )
    await siteChanged(request, [oldKey])
    return publicUrl(key)
  }

  const removeImage = async (request: FastifyRequest, column: SiteImage): Promise<void> => {
    await siteChanged(request, [await setSiteImage(db, getOrg(request).id, column, null)])
  }

  app.get(
    '/app/site',
    { schema: { response: { 200: siteEditSchema, 404: apiErrorSchema } } },
    (request) => loadSiteEdit(db, getOrg(request).id),
  )

  app.put(
    '/app/site',
    {
      schema: {
        body: siteSettingsUpdateSchema,
        response: { 200: siteEditSchema, 400: apiErrorSchema, 404: apiErrorSchema },
      },
    },
    async (request) => {
      const orgId = getOrg(request).id
      await updateSiteSettings(db, orgId, request.body)
      await siteChanged(request)
      return loadSiteEdit(db, orgId)
    },
  )

  app.put(
    '/app/site/services',
    {
      schema: {
        body: servicesUpdateSchema,
        response: { 200: siteEditSchema, 400: apiErrorSchema, 404: apiErrorSchema },
      },
    },
    async (request) => {
      const orgId = getOrg(request).id
      await siteChanged(request, await replaceServices(db, orgId, request.body))
      return loadSiteEdit(db, orgId)
    },
  )

  app.post(
    '/app/site/logo',
    {
      schema: {
        // Multipart: one `logo` file.
        consumes: ['multipart/form-data'],
        response: { 200: siteLogoSchema, ...UPLOAD_ERRORS },
      },
      config: { rateLimit: UPLOAD_RATE_LIMIT },
    },
    async (request) => {
      const { image } = await readImageUpload(request, 'logo', processLogo)
      return { logoUrl: await replaceImage(request, 'logoKey', 'logo', image) }
    },
  )

  app.delete(
    '/app/site/logo',
    { schema: { response: { 204: z.null(), 404: apiErrorSchema } } },
    async (request, reply) => {
      await removeImage(request, 'logoKey')
      return reply.code(204).send(null)
    },
  )

  app.post(
    '/app/site/hero-photo',
    {
      schema: {
        // Multipart: one `photo` file.
        consumes: ['multipart/form-data'],
        response: { 200: siteHeroPhotoSchema, ...UPLOAD_ERRORS },
      },
      config: { rateLimit: UPLOAD_RATE_LIMIT },
    },
    async (request) => {
      const { image } = await readImageUpload(request, 'photo', processImage)
      return { heroPhotoUrl: await replaceImage(request, 'heroPhotoKey', 'hero', image) }
    },
  )

  app.delete(
    '/app/site/hero-photo',
    { schema: { response: { 204: z.null(), 404: apiErrorSchema } } },
    async (request, reply) => {
      await removeImage(request, 'heroPhotoKey')
      return reply.code(204).send(null)
    },
  )
  done()
}

export default routes
