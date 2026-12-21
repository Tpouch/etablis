import { apiErrorSchema } from '@etabli/shared/errors'
import { NBSP } from '@etabli/shared/labels'
import {
  formatNames,
  MAX_PHOTO_BYTES,
  MAX_QUOTE_PHOTOS,
  PHOTO_MIME_TYPES,
  type QuoteRequestCreate,
  quoteRequestCreatedSchema,
} from '@etabli/shared/quote-request'

export type SubmitQuoteResult =
  | { ok: true; reference: string }
  /** `path` leads to the answer the API refused, when it names one. */
  | { ok: false; message: string; path?: string[] }

const FAILED = `L'envoi a échoué. Vos réponses sont conservées${NBSP}: réessayez dans quelques instants.`
const OFFLINE = `L'envoi a été interrompu. Vos réponses sont conservées${NBSP}: vérifiez votre connexion, puis réessayez.`
const INVALID = 'Une de vos réponses est refusée. Relisez votre demande, puis réessayez.'

/** Fixed messages: those of the API's plugins, or of a proxy in front of it, are in English. */
const MESSAGES: Partial<Record<number, string>> = {
  404: "Ce site n'est plus en ligne. Sa démo est sans doute terminée.",
  409: `Ce site est un modèle${NBSP}: lancez votre propre démo pour envoyer une demande.`,
  413: `Vos photos sont trop lourdes. Envoyez ${String(MAX_QUOTE_PHOTOS)} photos au plus, de ${String(MAX_PHOTO_BYTES / (1024 * 1024))}${NBSP}Mo chacune.`,
  415: `Une de vos photos est illisible. Envoyez des photos ${formatNames(PHOTO_MIME_TYPES)}.`,
  429: 'Trop de demandes envoyées. Réessayez dans quelques minutes.',
}

/**
 * Sends the request with its photos, once, from the browser: the path stays on the showcase host,
 * whose proxy passes it to the API. It never throws.
 */
export async function submitQuote(
  slug: string,
  draft: QuoteRequestCreate,
  photos: File[],
): Promise<SubmitQuoteResult> {
  const body = new FormData()
  body.append('payload', JSON.stringify(draft))
  for (const photo of photos) body.append('photos', photo)

  let response: Response
  try {
    response = await fetch(`/api/public/sites/${encodeURIComponent(slug)}/quote-requests`, {
      method: 'POST',
      body,
    })
  } catch {
    return { ok: false, message: OFFLINE }
  }
  const json: unknown = await response.json().catch(() => undefined)

  if (response.ok) {
    const created = quoteRequestCreatedSchema.safeParse(json)
    return created.success
      ? { ok: true, reference: created.data.reference }
      : { ok: false, message: FAILED }
  }
  if (response.status === 400) {
    // The shared schemas' own French messages, such as a service removed in the meantime.
    const issue = apiErrorSchema.safeParse(json).data?.issues?.[0]
    return issue
      ? { ok: false, message: issue.message, path: issue.path }
      : { ok: false, message: INVALID }
  }
  return { ok: false, message: MESSAGES[response.status] ?? FAILED }
}
