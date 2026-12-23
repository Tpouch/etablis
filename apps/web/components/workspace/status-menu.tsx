'use client'

import type { QuoteStatus } from '@etabli/shared/enums'
import { ALLOWED_TRANSITIONS } from '@etabli/shared/status'
import { useActionState } from 'react'

import { StatusBadge } from '../ui/status-badge'

export type StatusMenuState = { error: string | null }

export type StatusMenuProps = {
  status: QuoteStatus
  /** A Server Action: reads the new status from the `status` field. */
  action: (state: StatusMenuState, form: FormData) => Promise<StatusMenuState>
}

/** The current status, then a button for each status the request can move to from there. */
export function StatusMenu({ status, action }: Readonly<StatusMenuProps>) {
  const [state, formAction, pending] = useActionState(action, { error: null })
  const next = ALLOWED_TRANSITIONS[status]

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <output className="flex items-center gap-3 bg-sunken px-3 py-2.5">
        <StatusBadge status={status} />
        <span className="text-[0.8125rem] text-text-secondary">Statut actuel</span>
      </output>
      {next.length === 0 ? (
        <p className="pt-1 text-body-s text-text-secondary">Ce statut est définitif.</p>
      ) : (
        <fieldset disabled={pending} className="flex flex-col disabled:opacity-50">
          <legend className="pt-2 pb-1 text-label-s text-text-secondary">Passer à</legend>
          {next.map((option) => (
            <button
              key={option}
              type="submit"
              name="status"
              value={option}
              className="flex min-h-11 items-center px-3 transition-colors hover:bg-surface"
            >
              <StatusBadge status={option} />
            </button>
          ))}
        </fieldset>
      )}
      {next.includes('won') && (
        <p className="text-body-s text-text-secondary">
          Une demande gagnée ne change plus de statut.
        </p>
      )}
      {state.error !== null && (
        <p role="alert" className="text-body-s text-error">
          {state.error}
        </p>
      )}
    </form>
  )
}
