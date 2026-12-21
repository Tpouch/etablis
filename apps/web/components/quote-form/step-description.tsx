import { NBSP } from '@etabli/shared/labels'
import { quoteDescriptionStepSchema } from '@etabli/shared/quote-request'

import { TextField } from '../ui/text-field'
import { Textarea } from '../ui/textarea'
import { StepFrame, type StepProps } from './step-frame'
import { useStepErrors } from './use-step-errors'

/** Step 2: the project in the visitor's words, and where it is. */
export function StepDescription({ draft, onChange, onContinue, onBack }: Readonly<StepProps>) {
  const { errors, validate, clearError } = useStepErrors()
  return (
    <StepFrame
      step={2}
      title="Parlez-nous de votre projet"
      lead={`Quelques lignes suffisent${NBSP}: nous affinerons ensemble lors de la visite.`}
      onBack={onBack}
      onSubmit={(form) => {
        if (validate(form, quoteDescriptionStepSchema, draft)) onContinue()
      }}
    >
      <Textarea
        name="description"
        label="Décrivez votre projet *"
        hint={`Dimensions, matériaux, contraintes d'accès${NBSP}: plus c'est précis, plus le devis sera juste.`}
        required
        maxLength={2000}
        value={draft.description}
        onChange={(event) => {
          clearError('description')
          onChange({ description: event.target.value })
        }}
        error={errors.description}
      />
      <TextField
        name="commune"
        label="Commune du chantier *"
        hint="Pour vérifier que vous êtes dans notre zone."
        required
        autoComplete="address-level2"
        value={draft.commune}
        onChange={(event) => {
          clearError('commune')
          onChange({ commune: event.target.value })
        }}
        error={errors.commune}
        className="lg:w-1/2"
      />
    </StepFrame>
  )
}
