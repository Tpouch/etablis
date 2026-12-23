import { eq } from 'drizzle-orm'
import { notFound } from '../refusal'
import type { Tx } from './client'
import { organization } from './schema'

/**
 * Makes the edits of one business wait for each other until the transaction ends, so each one
 * reads what the previous one wrote. Throws a 404 when the organization is gone (an ended demo).
 */
export async function lockOrganization(tx: Tx, organizationId: string): Promise<void> {
  const [locked] = await tx
    .select({ id: organization.id })
    .from(organization)
    .where(eq(organization.id, organizationId))
    // Weaker than `update`: rows that reference the organization can still be inserted.
    .for('no key update')
  if (!locked) throw notFound()
}
