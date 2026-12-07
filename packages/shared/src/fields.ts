import { z } from 'zod'

/** French mobile or landline number, national (`06 12 34 56 78`) or international (`+33 6…`). */
export const PHONE_PATTERN = /^(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}$/

const REQUIRED = 'Ce champ est obligatoire.'

function formatCount(count: number): string {
  return count.toLocaleString('fr-FR')
}

/** A trimmed free-text field of `min` to `max` characters, with French error messages. */
export function textField(
  min: number,
  max: number,
  messages: { tooShort?: string; tooLong?: string } = {},
) {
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
