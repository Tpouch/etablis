import { isAbsolute } from 'node:path'
import { z } from 'zod'

const secret = z.string().min(32)

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1),
  PUBLIC_ORIGIN: z.url().default('http://localhost:3000'),
  ROOT_DOMAIN: z.string().min(1).default('localhost'),
  BETTER_AUTH_SECRET: secret,
  STORAGE_DIR: z.string().min(1).default('./var/storage'),
  SMTP_URL: z.string().min(1).default('smtp://localhost:1025'),
  MAIL_FROM: z.string().min(1).default('Établi <no-reply@etabli.devgoblin.fr>'),
  MAILPIT_API_URL: z.url().default('http://localhost:8025'),
  WEB_INTERNAL_URL: z.url().default('http://localhost:3000'),
  REVALIDATE_SECRET: secret,
  DEMO_SWEEP_ENABLED: z.stringbool().default(true),
  // A demo nobody used for this long is destroyed, so idle demos cannot hold the pool of instances.
  DEMO_IDLE_MINUTES: z.coerce.number().int().min(1).default(120),
  // Demo instances running at once, across all visitors: each one holds two business copies and
  // their files until it ends.
  DEMO_MAX_LIVE_INSTANCES: z.coerce.number().int().min(1).default(200),
  // Addresses of the proxies in front of the API (Fastify `trustProxy`), so rate
  // limits see the visitor's address: comma-separated IPs, CIDRs or proxy-addr
  // names. Dev: the Next server on loopback. Prod: add the Docker network.
  TRUST_PROXY: z.string().min(1).default('loopback'),
})

// Words of the placeholder secrets written in this repository (tests, schema generation).
const PLACEHOLDER = /not-a-secret|placeholder|schema-generation|change-?me/i
const generatedSecret = secret.refine((value) => !PLACEHOLDER.test(value), {
  error: 'Use a generated secret, not a placeholder.',
})

// No defaults in production: where the site is served, where the other services
// live and which proxies sit in front of the API must be stated (a localhost
// default would fail silently in a container), and the secrets must be generated.
const productionEnvSchema = envSchema
  .extend({
    PUBLIC_ORIGIN: z.url({ protocol: /^https$/ }),
    ROOT_DOMAIN: z.string().min(1),
    SMTP_URL: z.url({ protocol: /^smtps?$/ }),
    // A relative path lands in the container's working directory and vanishes on redeploy.
    STORAGE_DIR: z.string().refine(isAbsolute, { error: 'Use an absolute path, on a volume.' }),
    MAILPIT_API_URL: z.url(),
    WEB_INTERNAL_URL: z.url(),
    TRUST_PROXY: z.string().min(1),
    BETTER_AUTH_SECRET: generatedSecret,
    REVALIDATE_SECRET: generatedSecret,
  })
  // Showcase hosts are `<slug>.<ROOT_DOMAIN>` and auth trusts PUBLIC_ORIGIN: both must agree.
  .refine((env) => new URL(env.PUBLIC_ORIGIN).hostname === env.ROOT_DOMAIN.toLowerCase(), {
    path: ['PUBLIC_ORIGIN'],
    error: 'The host of PUBLIC_ORIGIN must be ROOT_DOMAIN.',
  })

export type Env = z.infer<typeof envSchema>

/**
 * Validates the process environment once at startup. The error lists the
 * offending keys and rules, never the values, so secrets stay out of logs.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const schema = source.NODE_ENV === 'production' ? productionEnvSchema : envSchema
  const result = schema.safeParse(source)
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`)
  }
  return result.data
}
