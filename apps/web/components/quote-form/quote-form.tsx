'use client'

import {
  quoteBudgetStepSchema,
  quoteContactStepSchema,
  quoteDescriptionStepSchema,
  type QuoteRequestCreate,
  quoteRequestCreateSchema,
  quoteTimeframeStepSchema,
} from '@etabli/shared/quote-request'
import type { SiteView } from '@etabli/shared/site'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import { Button } from '../ui/button'
import { QuoteSummary } from './quote-summary'
import { StepBudget } from './step-budget'
import { StepConsent } from './step-consent'
import { StepContact } from './step-contact'
import { StepDescription } from './step-description'
import { STEP_COUNT } from './step-frame'
import { StepPhotos } from './step-photos'
import { StepTimeframe } from './step-timeframe'
import { chosenWork, StepWork } from './step-work'
import { submitQuote } from './submit-quote'
import { useQuoteDraft } from './use-quote-draft'
import { focusFirstInvalid } from './use-step-errors'

const PHOTOS_STEP = 3

/** `?etape=1..7`; anything else is the first step. */
function requestedStep(value: string | null): number {
  return value !== null && /^[1-7]$/.test(value) ? Number(value) : 1
}

function countPhotos(count: number): string {
  if (count === 0) return 'Aucune photo'
  return `${String(count)} ${count > 1 ? 'photos' : 'photo'}`
}

function stepUrl(step: number): string {
  return `?etape=${String(step)}`
}

/** Corrects the current history entry, where `goToStep` adds one. */
function rewriteStep(step: number): void {
  globalThis.history.replaceState(null, '', stepUrl(step))
}

/**
 * Goes to a step without asking the server for the page again: Next.js feeds `pushState` to
 * `useSearchParams`, and the browser's Back button returns to the previous step.
 */
function goToStep(step: number): void {
  globalThis.history.pushState(null, '', stepUrl(step))
}

/**
 * The quote request form: seven steps, one request sent at the end. The answers are kept for the
 * tab; the photos only in memory, so a reload asks for them again.
 */
