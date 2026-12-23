import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { draftKey, EMPTY_DRAFT, useQuoteDraft } from './use-quote-draft'

const SLUG = 'menuiserie-lambert'

describe('useQuoteDraft', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
  })

  it('keeps the draft across a remount', () => {
    const first = renderHook(() => useQuoteDraft(SLUG))
    act(() => {
      first.result.current.update({ commune: 'Seynod' })
      first.result.current.update({ budget: '5k_10k' })
    })
    first.unmount()

    const { result } = renderHook(() => useQuoteDraft(SLUG))
    expect(result.current.draft).toEqual({ ...EMPTY_DRAFT, commune: 'Seynod', budget: '5k_10k' })
  })

  it('keeps one draft per site', () => {
    const lambert = renderHook(() => useQuoteDraft(SLUG))
    const morel = renderHook(() => useQuoteDraft('paysages-morel'))
    act(() => {
      lambert.result.current.update({ commune: 'Seynod' })
    })

    expect(morel.result.current.draft).toEqual(EMPTY_DRAFT)
  })

  it('empties the storage on clear', () => {
    const { result } = renderHook(() => useQuoteDraft(SLUG))
    act(() => {
      result.current.update({ name: 'Claire Martin' })
    })
    expect(sessionStorage.getItem(draftKey(SLUG))).toContain('Claire Martin')

    act(() => {
      result.current.clear()
    })
    expect(sessionStorage.getItem(draftKey(SLUG))).toBeNull()
    expect(result.current.draft).toEqual(EMPTY_DRAFT)
  })

  it.each(['{', 'null', '[]'])('starts over from an unreadable draft: %s', (stored) => {
    sessionStorage.setItem(draftKey(SLUG), stored)

    expect(renderHook(() => useQuoteDraft(SLUG)).result.current.draft).toEqual(EMPTY_DRAFT)
  })

  it('drops only the stored answers it does not know', () => {
    sessionStorage.setItem(draftKey(SLUG), JSON.stringify({ commune: 'Seynod', budget: 'cher' }))

    const { result } = renderHook(() => useQuoteDraft(SLUG))
    expect(result.current.draft).toEqual({ ...EMPTY_DRAFT, commune: 'Seynod' })
  })

  it('keeps the draft for the page when the browser refuses to store it', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const { result } = renderHook(() => useQuoteDraft(SLUG))
    act(() => {
      result.current.update({ commune: 'Seynod' })
    })
    expect(result.current.draft.commune).toBe('Seynod')

    act(() => {
      result.current.clear()
    })
    expect(result.current.draft).toEqual(EMPTY_DRAFT)
  })
})
