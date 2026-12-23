import { createAuthClient } from 'better-auth/client'
import { organizationClient } from 'better-auth/client/plugins'

/**
 * Better Auth in the browser: sign in, sign out and switch organization, through `/api/auth` on
 * the web origin. The server reads the session with `getWorkspaceSession` instead.
 */
export const authClient = createAuthClient({
  basePath: '/api/auth',
  plugins: [organizationClient()],
})
