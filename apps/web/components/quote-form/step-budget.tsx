import { BUDGETS, type Budget } from '@etabli/shared/enums'
import { BUDGET_LABELS, NBSP } from '@etabli/shared/labels'
import { quoteBudgetStepSchema } from '@etabli/shared/quote-request'
import { Euro } from 'lucide-react'

import { Choice } from '../ui/choice'
import { OptionRow } from './option-row'
import { StepFrame, type StepProps } from './step-frame'
import { useStepErrors } from './use-step-errors'

/** Worded for any trade: the showcase sites are not all joiners. */
const DESCRIPTIONS: Record<Exclude<Budget, 'unknown'>, string> = {
  lt_2k: 'Petits travaux, réparation, pose',
  '2k_5k': 'Un ouvrage simple',
  '5k_10k': 'Un projet sur mesure',
  gt_10k: 'Un chantier complet',
}

const OPTIONS = BUDGETS.filter((budget) => budget !== 'unknown').map((value) => ({
  value,
  label: BUDGET_LABELS[value],
  description: DESCRIPTIONS[value],
  icon: Euro,
}))

/** Step 4. Skipping it answers "Je ne sais pas encore", which the request needs to say. */
export function StepBudget({ draft, onChange, onContinue, onBack }: Readonly<StepProps>) {
  const { errors, validate, clearError } = useStepErrors()
  const unknown = draft.budget === 'unknown'

  function choose(budget: Budget | undefined) {
    clearError('budget')
    onChange({ budget })
  }

  return (
    <StepFrame
      step={4}
      title={`Quel budget envisagez-vous${NBSP}?`}
      lead="Une fourchette nous aide à proposer les bons matériaux. Elle ne vous engage à rien."
      onBack={onBack}
      onSkip={() => {
        choose('unknown')
        onContinue()
      }}
      onSubmit={(form) => {
        if (validate(form, quoteBudgetStepSchema, draft)) onContinue()
      }}
    >
      <Choice
        name="budget"
        legend="Budget"
        hideLegend
        options={OPTIONS}
        value={draft.budget === 'unknown' ? undefined : draft.budget}
        onChange={choose}
        error={errors.budget}
      />
      <OptionRow
        label="Je ne sais pas encore, j'aimerais un conseil"
        checked={unknown}
        onChange={() => {
          choose(unknown ? undefined : 'unknown')
        }}
      />
    </StepFrame>
  )
}
