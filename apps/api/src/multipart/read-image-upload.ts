import { apiErrorSchema } from '@etabli/shared/errors'
import type { FastifyRequest } from 'fastify'
import { IPV6_SUBNET } from '../rate-limit'
import { invalidRequest } from '../refusal'
import type { ProcessedImage } from '../storage/images'
import { type UploadMessages, uploadRefusal } from './upload-refusal'

/** Route config of the workspace uploads: anyone can start a demo, and each image costs CPU. */
export const UPLOAD_RATE_LIMIT = {
  max: 60,
  timeWindow: '10 minutes',
  ipv6Subnet: IPV6_SUBNET,
} as const

/** Response schemas of the refusals of an upload route; see `uploadRefusal` for their codes. */
export const UPLOAD_ERRORS = {
  400: apiErrorSchema,
  404: apiErrorSchema,
  413: apiErrorSchema,
  415: apiErrorSchema,
  429: apiErrorSchema,
}

const MAX_FIELDS = 5

const MESSAGES: UploadMessages = {
  tooManyFiles: 'Envoyez une seule image à la fois.',
  tooLarge: 'Envoi trop volumineux.',
  truncated: 'Envoi trop volumineux : choisissez une image plus légère.',
  notMultipart: 'Envoyez une image.',
}

/**
 * Reads a multipart body holding one image, in the file field `field`, and a few text fields.
 * The size limit is the one of the quote request photos, set in `app.ts`. Throws a `Refusal` for
 * a body or an image the caller got wrong.
 */
export async function readImageUpload(
  request: FastifyRequest,
  field: string,
  process: (bytes: Buffer) => Promise<ProcessedImage>,
): Promise<{ image: ProcessedImage; fields: Map<string, string> }> {
  try {
    const { bytes, fields } = await readParts(request, field)
    if (!bytes) throw invalidRequest([{ path: [field], message: 'Choisissez une image.' }])
    return { image: await process(bytes), fields }
  } catch (error) {
    throw uploadRefusal(request.server, error, MESSAGES) ?? error
  }
}

async function readParts(
  request: FastifyRequest,
  field: string,
): Promise<{ bytes: Buffer | undefined; fields: Map<string, string> }> {
  let bytes: Buffer | undefined
  const fields = new Map<string, string>()
  const limits = { files: 1, fields: MAX_FIELDS, parts: MAX_FIELDS + 1 }
  for await (const part of request.parts({ limits })) {
    if (part.type === 'field') {
      if (typeof part.value === 'string') fields.set(part.fieldname, part.value)
    } else if (part.fieldname === field) bytes = await part.toBuffer()
    // Any other file is drained unread, to reach the end of the body.
    else part.file.resume()
  }
  return { bytes, fields }
}
