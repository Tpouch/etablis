import { eq } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../../test/app'
import { getTestDb, truncateAll } from '../../test/db'
import { seedDemoTemplates, warmUpSeed } from '../../test/demo'
import { demoInstance } from '../db/schema'
import { recordDemoActivity } from './activity'
import { createInstance } from './create-instance'

const NOW = new Date('2027-06-15T12:00:00Z')
const SECOND = 1000
const db = getTestDb()
beforeAll(() => warmUpSeed(db), 60_000)

async function setup() {
  const { deps } = await createTestApp({ now: () => NOW })
  await seedDemoTemplates(deps)
  const { instanceId } = await createInstance(deps)
  const seenAt = (at: Date) => recordDemoActivity({ ...deps, now: () => at }, instanceId)
  const row = async () => {
    const [found] = await db.select().from(demoInstance).where(eq(demoInstance.id, instanceId))
    return found
  }
  return { instanceId, seenAt, row }
}

describe('recordDemoActivity', () => {
  beforeEach(async () => {
    await truncateAll(db)
  })

  it('moves last_seen_at at most once a minute', async () => {
    const { seenAt, row } = await setup()

    await seenAt(new Date(NOW.getTime() + 30 * SECOND))
    expect((await row())?.lastSeenAt).toEqual(NOW)

    const later = new Date(NOW.getTime() + 61 * SECOND)
    await seenAt(later)
    expect((await row())?.lastSeenAt).toEqual(later)
  })

  it('clears left_at at once', async () => {
    const { instanceId, seenAt, row } = await setup()
    await db.update(demoInstance).set({ leftAt: NOW }).where(eq(demoInstance.id, instanceId))

    const soon = new Date(NOW.getTime() + 10 * SECOND)
    await seenAt(soon)

    expect(await row()).toMatchObject({ leftAt: null, lastSeenAt: soon })
  })
})
