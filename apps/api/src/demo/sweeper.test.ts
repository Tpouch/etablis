import { eq } from 'drizzle-orm'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestApp } from '../../test/app'
import { getTestDb, truncateAll } from '../../test/db'
import { seedDemoTemplates, warmUpSeed } from '../../test/demo'
import { FakeMailArchive, InMemoryStorage } from '../../test/fakes'
import { orgPrefix } from '../storage/keys'
import { demoInstance } from '../db/schema'
import type { AppDeps } from '../deps'
import { createInstance } from './create-instance'
import { startSweeper, sweepInstances } from './sweeper'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const NOW = new Date('2027-06-15T12:00:00Z')
const db = getTestDb()
beforeAll(() => warmUpSeed(db), 60_000)

async function setup(overrides: Partial<AppDeps> = {}) {
  const { deps } = await createTestApp({ now: () => NOW, ...overrides })
  await seedDemoTemplates(deps)
  return deps
}

/**
 * An instance started at `startedAt`, left (page closed) at `leftAt`, last used at `lastSeenAt`
 * (by default just now).
 */
async function instance(
  deps: AppDeps,
  startedAt: Date,
  leftAt: Date | null = null,
  lastSeenAt: Date = NOW,
) {
  const created = await createInstance({ ...deps, now: () => startedAt })
  await db
    .update(demoInstance)
    .set({ leftAt, lastSeenAt })
    .where(eq(demoInstance.id, created.instanceId))
  return created.instanceId
}

function mailTagged(tag: string) {
  return {
    id: tag,
    tags: [tag],
    from: { name: 'Établi', address: 'no-reply@etabli.devgoblin.fr' },
    to: [],
    subject: 'Nouvelle demande',
    snippet: '',
    createdAt: NOW.toISOString(),
    html: '',
    text: '',
  }
}

async function row(instanceId: string) {
  const [found] = await db.select().from(demoInstance).where(eq(demoInstance.id, instanceId))
  return found
}

async function endedAt(instanceId: string): Promise<Date | null | undefined> {
  return (await row(instanceId))?.endedAt
}

