import { randomUUID } from 'node:crypto'
import type { Db } from '../src/db/client'
import { organization } from '../src/db/schema'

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
