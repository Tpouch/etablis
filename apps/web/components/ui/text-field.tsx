import { useId, type ComponentProps, type ReactNode } from 'react'

/**
 * The props every labelled form control shares. A field shows its error but never moves focus:
 * on submit, the form moves focus to the first invalid field, so that its error is read out.
 */
export type FieldProps = {
  /** Always visible: fields never rely on a placeholder as their label. */
  label: string
  name: string
  /** Shown under the control while there is no error. */
  hint?: string
  /** Replaces the hint and marks the control invalid. */
  error?: string
}

/** Wiring between a control and the text under it, for `aria-describedby`. */
export function useField(
  id: string | undefined,
  { hint, error }: Pick<FieldProps, 'hint' | 'error'>,
) {
  const generatedId = useId()
  const controlId = id ?? generatedId
  const messageId = `${controlId}-message`
  const message = error ?? hint
  return {
    controlId,
    messageId,
    controlProps: {
      id: controlId,
      'aria-invalid': error === undefined ? undefined : true,
      'aria-describedby': message === undefined ? undefined : messageId,
    },
  }
}

/**
 * Border, focus and error styles shared by inputs and selects. The border is `border-control`
 * (3:1 on white, WCAG 1.4.11). Focus is an inset outline, so the global light band is dropped.
 */
export function fieldControlClass(error: string | undefined): string {
  const state =
    error === undefined
      ? 'border-border-control'
      : 'border-error outline-[1.5px] -outline-offset-[1.5px] outline-error'
  return (
    'w-full border bg-elevated text-body-m text-text placeholder:text-text-tertiary ' +
    `focus:shadow-none focus:outline-2 focus:-outline-offset-2 focus:outline-focus ${state}`
  )
}

type FieldFrameProps = Pick<FieldProps, 'label' | 'hint' | 'error'> & {
  controlId: string
  messageId: string
  className?: string
  children: ReactNode
}

/** Label above, control, then the error or the hint below (Figma 6:41). */
export function FieldFrame({
  label,
  hint,
  error,
  controlId,
  messageId,
  className,
  children,
}: FieldFrameProps) {
  return (
    <div className={`flex flex-col gap-2 ${className ?? ''}`}>
      <label htmlFor={controlId} className="text-label-s text-text">
        {label}
      </label>
      {children}
      {error === undefined ? (
        hint !== undefined && (
          <p id={messageId} className="text-body-s text-text-secondary">
            {hint}
          </p>
        )
      ) : (
        <p id={messageId} className="text-body-s text-error">
          {error}
        </p>
      )}
    </div>
  )
}

export type TextFieldProps = Omit<ComponentProps<'input'>, 'name'> & FieldProps

export function TextField({ label, name, hint, error, id, className, ...props }: TextFieldProps) {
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
      <input
        name={name}
        className={`h-13 px-4 ${fieldControlClass(error)}`}
        {...props}
        {...controlProps}
      />
    </FieldFrame>
  )
}
