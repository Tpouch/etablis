import { CONTACT_PREFERENCES, type ContactPreference } from '@etabli/shared/enums'
import { CONTACT_PREFERENCE_LABELS, NBSP } from '@etabli/shared/labels'
import { quoteContactStepSchema } from '@etabli/shared/quote-request'
import { type LucideIcon, Mail, MessagesSquare, Phone } from 'lucide-react'
import { useId } from 'react'

import { TextField } from '../ui/text-field'
import { StepFrame, type StepProps } from './step-frame'
import { useStepErrors } from './use-step-errors'

const PREFERENCE_ICONS: Record<ContactPreference, LucideIcon> = {
  phone: Phone,
  email: Mail,
  any: MessagesSquare,
}

type ContactPreferenceFieldProps = {
  value: ContactPreference | undefined
  onChange: (value: ContactPreference) => void
  error: string | undefined
}

/** Native radios drawn as one segmented control (Figma 21:1969). */
function ContactPreferenceField({ value, onChange, error }: Readonly<ContactPreferenceFieldProps>) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div
      role="radiogroup"
      aria-labelledby={id}
      aria-invalid={error === undefined ? undefined : true}
      className="flex flex-col gap-3"
    >
      <p id={id} className="text-label-m">
        Votre préférence de contact *
      </p>
      <div className="flex gap-1 bg-sunken p-1 sm:w-fit">
        {CONTACT_PREFERENCES.map((preference) => {
          const Icon = PREFERENCE_ICONS[preference]
          return (
            <label
              key={preference}
              className="relative flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 px-2 text-label-s text-text-secondary has-checked:bg-elevated has-checked:text-text has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus sm:px-5"
            >
              <input
                type="radio"
                name="contactPreference"
                value={preference}
                checked={value === preference}
                onChange={() => {
                  onChange(preference)
                }}
                aria-describedby={error === undefined ? undefined : errorId}
                className="sr-only"
              />
              <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
              {CONTACT_PREFERENCE_LABELS[preference]}
            </label>
          )
        })}
      </div>
      {error !== undefined && (
        <p id={errorId} className="text-body-s text-error">
          {error}
        </p>
      )}
    </div>
  )
}

/** Step 6: who to call back, and how. */
export function StepContact({
  businessName,
  draft,
  onChange,
  onContinue,
  onBack,
}: Readonly<StepProps & { businessName: string }>) {
  const { errors, validate, clearError } = useStepErrors()

  function textField(name: 'name' | 'phone' | 'email') {
    return {
      name,
      required: true,
      value: draft[name],
      onChange: (event: { target: { value: string } }) => {
        clearError(name)
        onChange({ [name]: event.target.value })
      },
      error: errors[name],
    }
  }

  return (
    <StepFrame
      step={6}
      title={`Comment vous joindre${NBSP}?`}
      lead={`${businessName} vous recontacte personnellement pour convenir d'une visite.`}
      submitLabel="Vérifier ma demande"
      onBack={onBack}
      onSubmit={(form) => {
        if (validate(form, quoteContactStepSchema, draft)) onContinue()
      }}
    >
      <div className="flex flex-col gap-6 lg:flex-row">
        <TextField
          {...textField('name')}
          label="Prénom et nom *"
          autoComplete="name"
          className="flex-1"
        />
        <TextField
          {...textField('phone')}
          label="Téléphone *"
          type="tel"
          autoComplete="tel"
          className="flex-1"
        />
      </div>
      <TextField
        {...textField('email')}
        label="Adresse email *"
        type="email"
        autoComplete="email"
      />
      <ContactPreferenceField
        value={draft.contactPreference}
        onChange={(contactPreference) => {
          clearError('contactPreference')
          onChange({ contactPreference })
        }}
        error={errors.contactPreference}
      />
    </StepFrame>
  )
}
