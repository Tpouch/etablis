import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { organization } from 'better-auth/plugins'
import type { Db } from '../db/client'
import * as schema from '../db/schema'
import type { Env } from '../env'

/**
 * Better Auth runs inside the API, under /api/auth on the web origin.
 *
 * There is no public sign-up and users cannot create organizations: accounts and
 * organizations are created by the seed and by demo instances, on the server.
 * The organization fields below are server-owned (`input: false`).
 */
export function createAuth(db: Db, env: Env) {
  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.PUBLIC_ORIGIN,
    basePath: '/api/auth',
    trustedOrigins: [env.PUBLIC_ORIGIN],
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    emailAndPassword: { enabled: true, disableSignUp: true },
    plugins: [
      organization({
        allowUserToCreateOrganization: false,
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
      }),
    ],
  })
}

export type Auth = ReturnType<typeof createAuth>
