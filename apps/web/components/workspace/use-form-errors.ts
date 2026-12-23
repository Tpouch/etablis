'use client'

import { type RefObject, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { ZodError } from 'zod'

import { focusFirstInvalid } from '../quote-form/use-step-errors'

/** The error of the field at `path`, such as `services.0.title`, or of a value inside it. */
export type ErrorAt = (path: string) => string | undefined

/** The errors of a whole form against its shared schema, shown when the user submits it. */
export function useFormErrors(): {
  formRef: RefObject<HTMLFormElement | null>
  errorAt: ErrorAt
  /** Shows the errors and focuses the first field in error. No error clears them all. */
  showErrors: (error: ZodError | undefined) => void
} {
  const formRef = useRef<HTMLFormElement>(null)
  const [issues, setIssues] = useState<{ path: string; message: string }[]>([])
  return {
    formRef,
    errorAt: (path) =>
      issues.find((issue) => issue.path === path || issue.path.startsWith(`${path}.`))?.message,
    showErrors: (error) => {
      // The error must be in the page before the focus moves, to be read out with its field.
      flushSync(() => {
        setIssues(
          (error?.issues ?? []).map(({ path, message }) => ({ path: path.join('.'), message })),
        )
      })
      if (formRef.current !== null) focusFirstInvalid(formRef.current)
    },
  }
}
