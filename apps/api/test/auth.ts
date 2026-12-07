import { randomUUID } from 'node:crypto'
import { addMember, createCredentialUser, signIn } from '../src/auth/users'
import type { Db } from '../src/db/client'
import { organization } from '../src/db/schema'
import type { AppDeps } from '../src/deps'

/** The `Cookie` request header a browser sends back after these `Set-Cookie` headers. */
export function cookieHeader(setCookie: string | string[] | undefined): string {
  const values = typeof setCookie === 'string' ? [setCookie] : (setCookie ?? [])
  return values.map((value) => value.split(';')[0]).join('; ')
}

/** Inserts a bare organization (no member, no site) and returns its id. */
export async function insertOrganization(
  db: Db,
  input: { slug: string; name?: string },
): Promise<string> {
  const id = randomUUID()
  await db.insert(organization).values({
    id,
    slug: input.slug,
    name: input.name ?? input.slug,
    shortName: 'Test',
    trade: 'Menuiserie',
    city: 'Annecy',
    createdAt: new Date(),
  })
  return id
}

/**
 * An organization with its owner, signed in: `cookie` opens the workspace on
 * that organization (it is the session's active one). Every API test that
 * crosses organizations builds them with this.
 */
export async function createOrgWithOwner(
  deps: Pick<AppDeps, 'auth' | 'db'>,
  input: { slug: string; name?: string },
): Promise<{ orgId: string; userId: string; cookie: string }> {
  const orgId = await insertOrganization(deps.db, input)
  const email = `owner.${input.slug}@etabli.example`
  const password = randomUUID()
  const { userId } = await createCredentialUser(deps, { email, password, name: input.slug })
  await addMember(deps.db, { userId, organizationId: orgId, role: 'owner' })
  const { setCookie } = await signIn(deps, email, password)
  const cookie = cookieHeader(setCookie)
  await deps.auth.api.setActiveOrganization({
    headers: new Headers({ cookie }),
    body: { organizationId: orgId },
  })
  return { orgId, userId, cookie }
}
