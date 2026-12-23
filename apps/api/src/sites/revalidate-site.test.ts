import { describe, expect, it, vi } from 'vitest'
import { RecordingRevalidator } from '../../test/fakes'
import { revalidateSite } from './revalidate-site'

describe('revalidateSite', () => {
  it('drops the cached pages of the site', async () => {
    const revalidator = new RecordingRevalidator()
    const log = { warn: vi.fn() }

    expect(await revalidateSite(revalidator, 'org-a', log)).toBe(true)

    expect(revalidator.calls).toEqual([['site:org-a']])
    expect(log.warn).not.toHaveBeenCalled()
  })

  it('logs a failure at warn instead of throwing', async () => {
    const error = new Error('web is down')
    const log = { warn: vi.fn() }

    const revalidator = { revalidate: () => Promise.reject(error) }
    expect(await revalidateSite(revalidator, 'org-a', log)).toBe(false)

    expect(log.warn).toHaveBeenCalledWith({ err: error, slug: 'org-a' }, expect.any(String))
  })
})
