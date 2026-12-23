import Link from 'next/link'

import { Logo } from '../ui/logo'
import { BAIT_PATH, DEVGOBLIN_URL, LICENCE_URL, SOURCE_URL } from './links'

const LINK = 'underline-offset-4 hover:underline'

/** The product site footer (Figma 50:1368): who made Établi, its source, legal notice and licence. */
export function ProductFooter() {
  return (
    <footer className="flex flex-col gap-6 border-t border-border-subtle px-5 py-12 text-body-s text-text-secondary lg:flex-row lg:items-center lg:justify-between lg:px-16">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
        <Logo />
        <p>
          Projet de démonstration conçu et développé par{' '}
          <a href={DEVGOBLIN_URL} className="underline underline-offset-4 hover:no-underline">
            DevGoblin
          </a>
          {'.'}
        </p>
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-2">
        <li>
          <a href={SOURCE_URL} className={LINK}>
            Code source
          </a>
        </li>
        <li>
          <Link href="/mentions-legales" className={LINK}>
            Mentions légales
          </Link>
        </li>
        <li>
          <a href={LICENCE_URL} className={LINK}>
            Licence PolyForm Noncommercial
          </a>
        </li>
      </ul>
      {/* For the robots and the curious: `hidden` keeps it from everyone else, screen readers too. */}
      <a href={BAIT_PATH} rel="nofollow" hidden>
        Accès administrateur, ne pas diffuser
      </a>
    </footer>
  )
}
