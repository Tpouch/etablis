import { formatNames, MAX_PHOTO_BYTES, PHOTO_MIME_TYPES } from '@etabli/shared/quote-request'
import { LOGO_MIME_TYPES } from '@etabli/shared/site'
import { fileTypeFromBuffer } from 'file-type'
import sharp from 'sharp'

/** The longest edge of a stored photo, in pixels. */
export const PHOTO_MAX_EDGE = 2000
/** The longest edge of a stored logo, in pixels. */
export const LOGO_MAX_EDGE = 600

// 50 megapixels covers phone cameras and stops a small file that decodes into a huge bitmap.
const MAX_INPUT_PIXELS = 50_000_000

const PHOTO_TYPES: ReadonlySet<string> = new Set(PHOTO_MIME_TYPES)
const LOGO_TYPES: ReadonlySet<string> = new Set(LOGO_MIME_TYPES)

export class UnsupportedImageError extends Error {
  constructor(
    message = `Format non pris en charge. Utilisez une image ${formatNames(PHOTO_MIME_TYPES)}.`,
  ) {
    super(message)
    this.name = 'UnsupportedImageError'
  }
}

export class ImageTooLargeError extends Error {
  constructor() {
    super(`Image trop lourde : ${String(MAX_PHOTO_BYTES / 1024 / 1024)} Mo au maximum.`)
    this.name = 'ImageTooLargeError'
  }
}

export interface ProcessedImage {
  bytes: Buffer
  mime: 'image/webp'
  width: number
  height: number
}

/**
 * Turns an uploaded photo into what we store: the type is read from the bytes (never from the
 * name or the declared type), the EXIF orientation is applied, every metadata (GPS included) is
 * dropped, the longest edge is capped and the result is re-encoded as WebP.
 */
export function processImage(
  bytes: Buffer,
  opts: { maxEdge?: number } = {},
): Promise<ProcessedImage> {
  return normalize(bytes, PHOTO_TYPES, opts.maxEdge ?? PHOTO_MAX_EDGE)
}

/** Same as `processImage`, for a logo: PNG or WebP only, 600 px at most. */
export function processLogo(bytes: Buffer): Promise<ProcessedImage> {
  return normalize(
    bytes,
    LOGO_TYPES,
    LOGO_MAX_EDGE,
    `Format non pris en charge. Utilisez un logo ${formatNames(LOGO_MIME_TYPES)}.`,
  )
}

async function normalize(
  bytes: Buffer,
  accepted: ReadonlySet<string>,
  maxEdge: number,
  unsupportedMessage?: string,
): Promise<ProcessedImage> {
  if (bytes.length > MAX_PHOTO_BYTES) throw new ImageTooLargeError()
  const type = await fileTypeFromBuffer(bytes)
  if (!type || !accepted.has(type.mime)) throw new UnsupportedImageError(unsupportedMessage)

  try {
    // sharp writes no metadata unless asked to: the output carries no EXIF, XMP or ICC.
    const { data, info } = await sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize(maxEdge, maxEdge, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true })
    return { bytes: data, mime: 'image/webp', width: info.width, height: info.height }
  } catch {
    // Valid magic bytes but a corrupt or oversized bitmap.
    throw new UnsupportedImageError(unsupportedMessage)
  }
}
