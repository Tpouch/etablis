import { randomUUID } from 'node:crypto'
import type { Db } from '../db/client'
import { member } from '../db/schema'
import type { AppDeps } from '../deps'

/**
 * Creates an email and password user on the server: public sign-up is disabled,
 * so the seed and the demo instances add their users here. It goes through
 * Better Auth's internal adapter, as its own sign-up and admin `create-user`
 * do, with the same password rules and hasher, so `/sign-in/email` accepts it.
 *
 * Better Auth writes through its own connection, so this cannot join a caller's
 * Drizzle transaction: a caller that fails afterwards must delete the user.
 */
export async function createCredentialUser(
  deps: Pick<AppDeps, 'auth'>,
  input: { email: string; password: string; name: string },
): Promise<{ userId: string }> {
  const ctx = await deps.auth.$context
  const { minPasswordLength, maxPasswordLength } = ctx.password.config
  if (input.password.length < minPasswordLength || input.password.length > maxPasswordLength) {
    throw new Error(
      `The password must be ${String(minPasswordLength)} to ${String(maxPasswordLength)} characters long.`,
    )
  }
  const hash = await ctx.password.hash(input.password)

  // Better Auth looks users up by their lowercased email.
  const created = await ctx.internalAdapter.createUser(
    { email: input.email.toLowerCase(), name: input.name, emailVerified: false },
    // Provisioned by the server, as the admin plugin's `create-user` does.
    { method: 'admin' },
  )
  try {
    await ctx.internalAdapter.linkAccount({
      providerId: 'credential',
      accountId: created.id,
      userId: created.id,
      password: hash,
    })
  } catch (error) {
    // No user without a way to sign in.
    await ctx.internalAdapter.deleteUser(created.id)
    throw error
  }
  return { userId: created.id }
}

/**
 * Makes a user a member of an organization. Users cannot invite or join through
 * Better Auth (those endpoints are disabled), so memberships are written here.
 */
export async function addMember(
  db: Db,
  input: { userId: string; organizationId: string; role: 'owner' },
): Promise<void> {
  await db.insert(member).values({ id: randomUUID(), ...input, createdAt: new Date() })
}

/**
 * Signs a user in from the server, e.g. right after creating a demo instance.
 * Returns the `Set-Cookie` headers to forward to the browser.
 */
export async function signIn(
  deps: Pick<AppDeps, 'auth'>,
  email: string,
  password: string,
): Promise<{ setCookie: string[] }> {
  const { headers } = await deps.auth.api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  })
  return { setCookie: headers.getSetCookie() }
}
