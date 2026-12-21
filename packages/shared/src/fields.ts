import { z } from 'zod'

import { NBSP } from './labels'

/**
 * French mobile or landline number, national (`06 12 34 56 78`) or international (`+33 6…`).
 * Separators are a space, a non-breaking space, a dot or a hyphen; never a line break or a tab.
 */
export const PHONE_PATTERN_SOURCE = String.raw`(?:\+33[ \u00A0]?|0)[1-9](?:[ \u00A0.-]?\d{2}){4}`

/** A whole value that is a phone number; `PHONE_PATTERN_SOURCE` finds one inside text. */
export const PHONE_PATTERN = new RegExp(`^${PHONE_PATTERN_SOURCE}$`)

const REQUIRED = 'Ce champ est obligatoire.'

/** `2000` → `2 000`, grouped with the same non-breaking space as the labels (ICU uses U+202F). */
function formatCount(count: number): string {
  return count.toLocaleString('fr-FR').replaceAll('\u202F', NBSP)
}

interface LengthMessages {
  tooShort?: string
  tooLong?: string
}

function boundedField(min: number, max: number, messages: LengthMessages) {
  const tooShort =
    messages.tooShort ??
    (min <= 1 ? REQUIRED : `Saisissez au moins ${formatCount(min)} caractères.`)
  const tooLong = messages.tooLong ?? `Saisissez au plus ${formatCount(max)} caractères.`
  return z
    .string({ error: REQUIRED })
    .trim()
    .min(min, { error: tooShort })
    .max(max, { error: tooLong })
}

/**
 * A trimmed free-text field of `min` to `max` characters, with French error messages. It may hold
 * line breaks, but never the NUL character: Postgres cannot store it.
 */
export function textField(min: number, max: number, messages: LengthMessages = {}) {
  return boundedField(min, max, messages).refine((value) => !value.includes('\0'), {
    error: 'Ce champ contient un caractère non autorisé.',
  })
}

/**
 * A `textField` that fits on one line: no line break, tab or other control character. Such a
 * value may end up in a mail header (a subject), where a line break would start a new header.
 */
export function singleLineField(min: number, max: number, messages: LengthMessages = {}) {
  return boundedField(min, max, messages).regex(/^\P{Cc}*$/u, {
    error: 'Saisissez ce champ sur une seule ligne.',
  })
}

export const phoneSchema = z
  .string({ error: 'Indiquez un numéro de téléphone.' })
  .trim()
  .regex(PHONE_PATTERN, { error: 'Numéro de téléphone invalide, par exemple 06 12 34 56 78.' })

const INVALID_EMAIL = 'Adresse email invalide, par exemple nom@exemple.fr.'

/** Trimmed first: a pasted address often carries a trailing space. */
export const emailSchema = z
  .string({ error: INVALID_EMAIL })
  .trim()
  .max(254, { error: 'Adresse email trop longue.' })
  .pipe(z.email({ error: INVALID_EMAIL }))
