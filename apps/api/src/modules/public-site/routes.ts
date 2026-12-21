import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { apiErrorSchema } from '@etabli/shared/errors'
import {
  MAX_QUOTE_PHOTOS,
  type QuoteRequestCreate,
  quoteRequestCreatedSchema,
  quoteRequestCreateSchema,
} from '@etabli/shared/quote-request'
import { siteViewSchema } from '@etabli/shared/site'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  createQuoteRequest,
  decoyReference,
  UnknownServiceError,
  validateQuoteRequest,
} from '../../quote-requests/create-quote-request'
import { invalidRequest, Refusal } from '../../refusal'
import { findSite, loadSiteView } from '../../sites/load-site-view'
import { compileTrustProxy } from '../../trust-proxy'
import { type UploadMessages, uploadRefusal } from '../../multipart/upload-refusal'

const paramsSchema = z.object({ slug: z.string() })

const SITE_NOT_FOUND = { error: 'site_not_found' } as const

// Per IP; IPv6 clients are counted per /64, the block one subscriber usually holds.
const IPV6_SUBNET = 64

const UPLOAD_MESSAGES: UploadMessages = {
  tooManyFiles: `Envoyez ${String(MAX_QUOTE_PHOTOS)} photos au plus.`,
  tooLarge: 'Demande trop volumineuse.',
  truncated: 'Demande trop volumineuse : envoyez moins de photos, ou des photos plus légères.',
  notMultipart: 'Envoyez la demande depuis le formulaire du site.',
}

/**
 * The showcase sites, read and written by their visitors without a session.
 *
 * Error codes of the quote request route: 400 `invalid_request` (with `issues`), 404
 * `site_not_found`, 409 `template_site`, 413 `too_many_photos`, `photo_too_large`,
 * `too_many_fields`, `too_many_parts` or `payload_too_large`, 415 `unsupported_photo` or
 * `unsupported_media_type`, 429 `too_many_requests`.
 */
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  const isTrustedProxy = compileTrustProxy(app.deps.env.TRUST_PROXY)
  /**
   * A read made by the web server for its own render: straight from a trusted proxy, with no
   * visitor address to count. Limiting it would make every showcase render share one budget, the
   * web server's, which a flood of unknown hosts could use up for every visitor.
   */
  const isServerRead = (request: FastifyRequest): boolean =>
    request.headers['x-forwarded-for'] === undefined &&
    isTrustedProxy(request.socket.remoteAddress ?? '', 0)

  app.get(
    '/public/sites/:slug',
    {
      schema: {
        params: paramsSchema,
        response: { 200: siteViewSchema, 404: apiErrorSchema, 429: apiErrorSchema },
      },
      // Generous: pages read it once per render, then cache it. Also applies to the HEAD route
      // Fastify derives from this one, which the web proxy uses to check that a site exists.
      config: {
        rateLimit: {
          max: 120,
          timeWindow: '1 minute',
          ipv6Subnet: IPV6_SUBNET,
          allowList: isServerRead,
        },
      },
    },
    async (request, reply) => {
      const view = await loadSiteView(app.deps.db, request.params.slug)
      return view ?? reply.code(404).send(SITE_NOT_FOUND)
    },
  )

  app.post(
    '/public/sites/:slug/quote-requests',
    {
      schema: {
        // Multipart: a `payload` JSON field (`QuoteRequestCreate`) and up to 5 `photos` files.
        consumes: ['multipart/form-data'],
        params: paramsSchema,
        response: {
          201: quoteRequestCreatedSchema,
          400: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
          413: apiErrorSchema,
          415: apiErrorSchema,
          429: apiErrorSchema,
        },
      },
      config: { rateLimit: { max: 5, timeWindow: '10 minutes', ipv6Subnet: IPV6_SUBNET } },
    },
    async (request, reply) => {
      const found = await findSite(app.deps.db, request.params.slug)
      if (!found) return reply.code(404).send(SITE_NOT_FOUND)
      const { org, settings } = found
      try {
        // Templates belong to every visitor: they take no personal data.
        if (org.isTemplate) {
          throw new Refusal(409, {
            error: 'template_site',
            message: 'Ce site est un modèle : lancez votre propre démo pour envoyer une demande.',
          })
        }
        const { input, photos } = await readForm(request)
        // Honeypot filled: a bot. A request it got wrong gets the same refusal as anyone's; a
        // valid one gets a decoy reference, and nothing is stored or sent.
        if (input.website) {
          await validateQuoteRequest(app.deps, org.id, input, photos)
          return await reply.code(201).send({ reference: decoyReference(app.deps.now()) })
        }
        const { reference } = await createQuoteRequest(
          app.deps,
          { id: org.id, demoInstanceId: org.demoInstanceId, name: org.name, email: settings.email },
          input,
          photos,
          request.log,
        )
        return await reply.code(201).send({ reference })
      } catch (error) {
        throw refusalOf(app, error)
      }
    },
  )
  done()
}

/** Reads the whole multipart body, then validates the payload with the form's own schema. */
async function readForm(
  request: FastifyRequest,
): Promise<{ input: QuoteRequestCreate; photos: Buffer[] }> {
  const { payload, photos } = await readParts(request)
  return { input: parsePayload(payload), photos }
}

/** The `payload` field and the `photos` files of the body. */
async function readParts(
  request: FastifyRequest,
): Promise<{ payload: string | undefined; photos: Buffer[] }> {
  let payload: string | undefined
  const photos: Buffer[] = []
  for await (const part of request.parts()) {
    if (part.type === 'file') {
      if (part.fieldname === 'photos') photos.push(await part.toBuffer())
      // Any other file is drained unread, to reach the end of the body.
      else part.file.resume()
    } else if (part.fieldname === 'payload') {
      if (part.valueTruncated) {
        throw new Refusal(413, {
          error: 'payload_too_large',
          message: 'Demande trop longue. Raccourcissez la description.',
        })
      }
      payload = typeof part.value === 'string' ? part.value : undefined
    }
  }
  return { payload, photos }
}

function parsePayload(payload: string | undefined): QuoteRequestCreate {
  const json = parseJson(payload)
  if (json === undefined) {
    throw invalidRequest([
      { path: ['payload'], message: 'Demande illisible. Rechargez la page et réessayez.' },
    ])
  }
  const result = quoteRequestCreateSchema.safeParse(json)
  if (!result.success) {
    throw invalidRequest(
      result.error.issues.map(({ path, message }) => ({ path: path.map(String), message })),
    )
  }
  return result.data
}

function parseJson(value: string | undefined): unknown {
  try {
    return value === undefined ? undefined : JSON.parse(value)
  } catch {
    return undefined
  }
}

/** The refusal behind an error the visitor can act on; any other error as is. */
function refusalOf(app: FastifyInstance, error: unknown): unknown {
  if (error instanceof UnknownServiceError) {
    return invalidRequest([{ path: ['serviceId'], message: error.message }])
  }
  return uploadRefusal(app, error, UPLOAD_MESSAGES) ?? error
}

export default routes
