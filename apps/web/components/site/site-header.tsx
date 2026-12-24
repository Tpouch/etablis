'use client'

import { ArrowUpRight, Menu, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { Button } from '../ui/button'

/** The pages of every showcase site, as seen on its own host. */
export const SITE_LINKS = [
  { href: '/', label: 'Accueil' },
  { href: '/services', label: 'Services' },
  { href: '/realisations', label: 'Réalisations' },
  { href: '/zone', label: "Zone d'intervention" },
] as const

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export type SiteHeaderProps = {
  name: string
  /** The business logo; the name, as a text wordmark, stands in for it when there is none. */
  logoUrl: string | null
}

/**
 * Showcase site header (Figma 7:157): wordmark, the four pages and the quote CTA. Below `lg`, the
 * links fold into a menu. The active link is marked by a 2 px accent rule.
 */
export function SiteHeader({ name, logoUrl }: Readonly<SiteHeaderProps>) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)

  // Escape closes the open menu, wherever the focus is, and gives the focus back to its button.
  useEffect(() => {
    if (!open) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      toggleRef.current?.focus()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  const links = SITE_LINKS.map(({ href, label }) => {
    const active = isActive(pathname, href)
    return { href, label, active }
  })

  return (
    <header className="px-4 py-2.5 lg:px-10 lg:py-4.5">
      <div className="flex items-center justify-between gap-6 py-1.5 pr-1.5 pl-2">
        <Link href="/" className="flex min-h-11 items-center text-heading-s">
          {logoUrl === null ? (
            name
          ) : (
            <Image src={logoUrl} alt={name} width={160} height={40} className="h-10 w-auto" />
          )}
        </Link>

        <nav aria-label="Pages du site" className="hidden lg:block">
          <ul className="flex items-center gap-7">
            {links.map(({ href, label, active }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`block border-b-2 py-1.5 text-label-s transition-colors ${
                    active
                      ? 'border-brand text-text'
                      : 'border-transparent text-text-secondary hover:text-text'
                  }`}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Wrapped: the button sets its own display, which a `hidden` on it would not override. */}
        <div className="hidden lg:block">
          <Button asChild variant="brand" size="md" icon={ArrowUpRight}>
            <Link href="/devis">Demander un devis</Link>
          </Button>
        </div>

        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls="menu-vitrine"
          onClick={() => {
            setOpen(!open)
          }}
          className="flex size-11 items-center justify-center bg-sunken lg:hidden"
        >
          {open ? (
            <X size={20} strokeWidth={1.8} aria-hidden="true" />
          ) : (
            <Menu size={20} strokeWidth={1.8} aria-hidden="true" />
          )}
          <span className="sr-only">Menu</span>
        </button>
      </div>

      {/* Always in the page, so that the button's aria-controls points at it; `hidden` when shut. */}
      <nav
        id="menu-vitrine"
        aria-label="Pages du site"
        hidden={!open}
        className="px-2 pt-4 pb-6 transition-[opacity,translate] duration-200 ease-out lg:hidden starting:-translate-y-1 starting:opacity-0"
      >
        <ul className="border-b border-border-subtle">
          {links.map(({ href, label, active }) => (
            <li key={href} className="border-t border-border-subtle">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setOpen(false)
                }}
                className={`flex min-h-13 items-center border-l-2 pl-3 text-heading-s ${
                  active ? 'border-brand text-text' : 'border-transparent text-text-secondary'
                }`}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <Button asChild variant="brand" icon={ArrowUpRight} className="mt-6 w-full">
          <Link
            href="/devis"
            onClick={() => {
              setOpen(false)
            }}
          >
            Demander un devis
          </Link>
        </Button>
      </nav>
    </header>
  )
}
