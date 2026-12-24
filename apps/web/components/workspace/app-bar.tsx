import { Globe, Search } from 'lucide-react'
import Link from 'next/link'

import { showcaseUrl } from '../../lib/showcase-url'
import { NewTabLink } from '../ui/new-tab-link'
import { initials } from './initials'
import { MenuButton } from './menu-button'
import { DEMO_MAILBOX, INBOX_PATH } from './nav'
import { OrgOptions } from './org-options'
import { isDemo, type ShellProps } from './sidebar'
import { SignOutButton } from './sign-out-button'

const MailboxIcon = DEMO_MAILBOX.icon
const MENU_LINK = 'flex h-11 items-center gap-3 px-3 text-label-m text-text-secondary'

/**
 * On a narrow screen, what the sidebar holds besides the pages (Figma 24:650). It sits at the top
 * right, on the row of the page's title: `PageHeader` leaves room for it.
 */
export function AppBar({
  active,
  organizations,
}: Readonly<Pick<ShellProps, 'active' | 'organizations'>>) {
  return (
    <div className="absolute top-3 right-4 z-10 flex gap-2 lg:hidden">
      <Link
        href={INBOX_PATH}
        aria-label="Rechercher une demande"
        className="flex size-11 items-center justify-center border border-border-subtle bg-elevated"
      >
        <Search size={18} strokeWidth={1.8} aria-hidden="true" />
      </Link>
      <MenuButton
        label={`Menu ${initials(active.name)}, ${active.name}`}
        trigger={initials(active.name)}
        buttonClassName="flex size-11 items-center justify-center bg-brand text-label-s text-on-brand"
        panelClassName="top-full right-0 mt-1 w-72 origin-top-right"
      >
        <OrgOptions organizations={organizations} activeId={active.id} />
        <div className="border-t border-border-subtle">
          <NewTabLink href={showcaseUrl(active.slug)} className={MENU_LINK}>
            <Globe size={20} strokeWidth={1.8} aria-hidden="true" />
            Voir mon site
          </NewTabLink>
          {isDemo(active) ? (
            <Link href={DEMO_MAILBOX.href} className={MENU_LINK}>
              <MailboxIcon size={20} strokeWidth={1.8} aria-hidden="true" />
              {DEMO_MAILBOX.label}
            </Link>
          ) : (
            <SignOutButton />
          )}
        </div>
      </MenuButton>
    </div>
  )
}
