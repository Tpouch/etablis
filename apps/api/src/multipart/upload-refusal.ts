import type { FastifyInstance } from 'fastify'
import { Refusal } from '../refusal'
import { ImageTooLargeError, UnsupportedImageError } from '../storage/images'

/** What a form tells its user when its body is refused; the image errors carry their own message. */
export interface UploadMessages {
  tooManyFiles: string
  /** Too many fields or parts: never sent by the form itself. */
  tooLarge: string
  truncated: string
  notMultipart: string
}

/**
 * The answer to a multipart body or an image the caller got wrong; `null` for any other error.
 * Codes: 413 `too_many_photos`, `photo_too_large`, `too_many_fields`, `too_many_parts` or
 * `payload_too_large`, 415 `unsupported_photo` or `unsupported_media_type`.
 */
export function uploadRefusal(
  app: FastifyInstance,
  error: unknown,
  messages: UploadMessages,
): Refusal | null {
  const {
    FieldsLimitError,
    FilesLimitError,
    InvalidMultipartContentTypeError,
    PartsLimitError,
    RequestFileTooLargeError,
  } = app.multipartErrors
  if (error instanceof UnsupportedImageError) {
    return new Refusal(415, { error: 'unsupported_photo', message: error.message })
  }
  if (error instanceof ImageTooLargeError || error instanceof RequestFileTooLargeError) {
    return new Refusal(413, { error: 'photo_too_large', message: new ImageTooLargeError().message })
  }
  if (error instanceof FilesLimitError) {
    return new Refusal(413, { error: 'too_many_photos', message: messages.tooManyFiles })
  }
  if (error instanceof FieldsLimitError) {
    return new Refusal(413, { error: 'too_many_fields', message: messages.tooLarge })
  }
  if (error instanceof PartsLimitError) {
    return new Refusal(413, { error: 'too_many_parts', message: messages.tooLarge })
  }
  if (error instanceof InvalidMultipartContentTypeError) {
    return new Refusal(415, { error: 'unsupported_media_type', message: messages.notMultipart })
  }
  if (isTruncatedBody(error)) {
    return new Refusal(413, { error: 'payload_too_large', message: messages.truncated })
  }
  return null
}

/**
 * A body that ends before its closing boundary. A proxy cuts a body that way when it is over its
 * size limit, so it is answered as one too large. Busboy throws a plain `Error` for it: only its
 * message tells it apart.
 */
function isTruncatedBody(error: unknown): boolean {
  return error instanceof Error && error.message === 'Unexpected end of multipart data'
}
