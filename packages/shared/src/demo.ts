import { z } from 'zod'

/** Key of a demo instance: 6 characters from the base32 alphabet, used in slugs and mail tags. */
export const DEMO_KEY_PATTERN = /^[a-z2-7]{6}$/
export const demoKeySchema = z.string().regex(DEMO_KEY_PATTERN)

export const demoInstanceCreatedSchema = z.object({
  key: demoKeySchema,
  expiresAt: z.iso.datetime(),
  redirectTo: z.literal('/app'),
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
  /** Shown in the demo bar, so the visitor can sign in again. */
  credentials: z.object({ email: z.string(), password: z.string() }),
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
