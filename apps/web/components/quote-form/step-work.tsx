import { quoteWorkStepSchema } from '@etabli/shared/quote-request'
import type { SiteView } from '@etabli/shared/site'
import { NBSP } from '@etabli/shared/labels'
import { Ellipsis, Hammer } from 'lucide-react'

import { Choice, type ChoiceOption } from '../ui/choice'
import { StepFrame, type StepProps } from './step-frame'
import type { QuoteDraft } from './use-quote-draft'
import { useStepErrors } from './use-step-errors'

type Services = SiteView['services']

const OTHER_PROJECT = 'Autre projet'
/** Stands for the `null` service id, which a radio cannot carry. */
const OTHER_VALUE = 'autre'

/**
 * The step 1 answer as the API takes it. `undefined` when nothing is chosen, or when the service
 * chosen earlier is no longer on the site.
 */
export function chosenWork(services: Services, serviceId: QuoteDraft['serviceId']) {
  if (serviceId === undefined) return undefined
  if (serviceId === null) return { serviceId, workType: OTHER_PROJECT }
  const service = services.find(({ id }) => id === serviceId)
  return service && { serviceId, workType: service.title }
}

type StepWorkProps = Omit<StepProps, 'onBack'> & {
  services: Services
  /** Why the API refused the service sent, until another one is chosen. */
  refusal?: string
  /** The services are being read again. */
  pending?: boolean
}

/** Step 1: the services of the business, or something else. */
export function StepWork({
  services,
  draft,
  onChange,
  onContinue,
  refusal,
  pending,
}: Readonly<StepWorkProps>) {
  const { errors, validate, clearError } = useStepErrors()
  const work = chosenWork(services, draft.serviceId)
  const options: ChoiceOption<string>[] = [
    ...services.map(({ id, title, description }) => ({
      value: id,
      label: title,
      description: description === '' ? undefined : description,
      icon: Hammer,
    })),
    {
      value: OTHER_VALUE,
      label: OTHER_PROJECT,
      description: "Décrivez-le à l'étape suivante",
      icon: Ellipsis,
    },
  ]

  return (
    <StepFrame
      step={1}
      title={`Quel type de travaux${NBSP}?`}
      lead="Choisissez la catégorie la plus proche de votre projet."
      pending={pending}
      onSubmit={(form) => {
        if (validate(form, quoteWorkStepSchema, work ?? {})) onContinue()
      }}
    >
      <Choice
        name="serviceId"
        legend="Type de travaux"
        hideLegend
        columns={3}
        options={options}
        value={work && (work.serviceId ?? OTHER_VALUE)}
        onChange={(value) => {
          clearError('serviceId')
          onChange({ serviceId: value === OTHER_VALUE ? null : value })
        }}
        error={errors.serviceId ?? refusal}
      />
    </StepFrame>
  )
}
