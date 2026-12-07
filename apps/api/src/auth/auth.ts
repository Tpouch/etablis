import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { organization } from 'better-auth/plugins'
import type { Db } from '../db/client'
import * as schema from '../db/schema'
import type { Env } from '../env'

/**
 * Header Better Auth reads the client IP from (rate limiting, session IP).
 *
 * Contract: the route that mounts the auth handler must set this header to
 * Fastify's `request.ip` on every request, overwriting any value the client
 * sent. `request.ip` already honours TRUST_PROXY, so Better Auth never trusts a
 * forwarded header on its own.
 */
export const CLIENT_IP_HEADER = 'x-etabli-client-ip'

/** The only organization endpoints the workspace calls; every other one answers 404. */
export const ORGANIZATION_PATHS = [
  '/organization/set-active',
  '/organization/list',
  '/organization/get-full-organization',
]

/**
 * Better Auth runs inside the API, under /api/auth on the web origin.
 *
 * There is no public sign-up and users cannot create or change organizations:
 * accounts and organizations are created by the seed and by demo instances, on
 * the server. The organization fields below are server-owned (`input: false`).
 */
export function createAuth(db: Db, env: Env) {
  const organizations = organization({
    allowUserToCreateOrganization: false,
    disableOrganizationDeletion: true,
    schema: {
      organization: {
        additionalFields: {
          shortName: { type: 'string', required: true, input: false },
          trade: { type: 'string', required: true, input: false },
          city: { type: 'string', required: true, input: false },
          isTemplate: { type: 'boolean', required: true, defaultValue: false, input: false },
          // The foreign key to demo_instance is added by the initial migration:
          // Better Auth cannot reference a table it does not own.
          demoInstanceId: { type: 'string', required: false, input: false, index: true },
        },
      },
    },
  })

  // An allowlist: endpoints a plugin upgrade adds are disabled too.
  const disabledOrganizationPaths = Object.values(organizations.endpoints)
    .map((endpoint) => endpoint.path)
    .filter((path) => !ORGANIZATION_PATHS.includes(path))

  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.PUBLIC_ORIGIN,
    basePath: '/api/auth',
    trustedOrigins: [env.PUBLIC_ORIGIN],
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    emailAndPassword: { enabled: true, disableSignUp: true },
    disabledPaths: ['/sign-up/email', ...disabledOrganizationPaths],
    advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
    plugins: [organizations],
  })
}

export type Auth = ReturnType<typeof createAuth>
