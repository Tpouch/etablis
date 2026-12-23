'use client'

import { ArrowUpRight, Menu } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRef } from 'react'

import { Button } from '../ui/button'
import { Logo } from '../ui/logo'

const LINKS = [
  { href: '/', label: 'Produit' },
  { href: '/sous-le-capot', label: 'Sous le capot' },
  { href: '/#exemples', label: 'Démos' },
] as const

const MENU_ID = 'menu-produit'

/**
 * The product site header (Figma 7:70): logo, pages and the way to the demo. Below `lg` the pages
 * fold into a native popover, so the browser handles Escape, a click outside, the focus and the
 * state of its button.
 */
export function NavIsland() {
  const pathname = usePathname()
  const menu = useRef<HTMLDivElement>(null)
  // A client-side navigation keeps the header, and an open popover with it.
  const closeMenu = () => menu.current?.hidePopover()

  return (
    <header className="border-b border-border-subtle px-4 lg:px-10">
      <div className="flex h-19 items-center justify-between gap-6 lg:h-21">
        <Link href="/" className="flex min-h-11 items-center">
          <Logo />
        </Link>

        <nav aria-label="Pages d'Établi" className="hidden lg:block">
          <ul className="flex gap-8">
            {LINKS.map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={pathname === href ? 'page' : undefined}
                  className="block border-b-2 border-transparent py-1.5 text-label-s text-text-secondary transition-colors hover:text-text aria-[current=page]:border-brand aria-[current=page]:text-text"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Wrapped: the button sets its own display, which a `hidden` on it would not override. */}
        <div className="hidden lg:block">
          <Button asChild size="md" icon={ArrowUpRight}>
            <Link href="/demo">Lancer la démo</Link>
          </Button>
        </div>

        <button
          type="button"
          popoverTarget={MENU_ID}
          className="flex size-11 items-center justify-center bg-inverse text-text-inverse lg:hidden"
        >
          <Menu size={20} strokeWidth={1.8} aria-hidden="true" />
          <span className="sr-only">Menu</span>
        </button>
      </div>

      <div
        ref={menu}
        id={MENU_ID}
        popover="auto"
        className="absolute inset-x-0 top-19 bottom-auto w-full border-b border-border-strong bg-canvas px-4 pt-2 pb-6 text-text lg:hidden"
      >
        <nav aria-label="Menu d'Établi">
          <ul className="border-b border-border-subtle">
            {LINKS.map(({ href, label }) => (
              <li key={href} className="border-t border-border-subtle first:border-t-0">
                <Link
                  href={href}
                  aria-current={pathname === href ? 'page' : undefined}
                  onClick={closeMenu}
                  className="flex min-h-13 items-center border-l-2 border-transparent pl-3 text-heading-s text-text-secondary aria-[current=page]:border-brand aria-[current=page]:text-text"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <Button asChild icon={ArrowUpRight} className="mt-6 w-full">
            <Link href="/demo" onClick={closeMenu}>
              Lancer la démo
            </Link>
          </Button>
        </nav>
      </div>
    </header>
  )
}
