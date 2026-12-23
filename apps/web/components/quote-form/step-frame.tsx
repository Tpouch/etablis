import { ArrowLeft, ArrowUpRight, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, useSyncExternalStore } from 'react'

import { Button } from '../ui/button'
import { Stepper } from '../ui/stepper'
import type { QuoteDraft } from './use-quote-draft'

export const STEP_LABELS = [
  'Type de travaux',
  'Description',
  'Photos',
  'Budget',
  'Délai',
  'Coordonnées',
  'Validation',
] as const
export const STEP_COUNT = STEP_LABELS.length

/** What every step that fills in the draft receives. */
export type StepProps = {
  draft: QuoteDraft
  onChange: (patch: Partial<QuoteDraft>) => void
  /** Called once the step is valid. */
  onContinue: () => void
  onBack: () => void
}

export type StepFrameProps = {
  /** From 1 to `STEP_COUNT`. */
  step: number
  title: string
  lead: string
  children: ReactNode
  onSubmit: (form: HTMLFormElement) => void
  /** Without it, "Retour" leaves the form for the home page. */
  onBack?: () => void
  /** Offers to skip the step. */
  onSkip?: () => void
  submitLabel?: string
  submitIcon?: LucideIcon
  /** The request is being sent: nothing can be changed any more. */
  pending?: boolean
}

/** False in the server's HTML and until React handles the form. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  )
}

const BACK =
  'flex size-13 shrink-0 items-center justify-center gap-2 text-label-m text-text-secondary ' +
  'hover:text-text disabled:pointer-events-none disabled:opacity-50 lg:h-12 lg:w-auto lg:px-4'

/**
 * One step of the quote form (Figma 19:1217): progress, question, fields and actions. On mobile,
 * the actions stay at the bottom of the screen. The heading takes the focus on a step change.
 */
export function StepFrame({
  step,
  title,
  lead,
  children,
  onSubmit,
  onBack,
  onSkip,
  submitLabel = 'Continuer',
  submitIcon = ArrowUpRight,
  pending = false,
}: Readonly<StepFrameProps>) {
  const hydrated = useHydrated()
  const back = (
    <>
      <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
      <span className="sr-only lg:not-sr-only">Retour</span>
    </>
  )
  return (
    <form
      // Never GET, even without React: the browser would write the answers in the URL.
      method="post"
      noValidate
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(event.currentTarget)
      }}
      // The scroll margin keeps a focused control clear of the mobile action bar.
      className="flex flex-col gap-6 max-lg:[&_:is(input,textarea,button)]:scroll-mb-28 lg:gap-8 lg:border lg:border-border-subtle lg:bg-elevated lg:p-12"
    >
      <Stepper current={step} total={STEP_COUNT} label={STEP_LABELS[step - 1]} />
      <div className="flex flex-col gap-2">
        <h1 tabIndex={-1} className="text-heading-l shadow-none outline-none lg:text-display-m">
          {title}
        </h1>
        <p className="text-body-m text-text-secondary">{lead}</p>
      </div>

      {/* React resets the fields when it takes over: an answer given before would be lost. */}
      <div inert={!hydrated} className="contents">
        {children}
      </div>

      {/* One row on desktop. On mobile, `contents` lets the bar stick for the whole form. */}
      <div className="contents lg:flex lg:items-center lg:gap-3 lg:pt-2">
        {onSkip !== undefined && (
          <Button
            variant="ghost"
            onClick={onSkip}
            className="self-center max-lg:text-text-secondary lg:order-2 lg:ml-auto"
          >
            Passer cette étape
          </Button>
        )}
        {/* On desktop, the two buttons of the bar join the row, around "Passer". */}
        <div className="sticky bottom-0 -mx-4 flex gap-3 border-t border-border-subtle bg-elevated px-4 pt-3 pb-7 lg:contents">
          {onBack === undefined ? (
            <Link href="/" className={BACK}>
              {back}
            </Link>
          ) : (
            <button type="button" onClick={onBack} disabled={pending} className={BACK}>
              {back}
            </button>
          )}
          <Button
            type="submit"
            variant="brand"
            icon={submitIcon}
            disabled={!hydrated || pending}
            className={`max-lg:min-w-0 max-lg:flex-1 lg:order-3 ${onSkip === undefined ? 'lg:ml-auto' : ''}`}
          >
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  )
}
