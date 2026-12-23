'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { DEMO_MAILBOX, INBOX_PATH, isCurrent, NAV_ITEMS } from './nav'
import { UnreadCount } from './unread-count'

export type SidebarNavProps = { unreadCount: number; isDemo: boolean }

/** The pages of the workspace, in the sidebar (Figma 7:285). */
export function SidebarNav({ unreadCount, isDemo }: Readonly<SidebarNavProps>) {
  const pathname = usePathname()
  const items = isDemo ? [...NAV_ITEMS, DEMO_MAILBOX] : NAV_ITEMS
  return (
    <nav aria-label="Espace pro">
      <ul className="flex flex-col gap-1">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isCurrent(pathname, href)
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex h-11 items-center gap-3 px-3 text-label-m transition-colors ${
                  active ? 'bg-elevated text-text' : 'text-text-secondary hover:text-text'
                }`}
              >
                <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                <span className="flex-1">{label}</span>
                {href === INBOX_PATH && <UnreadCount count={unreadCount} active={active} />}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
