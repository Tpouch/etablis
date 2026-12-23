import { STATUS_CODES } from 'node:http'
import cookie from '@fastify/cookie'
import helmet from '@fastify/helmet'
import multipart from '@fastify/multipart'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from '@fastify/type-provider-zod'
import type { ApiIssue } from '@etabli/shared/errors'
import { MAX_PHOTO_BYTES, MAX_QUOTE_PHOTOS } from '@etabli/shared/quote-request'
import Fastify, { type FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { AppDeps } from './deps'
import authRoutes from './modules/auth/routes'
import dashboardRoutes from './modules/dashboard/routes'
import demoRoutes from './modules/demo/routes'
import filesRoutes from './modules/files/routes'
import projectsRoutes from './modules/projects/routes'
import publicSiteRoutes from './modules/public-site/routes'
import requestsRoutes from './modules/requests/routes'
import siteRoutes from './modules/site/routes'
import { invalidRequest, Refusal } from './refusal'
import { compileTrustProxy } from './trust-proxy'

declare module 'fastify' {
  interface FastifyInstance {
    deps: AppDeps
  }
}

const modules = [
  authRoutes,
  publicSiteRoutes,
  filesRoutes,
  demoRoutes,
  requestsRoutes,
  dashboardRoutes,
  siteRoutes,
  projectsRoutes,
]

/**
 * Builds the API without listening, so tests can drive it with `app.inject()`.
 * Every module is registered here once; modules add their routes in their own
 * `modules/<name>/routes.ts` and read their dependencies from `app.deps`.
 */
export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({
    logger: deps.env.NODE_ENV !== 'test',
    trustProxy: compileTrustProxy(deps.env.TRUST_PROXY),
  })

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  app.decorate('deps', deps)

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof Refusal) return reply.code(error.status).send(error.body)
    if (hasZodFastifySchemaValidationErrors(error)) {
      const issues: ApiIssue[] = error.validation.map(({ instancePath, message }) => ({
        // `/services/0/title`, as built by the Zod type provider; `/` for the part as a whole.
        path: instancePath.split('/').filter((segment) => segment !== ''),
        message: message ?? 'Invalid value',
      }))
      return reply.code(400).send({ error: 'invalid_request', issues })
    }
    const status = statusCodeOf(error)
    if (status >= 500) {
      // Internal details (SQL, file paths) stay in the logs.
      request.log.error({ err: error }, 'Request failed')
      return reply.code(500).send({ error: 'internal_error' })
    }
    // Errors raised by Fastify and its plugins: body too large, rate limit...
    const name = STATUS_CODES[status] ?? 'Bad Request'
    return reply.code(status).send({
      error: name.toLowerCase().replaceAll(/\W+/g, '_'),
      message: error instanceof Error ? error.message : name,
    })
  })
  // Postgres cannot store the NUL character: in a query, it would fail as an internal error.
  app.addHook('onRequest', (request, _reply, next) => {
    if (request.url.includes('%00'))
      next(invalidRequest([{ path: ['url'], message: 'Adresse invalide.' }]))
    else next()
  })
  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: 'not_found' }))

  await app.register(helmet)
  await app.register(cookie)
  await app.register(multipart, {
    // Sized for the quote request form: its photos and a few text fields.
    limits: {
      files: MAX_QUOTE_PHOTOS,
      fileSize: MAX_PHOTO_BYTES,
      fields: 10,
      fieldSize: 64 * 1024,
      parts: MAX_QUOTE_PHOTOS + 10,
    },
  })
  await app.register(rateLimit, { global: false })
  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: { title: 'Établi API', version: '0.1.0' },
    },
    transform: jsonSchemaTransform,
  })
  await app.register(swaggerUi, { routePrefix: '/api/docs', staticCSP: true })

  app
    .withTypeProvider<ZodTypeProvider>()
    .get(
      '/api/health',
      { schema: { response: { 200: z.object({ status: z.literal('ok') }) } } },
      () => ({ status: 'ok' as const }),
    )

  for (const module of modules) await app.register(module, { prefix: '/api' })

  return app
}

function statusCodeOf(error: unknown): number {
  const status =
    error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number'
      ? error.statusCode
      : 500
  return status >= 400 ? status : 500
}
