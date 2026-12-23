import { apiErrorSchema } from '@etabli/shared/errors'
import { NBSP } from '@etabli/shared/labels'
import { formatNames, MAX_PHOTO_BYTES, type PhotoMimeType } from '@etabli/shared/quote-request'

const MAX_PHOTO_MB = String(MAX_PHOTO_BYTES / (1024 * 1024))
const TOO_LARGE = `Cette image est trop lourde${NBSP}: ${MAX_PHOTO_MB}${NBSP}Mo au plus.`
const FAILED = "L'envoi a échoué. Réessayez dans un instant."

/** Fixed messages: those of the API's plugins, or of a proxy in front of it, are in English. */
const MESSAGES: Partial<Record<number, string>> = {
  401: 'Votre session a expiré. Rechargez la page pour vous reconnecter.',
  404: "Cet élément n'existe plus dans cette entreprise. Rechargez la page.",
  413: TOO_LARGE,
  415: 'Cette image est illisible ou son format est refusé.',
  429: `Trop d'images envoyées. Réessayez dans quelques minutes.`,
}

/**
 * Sends one image from the browser, straight to the API: a Server Action would hold it in the web
 * server first, and refuses a body over 1 MB. Returns why it failed, or `null`. It never throws.
 */
export async function uploadImage(
  path: string,
  field: string,
  file: File,
  accept: readonly PhotoMimeType[],
  fields: Record<string, string> = {},
): Promise<string | null> {
  if (!(accept as readonly string[]).includes(file.type)) {
    return `Choisissez une image ${formatNames(accept)}.`
  }
  if (file.size > MAX_PHOTO_BYTES) return TOO_LARGE

  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.append(name, value)
  body.append(field, file)
  try {
    const response = await fetch(path, { method: 'POST', body })
    if (response.ok) return null
    if (response.status === 409) {
      // Too many photos, in the API's own French words.
      const json: unknown = await response.json()
      return apiErrorSchema.safeParse(json).data?.message ?? FAILED
    }
    return MESSAGES[response.status] ?? FAILED
  } catch {
    return FAILED
  }
}
