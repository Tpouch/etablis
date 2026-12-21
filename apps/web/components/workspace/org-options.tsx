'use client'

import { Check } from 'lucide-react'
import { useState } from 'react'

import { authClient } from '../../lib/auth-client'
import { openPage } from '../../lib/open-page'
import type { WorkspaceOrganization } from '../../lib/session'

export type OrgOptionsProps = {
  organizations: readonly WorkspaceOrganization[]
  activeId?: string
}

/** The user's businesses: choosing one makes it active and opens its dashboard. */
export function OrgOptions({ organizations, activeId }: Readonly<OrgOptionsProps>) {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function choose(organizationId: string) {
    setPending(true)
    setFailed(false)
    try {
      const { error } = await authClient.organization.setActive({ organizationId })
      if (error === null) {
        openPage('/app')
        return
      }
    } catch {
      // The network failed: same message as a refusal.
    }
    setPending(false)
    setFailed(true)
  }

  return (
    <>
      <ul>
        {organizations.map(({ id, name, trade, city }) => (
          <li key={id} className="border-b border-border-subtle last:border-b-0">
            <button
              type="button"
              disabled={pending}
              aria-current={id === activeId ? 'true' : undefined}
              onClick={() => {
                void choose(id)
              }}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-surface disabled:opacity-50"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-label-m">{name}</span>
                <span className="truncate text-body-s text-text-secondary">
                  {trade}, {city}
                </span>
              </span>
              {id === activeId && <Check size={18} strokeWidth={1.8} aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ul>
      {failed && (
        <p role="alert" className="px-3 py-2.5 text-body-s text-error">
          Impossible d&apos;ouvrir cette entreprise. Réessayez dans un instant.
        </p>
      )}
    </>
  )
}
