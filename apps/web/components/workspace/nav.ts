import { ChartColumn, Image, Inbox, type LucideIcon, Mail, PanelsTopLeft } from 'lucide-react'

export type NavItem = {
  href: string
  label: string
  /** For the tab bar, where four of them share the width of a phone. */
  shortLabel?: string
  icon: LucideIcon
}

export const INBOX_PATH = '/app/demandes'
export const PROJECTS_PATH = '/app/realisations'
/** Opens the editor on a new project. */
export const NEW_PROJECT_PATH = `${PROJECTS_PATH}?nouvelle=1`

/** Opens the editor on a project. */
export function projectPath(id: string): string {
  return `${PROJECTS_PATH}?projet=${encodeURIComponent(id)}`
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/app', label: 'Tableau de bord', shortLabel: 'Accueil', icon: ChartColumn },
  { href: INBOX_PATH, label: 'Demandes', icon: Inbox },
  { href: '/app/mon-site', label: 'Mon site', icon: PanelsTopLeft },
  { href: PROJECTS_PATH, label: 'Réalisations', icon: Image },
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
