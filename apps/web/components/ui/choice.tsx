import { Check, type LucideIcon } from 'lucide-react'
import { useId } from 'react'

export type ChoiceOption<T extends string> = {
  value: T
  label: string
  description?: string
  icon?: LucideIcon
}

export type ChoiceProps<T extends string> = {
  name: string
  /** Names the group. Hide it visually only when a visible heading already says the same. */
  legend: string
  hideLegend?: boolean
  options: readonly ChoiceOption<T>[]
  value: T | undefined
  onChange: (value: T) => void
  error?: string
  /** Columns from the `lg` breakpoint; one column on mobile, two from `sm`. */
  columns?: 2 | 3
}

const GRID = {
  2: 'grid gap-3 sm:grid-cols-2',
  3: 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3',
} as const

/**
 * A radio group drawn as tiles (Figma 6:81): native radios, so the arrow keys work. An error marks
 * the group invalid and describes every radio. On submit, the form moves focus to the first
 * invalid field.
 */
export function Choice<T extends string>({
  name,
  legend,
  hideLegend = false,
  options,
  value,
  onChange,
  error,
  columns = 2,
}: Readonly<ChoiceProps<T>>) {
  const id = useId()
  const errorId = `${id}-error`
  const legendId = `${id}-legend`

  return (
    // A radiogroup rather than a fieldset, so that it can carry aria-invalid: ARIA supports it on
    // a radiogroup, not on a radio or a group. The error describes each radio, not the group too,
    // so it is read out once.
    <div
      role="radiogroup"
      aria-labelledby={legendId}
      aria-invalid={error === undefined ? undefined : true}
      className="min-w-0"
    >
      <p id={legendId} className={hideLegend ? 'sr-only' : 'mb-3 text-label-s text-text'}>
        {legend}
      </p>
      <div className={GRID[columns]}>
        {options.map((option, index) => {
          const labelId = `${id}-${String(index)}-label`
          const descriptionId = `${id}-${String(index)}-description`
          const Icon = option.icon
          const describedBy = [
            option.description === undefined ? null : descriptionId,
            error === undefined ? null : errorId,
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <label
              key={option.value}
              className="group flex cursor-pointer flex-col gap-5 border border-border-control bg-elevated p-5 has-checked:border-2 has-checked:border-brand has-checked:p-[19px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus"
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={value === option.value}
                onChange={() => {
                  onChange(option.value)
                }}
                aria-labelledby={labelId}
                aria-describedby={describedBy === '' ? undefined : describedBy}
                className="sr-only"
              />
              <span className="flex items-start justify-between">
                <span className="flex size-12 items-center justify-center text-brand">
                  {Icon && <Icon size={22} strokeWidth={1.8} aria-hidden="true" />}
                </span>
                <span className="flex size-6 items-center justify-center border-[1.5px] border-border-strong group-has-checked:border-brand group-has-checked:bg-brand">
                  <Check
                    size={14}
                    strokeWidth={1.8}
                    aria-hidden="true"
                    className="invisible text-on-brand group-has-checked:visible"
                  />
                </span>
              </span>
              <span className="flex flex-col gap-1">
                <span id={labelId} className="text-heading-s text-text">
                  {option.label}
                </span>
                {option.description !== undefined && (
                  <span id={descriptionId} className="text-body-s text-text-secondary">
                    {option.description}
                  </span>
                )}
              </span>
            </label>
          )
        })}
      </div>
      {error !== undefined && (
        <p id={errorId} className="mt-3 text-body-s text-error">
          {error}
        </p>
      )}
    </div>
  )
}
