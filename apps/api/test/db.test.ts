import { sql } from 'drizzle-orm'
import { beforeEach, describe, expect, inject, it } from 'vitest'
import { runMigrations } from '../src/db/migrate'
import { organization, quoteRequest } from '../src/db/schema'
import { getTestDb, truncateAll } from './db'
import { staleTestDatabases, withDatabase } from './global-setup'

const db = getTestDb()

describe('test database', () => {
  beforeEach(async () => {
    await truncateAll(db)
  })

  it('answers queries on its own database, never the dev one', async () => {
    const { rows } = await db.execute<{ one: number; name: string }>(
      sql`select 1 as one, current_database() as name`,
    )

    expect(rows[0]?.one).toBe(1)
    expect(rows[0]?.name).toMatch(/^etabli_test_\d+_[a-z0-9]+_\d+$/)
  })

  it('empties business tables with truncateAll', async () => {
    await db.insert(organization).values({
      id: 'org-1',
      name: 'Menuiserie Test',
      slug: 'menuiserie-test',
      shortName: 'Test',
      trade: 'Menuiserie',
      city: 'Annecy',
      createdAt: new Date(),
    })
    await db.insert(quoteRequest).values({
      organizationId: 'org-1',
      reference: 'DEV-2026-0001',
      workType: 'Escalier',
      description: 'Un escalier en chêne pour la maison.',
      commune: 'Annecy',
      budget: 'unknown',
      timeframe: 'asap',
      name: 'Claire Martin',
      email: 'claire@mail.example',
      phone: '06 39 98 12 34',
      contactPreference: 'any',
      consentAt: new Date(),
    })

    await truncateAll(db)

    expect(await db.$count(quoteRequest)).toBe(0)
    expect(await db.$count(organization)).toBe(0)
  })

  it('treats an up-to-date database as already migrated', async () => {
    const { rows } = await db.execute<{ name: string }>(sql`select current_database() as name`)
    const url = withDatabase(inject('testDatabaseUrl'), rows[0]?.name ?? '')

    await expect(runMigrations(url)).resolves.toBeUndefined()
  })

  it('finds the databases of finished runs only', () => {
    const alive = (pid: number) => pid === 200

    const stale = staleTestDatabases(
      [
        'etabli_test_100_k3x9_template',
        'etabli_test_100_k3x9_1',
        'etabli_test_200_p7q2_1',
        'etabli_test_1a2b3c4d_1',
        'etabli',
      ],
      alive,
    )

    expect(stale).toEqual(['etabli_test_100_k3x9_template', 'etabli_test_100_k3x9_1'])
  })
})
