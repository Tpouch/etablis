import { TIMEFRAMES, type Timeframe } from '@etabli/shared/enums'
import { NBSP, TIMEFRAME_LABELS } from '@etabli/shared/labels'
import { quoteTimeframeStepSchema } from '@etabli/shared/quote-request'
import { Clock } from 'lucide-react'

import { Choice } from '../ui/choice'
import { OptionRow } from './option-row'
import { StepFrame, type StepProps } from './step-frame'
import { useStepErrors } from './use-step-errors'

const DESCRIPTIONS: Record<Timeframe, string> = {
  asap: 'Réparation ou besoin urgent',
  within_month: 'Projet prêt, plans en tête',
  within_3_months: 'Le temps de finaliser les choix',
  no_date: 'Je me renseigne pour plus tard',
}

const OPTIONS = TIMEFRAMES.map((value) => ({
  value,
  label: TIMEFRAME_LABELS[value],
  description: DESCRIPTIONS[value],
  icon: Clock,
}))

/** Step 5. Skipping it answers "Pas de date précise", which the request needs to say. */
export function StepTimeframe({ draft, onChange, onContinue, onBack }: Readonly<StepProps>) {
  const { errors, validate, clearError } = useStepErrors()

  function choose(timeframe: Timeframe) {
    clearError('timeframe')
    onChange({ timeframe })
  }

  return (
    <StepFrame
      step={5}
      title={`Quand démarrer les travaux${NBSP}?`}
      lead="Une date approximative suffit. Nous vous proposerons un créneau de visite."
      onBack={onBack}
      onSkip={() => {
        choose('no_date')
        onContinue()
      }}
      onSubmit={(form) => {
        if (validate(form, quoteTimeframeStepSchema, draft)) onContinue()
      }}
    >
      <Choice
        name="timeframe"
        legend="Délai"
        hideLegend
        options={OPTIONS}
        value={draft.timeframe}
        onChange={choose}
        error={errors.timeframe}
      />
      <OptionRow
        label="Ma date dépend d'un autre chantier (vente, permis, autre artisan)"
        checked={draft.timeframeDependsOnOtherWork}
        onChange={(event) => {
          onChange({ timeframeDependsOnOtherWork: event.target.checked })
        }}
      />
    </StepFrame>
  )
}
