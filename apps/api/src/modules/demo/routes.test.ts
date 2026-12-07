import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTestApp, testEnv } from '../../../test/app'

describe('demo module', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('runs the sweeper while the app runs, when enabled', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { app } = await createTestApp({ env: { ...testEnv(), DEMO_SWEEP_ENABLED: true } })

    await app.ready()
    expect(vi.getTimerCount()).toBe(1)
    await app.close()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not sweep when disabled', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { app } = await createTestApp({ env: { ...testEnv(), DEMO_SWEEP_ENABLED: false } })

    await app.ready()
    expect(vi.getTimerCount()).toBe(0)
  })
})
