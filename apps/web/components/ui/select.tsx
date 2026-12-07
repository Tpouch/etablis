import { ChevronDown } from 'lucide-react'
import type { ComponentProps } from 'react'

import { FieldFrame, fieldControlClass, useField, type FieldProps } from './text-field'

export type SelectProps = Omit<ComponentProps<'select'>, 'name'> & FieldProps

/** A native select, styled (Figma 6:51): the browser keeps the keyboard and mobile pickers. */
export function Select({
  label,
  name,
  hint,
  error,
  id,
  className,
  children,
  ...props
}: SelectProps) {
  const { controlId, messageId, controlProps } = useField(id, { hint, error })
  return (
    <FieldFrame
      label={label}
      hint={hint}
      error={error}
      controlId={controlId}
      messageId={messageId}
      className={className}
    >
      <div className="relative">
        <select
          name={name}
          className={`h-13 appearance-none pr-12 pl-4 ${fieldControlClass(error)}`}
          {...props}
          {...controlProps}
        >
          {children}
        </select>
        <ChevronDown
          size={20}
          strokeWidth={1.8}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-text"
        />
      </div>
    </FieldFrame>
  )
}
