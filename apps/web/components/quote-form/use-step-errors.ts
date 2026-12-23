'use client'

import { useState } from 'react'
import { flushSync } from 'react-dom'
import type { ZodType } from 'zod'

/** The first message of each rejected field, by field name. */
type FieldErrors = Partial<Record<string, string>>

function fieldErrors(schema: ZodType, values: unknown): FieldErrors {
  const errors: FieldErrors = {}
  for (const { path, message } of schema.safeParse(values).error?.issues ?? []) {
    errors[String(path[0])] ??= message
  }
  return errors
}

/**
 * Focuses the first control in error, if there is one. `aria-invalid` sits on the control itself,
 * or on the radio group around it.
 */
export function focusFirstInvalid(container: HTMLElement): boolean {
  const invalid = container.querySelector<HTMLElement>('[aria-invalid="true"]')
  const control = invalid?.matches('[role="radiogroup"]')
    ? invalid.querySelector<HTMLElement>('input')
    : invalid
  control?.focus()
  return control != null
}

/** The errors of one step of the form, shown when the visitor tries to leave it. */
export function useStepErrors() {
  const [errors, setErrors] = useState<FieldErrors>({})
  return {
    errors,
    /** Whether `values` pass the step's schema. If not, focuses the first field in error. */
    validate: (form: HTMLFormElement, schema: ZodType, values: unknown): boolean => {
      const next = fieldErrors(schema, values)
      // The error must be in the page before the focus moves, to be read out with its field.
      flushSync(() => {
        setErrors(next)
      })
      if (Object.keys(next).length === 0) return true
      focusFirstInvalid(form)
      return false
    },
    /** Forgets the error of a field being corrected. */
    clearError: (field: string): void => {
      setErrors((current) => ({ ...current, [field]: undefined }))
    },
  }
}
