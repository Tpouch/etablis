import type { Auth } from '../auth/auth'
import type { ActiveOrganization } from '../plugins/tenancy'

type AuthSession = Auth['$Infer']['Session']

declare module 'fastify' {
  // `null` until the tenancy guards run. Handlers read them with `getUser` and
  // `getOrg`, which throw when the guard is missing.
  interface FastifyRequest {
    /** Set by `requireSession`. */
    user: AuthSession['user'] | null
    /** Set by `requireSession`; named so it does not clash with a session plugin. */
    authSession: AuthSession['session'] | null
    /** Set by `requireActiveOrg`. */
    org: ActiveOrganization | null
  }
}
