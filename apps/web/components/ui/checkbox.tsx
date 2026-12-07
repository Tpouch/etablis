import { Check } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import { useField } from './text-field'

export type CheckboxProps = Omit<ComponentProps<'input'>, 'type'> & {
  label: ReactNode
  /**
   * Shown under the label and marks the checkbox invalid. On submit, the form moves focus to the
   * first invalid field. The 1.5 px graphite border already passes 3:1 (WCAG 1.4.11).
   */
  error?: string
}

/** A native 22 px checkbox; the whole label is the click target (Figma 5:111). */
export function Checkbox({ label, error, id, className, ...props }: CheckboxProps) {
  const { messageId, controlProps } = useField(id, { error })
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ''}`}>
      <label className="flex cursor-pointer items-start gap-3">
        <span className="relative grid size-[22px] shrink-0 place-items-center">
          <input
            type="checkbox"
            className={`peer absolute inset-0 cursor-pointer appearance-none border-[1.5px] bg-elevated checked:border-inverse checked:bg-inverse ${
              error === undefined ? 'border-border-strong' : 'border-error'
            }`}
            {...props}
            {...controlProps}
          />
          <Check
            size={16}
            strokeWidth={1.8}
            aria-hidden="true"
            className="pointer-events-none invisible relative text-text-inverse peer-checked:visible"
          />
        </span>
        <span className="pt-px text-body-s text-text">{label}</span>
      </label>
      {error !== undefined && (
        <p id={messageId} className="pl-[34px] text-body-s text-error">
          {error}
        </p>
      )}
    </div>
  )
}
