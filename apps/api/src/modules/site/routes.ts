import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { apiErrorSchema } from '@etabli/shared/errors'
import { servicesUpdateSchema, siteEditSchema, siteSettingsUpdateSchema } from '@etabli/shared/site'
import { getOrg } from '../../plugins/tenancy'
import { siteChanged } from '../../sites/site-changed'
import { loadSiteEdit, replaceServices, updateSiteSettings } from './queries'

/**
 * "Mon site" in the workspace, under `/api/app/site`. The tenancy plugin runs `requireActiveOrg`
 * before each route; every query is scoped to `getOrg(request).id`. Each change drops the cached
 * pages of the showcase site.
 */
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  const { db } = app.deps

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
  done()
}

export default routes
