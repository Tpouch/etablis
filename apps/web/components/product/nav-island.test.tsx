import { fireEvent, render, screen, within } from '@testing-library/react'
import { usePathname } from 'next/navigation'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { NavIsland } from './nav-island'

vi.mock('next/navigation', () => ({ usePathname: vi.fn(() => '/') }))

const NAVS = ["Pages d'Établi", "Menu d'Établi"]

// jsdom hides a popover but cannot open it: `hidden` reaches the menu, and the browser does the rest.
function links(nav: string) {
  const options = { hidden: true }
  return within(screen.getByRole('navigation', { name: nav, ...options })).getAllByRole(
    'link',
    options,
  )
}

describe('NavIsland', () => {
  afterEach(() => {
    vi.mocked(usePathname).mockReturnValue('/')
    Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover')
  })

  it('links to the pages of the product and to the demo', async () => {
    const { container } = render(<NavIsland />)

    const pages = links("Pages d'Établi").map((link) => link.getAttribute('href'))
    expect(pages).toEqual(['/', '/sous-le-capot', '/#exemples'])
    expect(links("Menu d'Établi").map((link) => link.getAttribute('href'))).toEqual([
      ...pages,
      '/demo',
    ])
    expect(screen.getByRole('link', { name: 'Établi' }).getAttribute('href')).toBe('/')
    expect((await axe(container)).violations).toEqual([])
  })

  it.each([
    ['/', ['Produit']],
    ['/sous-le-capot', ['Sous le capot']],
    ['/mentions-legales', []],
  ])('on %s, marks %j as the current page', (pathname, labels) => {
    vi.mocked(usePathname).mockReturnValue(pathname)
    render(<NavIsland />)

    for (const nav of NAVS) {
      const current = links(nav).filter((link) => link.getAttribute('aria-current') === 'page')
      expect(current.map((link) => link.textContent)).toEqual(labels)
    }
  })

  it('opens the menu from its button, and closes it when a link is followed', () => {
    const hidePopover = vi.fn()
    HTMLElement.prototype.hidePopover = hidePopover
    const { container } = render(<NavIsland />)

    const menu = container.querySelector('[popover]')
    expect(screen.getByRole('button', { name: 'Menu' }).getAttribute('popovertarget')).toBe(
      menu?.id,
    )

    const items = links("Menu d'Établi")
    for (const link of items) fireEvent.click(link)
    expect(hidePopover).toHaveBeenCalledTimes(items.length)
  })
})
