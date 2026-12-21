import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { apiErrorSchema } from '@etabli/shared/errors'
import { siteEditSchema, siteSettingsUpdateSchema } from '@etabli/shared/site'
import { getOrg } from '../../plugins/tenancy'
import { revalidateSite } from '../../sites/revalidate-site'
import { loadSiteEdit, updateSiteSettings } from './queries'

/**
 * "Mon site" in the workspace, under `/api/app/site`. The tenancy plugin runs `requireActiveOrg`
 * before each route; every query is scoped to `getOrg(request).id`. Each change drops the cached
 * pages of the showcase site.
 */
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  const { db, revalidator } = app.deps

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
      const org = getOrg(request)
      await updateSiteSettings(db, org.id, request.body)
      await revalidateSite(revalidator, org.slug, request.log)
      return loadSiteEdit(db, org.id)
    },
  )
  done()
}

export default routes
