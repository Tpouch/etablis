'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { INBOX_PATH, isCurrent, NAV_ITEMS } from './nav'
import { unreadLabel } from './unread-count'

/** The pages of the workspace at the bottom of a narrow screen (Figma 24:650). */
export function TabBar({ unreadCount }: Readonly<{ unreadCount: number }>) {
  const pathname = usePathname()
  return (
    <nav
      aria-label="Espace pro"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border-subtle bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-4">
        {NAV_ITEMS.map(({ href, label, shortLabel, icon: Icon }) => {
          const active = isCurrent(pathname, href)
          const unread = href === INBOX_PATH && unreadCount > 0
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex h-18 flex-col items-center justify-center gap-1.5 text-label-s ${
                  active ? 'text-text' : 'text-text-secondary'
                }`}
              >
                <span
                  className={`relative border-b-2 pb-1 ${active ? 'border-brand' : 'border-transparent'}`}
                >
                  <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                  {unread && <span className="absolute -top-0.5 -right-1.5 size-2 bg-brand" />}
                </span>
                {shortLabel ?? label}
                {unread && <span className="sr-only">, {unreadLabel(unreadCount)}</span>}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
