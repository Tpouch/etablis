import { Globe } from 'lucide-react'
import Link from 'next/link'

import type { WorkspaceOrganization, WorkspaceUser } from '../../lib/session'
import { showcaseUrl } from '../../lib/showcase-url'
import { Logo } from '../ui/logo'
import { NewTabLink } from '../ui/new-tab-link'
import { initials } from './initials'
import { OrgSwitcher } from './org-switcher'
import { SidebarNav } from './sidebar-nav'
import { SignOutButton } from './sign-out-button'

export type ShellProps = {
  user: WorkspaceUser
  active: WorkspaceOrganization
  organizations: readonly WorkspaceOrganization[]
  unreadCount: number
}

export function isDemo(organization: WorkspaceOrganization): boolean {
  return typeof organization.demoInstanceId === 'string'
}

/** The left column of the workspace on a wide screen (Figma 7:268). */
export function Sidebar({ user, active, organizations, unreadCount }: Readonly<ShellProps>) {
  return (
    <div className="sticky top-0 hidden h-dvh w-66 shrink-0 flex-col gap-6 overflow-y-auto p-4 lg:flex">
      <Link href="/app" aria-label="Établi, tableau de bord" className="w-fit px-2 pt-2">
        <Logo />
      </Link>
      <OrgSwitcher active={active} organizations={organizations} />
      <SidebarNav unreadCount={unreadCount} isDemo={isDemo(active)} />
      <div className="mt-auto flex flex-col gap-1">
        <NewTabLink
          href={showcaseUrl(active.slug)}
          className="flex h-11 items-center gap-3 px-3 text-label-m text-text-secondary transition-colors hover:text-text"
        >
          <Globe size={20} strokeWidth={1.8} aria-hidden="true" />
          Voir mon site
        </NewTabLink>
        {!isDemo(active) && <SignOutButton />}
        <div className="flex items-center gap-3 p-3">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center bg-sunken text-label-s"
          >
            {initials(user.name)}
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-label-m">{user.name}</span>
            <span className="truncate text-body-s text-text-secondary">
              {isDemo(active) ? 'Compte de démo' : user.email}
            </span>
          </span>
        </div>
      </div>
    </div>
  )
}
