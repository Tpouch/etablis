'use client'

import { useState, type ComponentProps } from 'react'

import { FieldFrame, useField, type FieldProps } from './text-field'

export type TextareaProps = Omit<ComponentProps<'textarea'>, 'name'> & FieldProps

/** Free text with a character counter when `maxLength` is set (Figma 6:45). */
export function Textarea({
  label,
  name,
  hint,
  error,
  id,
  className,
  maxLength,
  value,
  defaultValue,
  onChange,
  ...props
}: TextareaProps) {
  const { controlId, messageId, controlProps } = useField(id, { hint, error })
  const [typed, setTyped] = useState(typeof defaultValue === 'string' ? defaultValue : '')
  const count = typeof value === 'string' ? value.length : typed.length

  // The border sits on the box that also holds the counter, so focus is drawn with focus-within.
  const boxState =
    error === undefined
      ? 'border-border-control'
      : 'border-error outline-[1.5px] -outline-offset-[1.5px] outline-error'

  return (
    <FieldFrame
      label={label}
      hint={hint}
      error={error}
      controlId={controlId}
      messageId={messageId}
      className={className}
    >
      <div
        className={`flex flex-col gap-2 border bg-elevated p-4 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-focus ${boxState}`}
      >
        <textarea
          name={name}
          maxLength={maxLength}
          value={value}
          defaultValue={defaultValue}
          onChange={(event) => {
            setTyped(event.target.value)
            onChange?.(event)
          }}
          className="min-h-28 w-full resize-y bg-transparent text-body-m text-text shadow-none outline-none placeholder:text-text-tertiary"
          {...props}
          {...controlProps}
        />
        {maxLength !== undefined && (
          <p className="text-right text-label-s text-text-secondary">
            {count} / {maxLength}
          </p>
        )}
      </div>
    </FieldFrame>
  )
}