describe('sweepInstances', () => {
  beforeEach(async () => {
    await truncateAll(db)
  })

  it('destroys the expired instances and those left more than 15 minutes ago', async () => {
    const deps = await setup()
    const expired = await instance(deps, new Date(NOW.getTime() - 73 * HOUR))
    const left = await instance(deps, NOW, new Date(NOW.getTime() - 16 * MINUTE))
    const leftRecently = await instance(deps, NOW, new Date(NOW.getTime() - 5 * MINUTE))
    const active = await instance(deps, new Date(NOW.getTime() - 71 * HOUR))
    // Left, then back: the next session request cleared `left_at`.
    const back = await instance(deps, NOW, new Date(NOW.getTime() - 16 * MINUTE))
    await db.update(demoInstance).set({ leftAt: null }).where(eq(demoInstance.id, back))

    expect(await sweepInstances(deps)).toBe(2)

    expect(await endedAt(expired)).toEqual(NOW)
    expect(await endedAt(left)).toEqual(NOW)
    for (const id of [leftRecently, active, back]) expect(await endedAt(id)).toBeNull()
    // Ended instances are not swept again.
    expect(await sweepInstances(deps)).toBe(0)
  })

  it('destroys the instances left idle for more than 2 hours', async () => {
    const deps = await setup()
    const idle = await instance(
      deps,
      new Date(NOW.getTime() - 3 * HOUR),
      null,
      new Date(NOW.getTime() - 2 * HOUR - MINUTE),
    )
    const active = await instance(
      deps,
      new Date(NOW.getTime() - 3 * HOUR),
      null,
      new Date(NOW.getTime() - 2 * HOUR + MINUTE),
    )

    expect(await sweepInstances(deps)).toBe(1)

    expect(await endedAt(idle)).toEqual(NOW)
    expect(await endedAt(active)).toBeNull()
  })

  it('reads the idle lifetime from the environment', async () => {
    const deps = await setup()
    const startedAt = new Date(NOW.getTime() - HOUR)
    const idle = await instance(deps, startedAt, null, new Date(NOW.getTime() - 31 * MINUTE))

    expect(await sweepInstances({ ...deps, env: { ...deps.env, DEMO_IDLE_MINUTES: 30 } })).toBe(1)
    expect(await endedAt(idle)).toEqual(NOW)
  })

  it('destroys the other instances when one fails, and finishes it on the next sweep', async () => {
    class FailingMailArchive extends FakeMailArchive {
      failingTag = ''
      override async deleteByTag(tag: string): Promise<void> {
        if (tag === this.failingTag) throw new Error('Mailpit is down')
        await super.deleteByTag(tag)
      }
    }
    const mailArchive = new FailingMailArchive()
    const storage = new InMemoryStorage()
    const deps = await setup({ mailArchive, storage })
    const startedAt = new Date(NOW.getTime() - 73 * HOUR)
    const failing = await createInstance({ ...deps, now: () => startedAt })
    const other = await instance(deps, startedAt)
    mailArchive.failingTag = `demo-${failing.key}`
    mailArchive.messages.push(mailTagged(`demo-${failing.key}`))
    const filesOf = (orgIds: string[]) =>
      [...storage.files.keys()].filter((key) => orgIds.some((id) => key.startsWith(orgPrefix(id))))
    expect(filesOf(failing.organizationIds).length).toBeGreaterThan(0)

    await expect(sweepInstances(deps)).rejects.toThrow(AggregateError)

    // Ended, but its mails are still to delete.
    expect(await row(failing.instanceId)).toMatchObject({ endedAt: NOW, purgedAt: null })
    expect(await row(other)).toMatchObject({ endedAt: NOW, purgedAt: NOW })

    mailArchive.failingTag = ''
    expect(await sweepInstances(deps)).toBe(1)
    expect(await row(failing.instanceId)).toMatchObject({ purgedAt: NOW })
    expect(filesOf(failing.organizationIds)).toEqual([])
    expect(mailArchive.messages).toEqual([])
  })
})

describe('startSweeper', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  /** A sweep that runs until the test calls `finish`. */
  function pendingSweep() {
    const finishes: (() => void)[] = []
    const sweep = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishes.push(resolve)
        }),
    )
    const finish = () => {
      for (const resolve of finishes.splice(0)) resolve()
    }
    return { sweep, finish }
  }

  it('sweeps 5 minutes after the previous sweep ends, never two at once', async () => {
    const { sweep, finish } = pendingSweep()
    const stop = startSweeper(sweep, vi.fn())

    await vi.advanceTimersByTimeAsync(5 * MINUTE)
    expect(sweep).toHaveBeenCalledTimes(1)
    // A slow sweep: no other one starts meanwhile.
    await vi.advanceTimersByTimeAsync(20 * MINUTE)
    expect(sweep).toHaveBeenCalledTimes(1)

    finish()
    await vi.advanceTimersByTimeAsync(5 * MINUTE)
    expect(sweep).toHaveBeenCalledTimes(2)
    finish()
    await stop()
  })

  it('waits for the running sweep when stopped, then sweeps no more', async () => {
    const { sweep, finish } = pendingSweep()
    const stop = startSweeper(sweep, vi.fn())
    await vi.advanceTimersByTimeAsync(5 * MINUTE)

    let stopped = false
    const stopping = stop().then(() => {
      stopped = true
    })
    await vi.advanceTimersByTimeAsync(0)
    expect(stopped).toBe(false)
    finish()
    await stopping

    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(60 * MINUTE)
    expect(sweep).toHaveBeenCalledTimes(1)
  })

  it('reports a failed sweep and keeps sweeping', async () => {
    const error = new Error('database down')
    const sweep = vi.fn(() => Promise.reject(error))
    const onError = vi.fn()
    const stop = startSweeper(sweep, onError)

    await vi.advanceTimersByTimeAsync(10 * MINUTE)

    expect(onError).toHaveBeenCalledWith(error)
    expect(sweep).toHaveBeenCalledTimes(2)
    await stop()
  })
})
