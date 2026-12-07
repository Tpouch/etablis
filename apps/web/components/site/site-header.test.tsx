import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { usePathname } from 'next/navigation'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { SiteHeader } from './site-header'

vi.mock('next/navigation', () => ({ usePathname: vi.fn(() => '/') }))

describe('SiteHeader', () => {
  afterEach(() => {
    vi.mocked(usePathname).mockReturnValue('/')
  })

  it('shows the business name as a wordmark linking home', async () => {
    const { container } = render(<SiteHeader name="Menuiserie Lambert" logoUrl={null} />)

    expect(screen.getByRole('link', { name: 'Menuiserie Lambert' }).getAttribute('href')).toBe('/')
    expect(screen.getByRole('link', { name: /Demander un devis/ }).getAttribute('href')).toBe(
      '/devis',
    )
    expect((await axe(container)).violations).toEqual([])
  })

  it('shows the logo instead of the wordmark when the business has one', () => {
    render(
      <SiteHeader
        name="Menuiserie Lambert"
        logoUrl="/api/files/public/org-lambert/public/logo-0123456789ab.webp"
      />,
    )

    const logo = screen.getByRole('img', { name: 'Menuiserie Lambert' })
    expect(logo.closest('a')?.getAttribute('href')).toBe('/')
  })

  it.each([
    ['/', 'Accueil'],
    ['/services', 'Services'],
    ['/realisations', 'Réalisations'],
    ['/zone', "Zone d'intervention"],
  ])('marks %s as the current page', (pathname, label) => {
    vi.mocked(usePathname).mockReturnValue(pathname)
    render(<SiteHeader name="Menuiserie Lambert" logoUrl={null} />)

    const nav = screen.getByRole('navigation', { name: 'Pages du site' })
    const current = within(nav)
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current.map((link) => link.textContent)).toEqual([label])
  })

  it('marks no link on a page outside the menu', () => {
    vi.mocked(usePathname).mockReturnValue('/mentions-legales')
    render(<SiteHeader name="Menuiserie Lambert" logoUrl={null} />)

    expect(document.querySelector('[aria-current]')).toBeNull()
  })

  it('opens and closes the menu on small screens', async () => {
    const user = userEvent.setup()
    vi.mocked(usePathname).mockReturnValue('/services')
    render(<SiteHeader name="Menuiserie Lambert" logoUrl={null} />)

    const toggle = screen.getByRole('button', { name: 'Menu' })
    // The menu stays in the page, hidden, so that `aria-controls` always points at it.
    const menu = document.getElementById(toggle.getAttribute('aria-controls') ?? '')
    expect(menu?.tagName).toBe('NAV')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(menu?.hidden).toBe(true)

    await user.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(menu?.hidden).toBe(false)
    const current = within(menu as HTMLElement).getByRole('link', { name: 'Services' })
    expect(current.getAttribute('aria-current')).toBe('page')

    await user.click(within(menu as HTMLElement).getByRole('link', { name: 'Réalisations' }))
    expect(menu?.hidden).toBe(true)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes the menu on Escape and gives the focus back to its button', async () => {
    const user = userEvent.setup()
    render(<SiteHeader name="Menuiserie Lambert" logoUrl={null} />)
    const toggle = screen.getByRole('button', { name: 'Menu' })
    const menu = document.getElementById('menu-vitrine')

    await user.click(toggle)
    await user.tab()
    expect(menu?.contains(document.activeElement)).toBe(true)

    await user.keyboard('{Escape}')
    expect(menu?.hidden).toBe(true)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle)
  })
})
