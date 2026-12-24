import { ChevronsUpDown } from 'lucide-react'

import type { WorkspaceOrganization } from '../../lib/session'
import { initials } from './initials'
import { MenuButton } from './menu-button'
import { OrgOptions } from './org-options'

export type OrgSwitcherProps = {
  active: WorkspaceOrganization
  organizations: readonly WorkspaceOrganization[]
}

/** The active business in the sidebar (Figma 7:278), and the way to the user's other ones. */
export function OrgSwitcher({ active, organizations }: Readonly<OrgSwitcherProps>) {
  const canSwitch = organizations.length > 1
  const card = (
    <>
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center bg-brand text-label-s text-on-brand"
      >
        {initials(active.name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-label-m">{active.name}</span>
        <span className="truncate text-body-s text-text-secondary">
          {active.trade}, {active.city}
        </span>
      </span>
      {canSwitch && (
        <ChevronsUpDown
          size={16}
          strokeWidth={1.8}
          aria-hidden="true"
          className="shrink-0 text-text-secondary"
        />
      )}
    </>
  )
  const cardClass =
    'flex w-full items-center gap-3 border border-border-subtle bg-elevated p-3 text-left'

  if (!canSwitch) return <div className={cardClass}>{card}</div>
  return (
    <MenuButton
      trigger={
        <>
          {card}
          <span className="sr-only">changer d&apos;entreprise</span>
        </>
      }
      buttonClassName={`${cardClass} transition-colors hover:border-border-strong`}
      panelClassName="inset-x-0 top-full mt-1 origin-top"
    >
      <OrgOptions organizations={organizations} activeId={active.id} />
    </MenuButton>
  )
}
