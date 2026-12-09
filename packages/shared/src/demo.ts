import { z } from 'zod'

/**
 * Key of a demo instance: 6 characters from the base32 alphabet, used in slugs and mail tags.
 * The key is public (it appears in the showcase subdomain), so it is never a credential.
 */
export const DEMO_KEY_PATTERN = /^[a-z2-7]{6}$/
export const demoKeySchema = z.string().regex(DEMO_KEY_PATTERN)

/**
 * Slugs of the template businesses: the seeded showcase sites, which the product pages link to and
 * every demo instance copies. The Lambert one comes first: its copy is where a demo opens.
 */
export const TEMPLATE_SLUGS = ['menuiserie-lambert', 'morel-paysage'] as const
export type TemplateSlug = (typeof TEMPLATE_SLUGS)[number]

/**
 * Answer to the creation of a demo instance. It is the only response that carries the password:
 * the password is random per instance and never stored in clear, so it cannot be read back later.
 */
export const demoInstanceCreatedSchema = z.object({
  key: demoKeySchema,
  expiresAt: z.iso.datetime(),
  redirectTo: z.literal('/app'),
  credentials: z.object({ email: z.email(), password: z.string().min(1) }),
})
export type DemoInstanceCreated = z.infer<typeof demoInstanceCreatedSchema>

export const demoSessionSchema = z.object({
  key: demoKeySchema,
  expiresAt: z.iso.datetime(),
  organizations: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      name: z.string(),
      shortName: z.string(),
      showcaseUrl: z.url(),
    }),
  ),
  /** Shown in the demo bar. No password: it was returned once, at creation. */
  credentials: z.object({ email: z.email() }),
})
export type DemoSession = z.infer<typeof demoSessionSchema>

const mailboxSchema = z.object({ name: z.string(), address: z.string() })

/** A message of the demo mailbox, as listed. Personal data in it is already masked. */
export const demoMailSummarySchema = z.object({
  id: z.string(),
  from: mailboxSchema,
  to: z.array(mailboxSchema),
  subject: z.string(),
  snippet: z.string(),
  createdAt: z.iso.datetime(),
})
export type DemoMailSummary = z.infer<typeof demoMailSummarySchema>

export const demoMailSchema = demoMailSummarySchema.extend({
  html: z.string(),
  text: z.string(),
})
export type DemoMail = z.infer<typeof demoMailSchema>