export function QuoteForm({ site }: Readonly<{ site: SiteView }>) {
  const { organization, services } = site
  const router = useRouter()
  const searchParams = useSearchParams()
  const { draft: stored, ready, update, clear } = useQuoteDraft(organization.slug)
  const [photos, setPhotos] = useState<File[]>([])
  // The service whose link led here. It wins over an earlier draft until step 1 is answered.
  const [linkedService, setLinkedService] = useState(() => {
    const id = searchParams.get('prestation')
    return services.some((service) => service.id === id) ? (id ?? undefined) : undefined
  })
  const [status, setStatus] = useState<'editing' | 'sending' | 'sent'>('editing')
  const [failure, setFailure] = useState<string>()
  // Why the API refused the service, shown on step 1.
  const [refusal, setRefusal] = useState<string>()
  const [refreshing, startRefresh] = useTransition()
  // Set at once, unlike the state: a second click comes before the button is rendered disabled.
  const sendingRef = useRef(false)
  const stepRef = useRef<HTMLDivElement>(null)
  // The last attempt: sent again unchanged, it keeps its id and is recorded once.
  const attempt = useRef<{ id: string; answers: string; photos: File[] }>(undefined)

  const draft = linkedService === undefined ? stored : { ...stored, serviceId: linkedService }
  const work = chosenWork(services, draft.serviceId)
  const lostPhotos = photos.length === 0 && draft.photoCount > 0
  const photosLabel = lostPhotos ? 'À ajouter de nouveau' : countPhotos(photos.length)

  // A step opens only once those before it are answered, whatever the URL says.
  const answered = [
    work !== undefined,
    quoteDescriptionStepSchema.safeParse(draft).success,
    true, // The photos are optional.
    quoteBudgetStepSchema.safeParse(draft).success,
    quoteTimeframeStepSchema.safeParse(draft).success,
    quoteContactStepSchema.safeParse(draft).success,
  ]
  const firstUnanswered = answered.includes(false) ? answered.indexOf(false) + 1 : STEP_COUNT
  const requested = requestedStep(searchParams.get('etape'))
  const step = ready ? Math.min(requested, firstUnanswered) : requested

  // The URL then names the step shown. Left as it was, it would open the later step as soon as
  // the answer being typed is valid. Once sent, the empty draft must not change it.
  useEffect(() => {
    if (ready && status === 'editing' && requested !== step) rewriteStep(step)
  }, [ready, status, requested, step])

  // A refused service means the page is out of date. Next.js reloads it whole, photos lost, when
  // the URL changes during a refresh: start once the URL is right, and hold "Continuer" until done.
  const outdated = refusal !== undefined && requested === step
  useEffect(() => {
    if (!outdated) return
    startRefresh(() => {
      router.refresh()
    })
  }, [outdated, router])

  // The reason of a failed attempt goes away with the last step.
  const [previousStep, setPreviousStep] = useState(step)
  if (previousStep !== step) {
    setPreviousStep(step)
    if (previousStep === STEP_COUNT) setFailure(undefined)
  }

  function focusHeading() {
    stepRef.current?.querySelector('h1')?.focus()
  }

  // On a step change, not on arrival: the page then starts from its top, like any other.
  const shownStep = useRef(step)
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    if (stepRef.current && !focusFirstInvalid(stepRef.current)) focusHeading()
  }, [step])

  function changePhotos(next: File[]) {
    setPhotos(next)
    update({ photoCount: next.length })
  }

  /** The link that led here has done its work: a reload must not bring its service back. */
  function dropLinkedService() {
    if (linkedService === undefined) return
    setLinkedService(undefined)
    rewriteStep(1)
  }

  async function send(request: QuoteRequestCreate) {
    if (sendingRef.current) return
    sendingRef.current = true
    setStatus('sending')
    setFailure(undefined)
    const answers = JSON.stringify(request)
    if (attempt.current?.answers !== answers || attempt.current.photos !== photos) {
      attempt.current = { id: crypto.randomUUID(), answers, photos }
    }
    const submission = { ...request, submissionId: attempt.current.id }
    const result = await submitQuote(organization.slug, submission, photos)
    if (result.ok) {
      setStatus('sent')
      clear()
      router.replace(`/devis/confirmation?ref=${encodeURIComponent(result.reference)}`)
    } else {
      sendingRef.current = false
      setStatus('editing')
      if (result.path?.[0] === 'serviceId') {
        // Hidden or deleted since the page was loaded. Without a service, step 1 opens again.
        setRefusal(result.message)
        setLinkedService(undefined)
        update({ serviceId: undefined })
      } else {
        setFailure(result.message)
      }
    }
  }

  function renderStep() {
    const props = {
      draft,
      onChange: update,
      onContinue: () => {
        goToStep(step + 1)
      },
      onBack: () => {
        goToStep(step - 1)
      },
    }
    switch (step) {
      case 1:
        return (
          <StepWork
            {...props}
            services={services}
            refusal={refusal}
            pending={refreshing}
            onChange={(patch) => {
              setRefusal(undefined)
              dropLinkedService()
              update(patch)
            }}
            onContinue={() => {
              dropLinkedService()
              update({ serviceId: draft.serviceId })
              props.onContinue()
            }}
          />
        )
      case 2:
        return <StepDescription {...props} />
      case PHOTOS_STEP:
        return (
          <StepPhotos
            {...props}
            photos={photos}
            onPhotosChange={changePhotos}
            onContinue={() => {
              // Moving on without the lost photos is a choice: stop asking for them.
              changePhotos(photos)
              props.onContinue()
            }}
          />
        )
      case 4:
        return <StepBudget {...props} />
      case 5:
        return <StepTimeframe {...props} />
      case 6:
        return <StepContact {...props} businessName={organization.name} />
      default: {
        // Always valid here: this step opens only once every answer is.
        const request = quoteRequestCreateSchema
          .omit({ consent: true, website: true })
          .safeParse({ ...draft, ...work })
        return (
          request.success && (
            <StepConsent
              businessName={organization.name}
              request={request.data}
              photos={photos}
              photosLabel={photosLabel}
              onEdit={goToStep}
              onSend={(answers) => {
                const complete = quoteRequestCreateSchema.safeParse({ ...request.data, ...answers })
                if (complete.success) void send(complete.data)
              }}
              onBack={props.onBack}
              pending={status === 'sending'}
              failure={failure}
            />
          )
        )
      }
    }
  }

  if (status === 'sent') {
    return <output className="block text-heading-l">Demande envoyée.</output>
  }

  return (
    <div className="flex items-start gap-12">
      <QuoteSummary
        businessName={organization.name}
        step={step}
        draft={draft}
        workType={work?.workType}
        photosLabel={photosLabel}
      />
      <div ref={stepRef} className="flex min-w-0 flex-1 flex-col gap-6">
        {lostPhotos && (
          <div className="flex flex-col gap-4 border border-border-strong p-4">
            <output className="text-body-m">
              Vos photos ne sont pas conservées quand la page se recharge. Ajoutez-les de nouveau
              pour les joindre à votre demande.
            </output>
            <div className="flex flex-wrap gap-3">
              {step !== PHOTOS_STEP && (
                <Button
                  size="md"
                  onClick={() => {
                    goToStep(PHOTOS_STEP)
                  }}
                >
                  Ajouter mes photos
                </Button>
              )}
              <Button
                size="md"
                variant="secondary"
                onClick={() => {
                  changePhotos([])
                  // The button goes away with the notice, and the focus with it.
                  focusHeading()
                }}
              >
                Continuer sans photos
              </Button>
            </div>
          </div>
        )}
        {renderStep()}
      </div>
    </div>
  )
}
