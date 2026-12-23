'use client'

import { type ReactNode, useState, useTransition } from 'react'

/** Runs a write that is not a form of its own, and tells how it went where `notice` is put. */
export function useAction(): {
  pending: boolean
  /** `send` answers why it failed, or `null`. */
  run: (send: () => Promise<string | null>, success: string) => void
  notice: ReactNode
} {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState('')
  return {
    pending,
    run: (send, success) => {
      setError(null)
      setDone('')
      startTransition(async () => {
        const failure = await send()
        setError(failure)
        if (failure === null) setDone(success)
      })
    },
    notice: (
      <>
        <output className="text-body-s text-success empty:sr-only">{done}</output>
        {error !== null && (
          <p role="alert" className="text-body-s text-error">
            {error}
          </p>
        )}
      </>
    ),
  }
}
