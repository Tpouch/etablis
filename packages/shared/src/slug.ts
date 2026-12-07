import { z } from 'zod'

import { DEMO_KEY_PATTERN, demoKeySchema } from './demo'

/** Subdomains of the product and its services: never a business's site. */
export const RESERVED_SLUGS = [
  'www',
  'api',
  'app',
  'admin',
  'mail',
  'status',
  'docs',
  'static',
  'assets',
  'demo',
] as const

const RESERVED = new Set<string>(RESERVED_SLUGS)

/** Lowercase letters and digits, in words joined by single hyphens. */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Joins a template slug and a demo key. Only demo copies have it, so it is banned in slugs. */
const DEMO_SEPARATOR = '--'

/**
 * The slug of a business: its site's subdomain, `<slug>.etabli.devgoblin.fr`. It is a single DNS
 * label, never a reserved subdomain, and never contains `--`, which marks a demo copy.
 */
export const slugSchema = z
  .string()
  .min(2, { error: 'Saisissez au moins 2 caractères.' })
  .max(40, { error: 'Saisissez au plus 40 caractères.' })
  .refine((slug) => !slug.includes(DEMO_SEPARATOR), {
    error: 'Les doubles tirets sont réservés aux sites de démonstration.',
  })
  .regex(SLUG_PATTERN, { error: 'Utilisez des minuscules, des chiffres et des tirets simples.' })
  .refine((slug) => !RESERVED.has(slug), {
    error: 'Cette adresse est réservée, choisissez-en une autre.',
  })

/** Slug of a template's copy in a demo instance: `<templateSlug>--<key>`. Throws on invalid parts. */
export function demoSlug(templateSlug: string, key: string): string {
  return `${slugSchema.parse(templateSlug)}${DEMO_SEPARATOR}${demoKeySchema.parse(key)}`
}

/** Splits a slug built by `demoSlug`; `null` for any other slug. */
export function parseDemoSlug(slug: string): { templateSlug: string; key: string } | null {
  const separator = slug.lastIndexOf(DEMO_SEPARATOR)
  if (separator === -1) return null
  const templateSlug = slug.slice(0, separator)
  const key = slug.slice(separator + DEMO_SEPARATOR.length)
  if (!slugSchema.safeParse(templateSlug).success || !DEMO_KEY_PATTERN.test(key)) return null
  return { templateSlug, key }
}
