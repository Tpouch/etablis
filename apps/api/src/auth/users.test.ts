import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../../test/app'
import { getTestDb, truncateAll } from '../../test/db'
import { account, user } from '../db/schema'
import { createCredentialUser } from './users'

describe('createCredentialUser', () => {
  beforeEach(async () => {
    await truncateAll(getTestDb())
  })

  it('stores the email lowercased, and signs in with either case', async () => {
    const { deps } = await createTestApp()
    const password = randomUUID()

    const { userId } = await createCredentialUser(deps, {
      email: 'Julien.Morel@Lambert.Example',
      password,
      name: 'Julien Morel',
    })

    const [stored] = await deps.db.select().from(user).where(eq(user.id, userId))
    expect(stored?.email).toBe('julien.morel@lambert.example')
    for (const email of ['Julien.Morel@Lambert.Example', 'julien.morel@lambert.example']) {
      const signedIn = await deps.auth.api.signInEmail({ body: { email, password } })
      expect(signedIn.user.id).toBe(userId)
    }
  })

  it('stores a hash, never the password', async () => {
    const { deps } = await createTestApp()
    const password = randomUUID()

    const { userId } = await createCredentialUser(deps, {
      email: 'julien@lambert.example',
      password,
      name: 'Julien',
    })

    const [credential] = await deps.db.select().from(account).where(eq(account.userId, userId))
    expect(credential?.providerId).toBe('credential')
    expect(credential?.password).toBeTruthy()
    expect(credential?.password).not.toContain(password)
  })

  it('refuses a password shorter than Better Auth allows, and creates nothing', async () => {
    const { deps } = await createTestApp()

    await expect(
      createCredentialUser(deps, { email: 'julien@lambert.example', password: 'short', name: 'J' }),
    ).rejects.toThrow(/password/i)

    expect(await deps.db.select().from(user)).toHaveLength(0)
  })
})
