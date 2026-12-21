import { BUDGET_LABELS, NBSP, TIMEFRAME_LABELS } from '@etabli/shared/labels'
import { Check, Clock, ShieldCheck } from 'lucide-react'

import { STEP_LABELS } from './step-frame'
import type { QuoteDraft } from './use-quote-draft'

type QuoteSummaryProps = {
  businessName: string
  step: number
  draft: QuoteDraft
  workType: string | undefined
  photosLabel: string
}

/** The answers of the steps already passed, beside the form on desktop (Figma 19:1253). */
export function QuoteSummary({
  businessName,
  step,
  draft,
  workType,
  photosLabel,
}: Readonly<QuoteSummaryProps>) {
  const answers = [
    workType,
    draft.description,
    photosLabel,
    draft.budget && BUDGET_LABELS[draft.budget],
    draft.timeframe && TIMEFRAME_LABELS[draft.timeframe],
    `${draft.name}, ${draft.commune}`,
  ]
  return (
    <aside
      aria-labelledby="votre-demande"
      className="hidden w-95 shrink-0 flex-col gap-5 border border-border-subtle bg-elevated p-7 lg:flex"
    >
      <h2 id="votre-demande" className="text-label-s text-text-secondary">
        Votre demande
      </h2>
      <p className="text-heading-l">{businessName}</p>
      <ol>
        {answers.map((answer, index) => {
          const done = index + 1 < step
          const current = index + 1 === step
          const border = current ? 'border-brand' : 'border-border-strong'
          return (
            <li
              key={STEP_LABELS[index]}
              aria-current={current ? 'step' : undefined}
              className="flex items-center gap-3 border-t border-border-subtle py-3 first:border-t-0"
            >
              <span
                aria-hidden="true"
                className={`flex size-5.5 shrink-0 items-center justify-center ${
                  done ? '' : `border-[1.5px] ${border}`
                }`}
              >
                {done && <Check size={14} strokeWidth={1.8} className="text-brand" />}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span
                  className={`text-label-s ${done || current ? 'text-text' : 'text-text-secondary'}`}
                >
                  {STEP_LABELS[index]}
                </span>
                {done && <span className="truncate text-body-s text-text-secondary">{answer}</span>}
              </span>
            </li>
          )
        })}
      </ol>
      <ul className="flex flex-col gap-2.5 pt-2 text-body-s text-text-secondary">
        <li className="flex items-center gap-2.5">
          <Clock size={16} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
          Réponse sous 48{NBSP}h ouvrées
        </li>
        <li className="flex items-center gap-2.5">
          <ShieldCheck size={16} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
          Vos données servent uniquement à traiter la demande
        </li>
      </ul>
    </aside>
  )
}
