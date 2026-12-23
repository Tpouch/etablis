import { ChartColumn, Image, Inbox, type LucideIcon, Mail, PanelsTopLeft } from 'lucide-react'

export type NavItem = {
  href: string
  label: string
  /** For the tab bar, where four of them share the width of a phone. */
  shortLabel?: string
  icon: LucideIcon
}

export const INBOX_PATH = '/app/demandes'

export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/app', label: 'Tableau de bord', shortLabel: 'Accueil', icon: ChartColumn },
  { href: INBOX_PATH, label: 'Demandes', icon: Inbox },
  { href: '/app/mon-site', label: 'Mon site', icon: PanelsTopLeft },
  { href: '/app/realisations', label: 'Réalisations', icon: Image },
]

/** Only for the businesses of a demo instance. */
export const DEMO_MAILBOX: NavItem = {
  href: '/app/boite-mail',
  label: 'Boîte mail démo',
  icon: Mail,
}

export function isCurrent(pathname: string, href: string): boolean {
  if (href === '/app') return pathname === '/app'
  return pathname === href || pathname.startsWith(`${href}/`)
}
