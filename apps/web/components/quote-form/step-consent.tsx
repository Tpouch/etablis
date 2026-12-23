import { BUDGET_LABELS, NBSP, TIMEFRAME_LABELS } from '@etabli/shared/labels'
import { quoteConsentStepSchema, type QuoteRequestCreate } from '@etabli/shared/quote-request'
import { Eye, Pencil, Send } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, useState } from 'react'

import { Checkbox } from '../ui/checkbox'
import { fileKey, PhotoPreview } from '../ui/upload'
import { StepFrame, type StepProps } from './step-frame'
import { useStepErrors } from './use-step-errors'

/** The request as the visitor sees it before consenting to send it. */
export type ReviewedRequest = Omit<QuoteRequestCreate, 'consent' | 'website'>

type StepConsentProps = Pick<StepProps, 'onBack'> & {
  businessName: string
  request: ReviewedRequest
  photos: File[]
  /** Stands for the photos when there is none to show. */
  photosLabel: string
  /** Opens a step again, from its row of the recap. */
  onEdit: (step: number) => void
  /** `website` is the honeypot: absent unless a bot filled it. */
  onSend: (answers: { consent: boolean; website: string | undefined }) => void
  pending: boolean
  /** Why the last attempt failed. */
  failure: string | undefined
}

function focusOnMount(element: HTMLElement | null): void {
  element?.focus()
}

/** Step 7: the recap, the consent and the only submit of the form. */
export function StepConsent({
  businessName,
  request,
  photos,
  photosLabel,
  onEdit,
  onSend,
  onBack,
  pending,
  failure,
}: Readonly<StepConsentProps>) {
  const [consent, setConsent] = useState(false)
  const { errors, validate, clearError } = useStepErrors()
  const timeframe = TIMEFRAME_LABELS[request.timeframe]
  const rows: { label: string; step: number; value: ReactNode }[] = [
    { label: 'Type de travaux', step: 1, value: request.workType },
    { label: 'Description', step: 2, value: request.description },
    { label: 'Commune', step: 2, value: request.commune },
    { label: 'Budget', step: 4, value: BUDGET_LABELS[request.budget] },
    {
      label: 'Délai',
      step: 5,
      value: request.timeframeDependsOnOtherWork
        ? `${timeframe}, selon un autre chantier`
        : timeframe,
    },
    {
      label: 'Coordonnées',
      step: 6,
      value: `${request.name}, ${request.phone}, ${request.email}`,
    },
    {
      label: 'Photos',
      step: 3,
      value:
        photos.length === 0 ? (
          photosLabel
        ) : (
          <span className="flex flex-wrap gap-2">
            {photos.map((photo) => (
              <span key={fileKey(photo)} className="relative size-14 overflow-hidden bg-sunken">
                <PhotoPreview file={photo} />
              </span>
            ))}
          </span>
        ),
    },
  ]

  return (
    <StepFrame
      step={7}
      title={`Tout est bon${NBSP}?`}
      lead={`Relisez votre demande avant de l'envoyer à ${businessName}.`}
      submitLabel={pending ? 'Envoi en cours' : 'Envoyer ma demande'}
      submitIcon={Send}
      pending={pending}
      onBack={onBack}
      onSubmit={(form) => {
        if (!validate(form, quoteConsentStepSchema, { consent })) return
        const website = new FormData(form).get('website')
        onSend({ consent, website: typeof website === 'string' && website ? website : undefined })
      }}
    >
      <dl className="bg-surface px-4 lg:px-6">
        {rows.map(({ label, step, value }) => (
          <div
            key={label}
            className="flex flex-col gap-1 border-t border-border-subtle py-4 first:border-t-0 lg:flex-row lg:gap-6"
          >
            <dt className="shrink-0 text-label-s text-text-secondary lg:w-40 lg:pt-1">{label}</dt>
            <dd className="flex min-w-0 flex-1 items-start justify-between gap-4">
              <span className="min-w-0 text-body-m break-words whitespace-pre-line">{value}</span>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  onEdit(step)
                }}
                className="-m-3 flex shrink-0 items-center gap-1.5 p-3 text-label-s text-brand-strong underline-offset-4 hover:underline disabled:opacity-50"
              >
                <Pencil size={14} strokeWidth={1.8} aria-hidden="true" className="my-1" />
                <span className="sr-only lg:not-sr-only">Modifier</span>
                <span className="sr-only">{label}</span>
              </button>
            </dd>
          </div>
        ))}
      </dl>

      {/* Honeypot: out of sight, of the tab order and of screen readers, so only bots fill it. */}
      <div aria-hidden="true" className="sr-only">
        <label>
          <span>Site web</span>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <Checkbox
        name="consent"
        required
        checked={consent}
        disabled={pending}
        onChange={(event) => {
          clearError('consent')
          setConsent(event.target.checked)
        }}
        error={errors.consent}
        label={
          <>
            J'accepte que mes informations soient utilisées par {businessName} pour traiter ma
            demande de devis. Elles sont effacées à la fin de la démo (voir la{' '}
            {/* A new tab: leaving the page would lose the photos. */}
            <Link href="/confidentialite" target="_blank" className="underline underline-offset-4">
              politique de confidentialité<span className="sr-only"> (nouvel onglet)</span>
            </Link>
            ).
          </>
        }
      />

      <p className="flex gap-3 border border-border-strong p-4 text-body-s">
        <Eye
          size={18}
          strokeWidth={1.8}
          aria-hidden="true"
          className="shrink-0 text-brand-strong"
        />
        Mode démo{NBSP}: aucun email réel n'est envoyé. Le message apparaît dans la boîte de démo,
        données personnelles masquées.
      </p>

      {failure !== undefined && (
        <p
          ref={focusOnMount}
          tabIndex={-1}
          role="alert"
          className="border border-error p-4 text-body-m text-error shadow-none outline-none max-lg:scroll-mb-28"
        >
          {failure}
        </p>
      )}
    </StepFrame>
  )
}
