import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { MenuButton } from './menu-button'

const navigation = vi.hoisted(() => ({ pathname: '/app' }))
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))

const toggle = () => screen.getByRole('button', { name: 'Menu de Morel' })
const isOpen = () => screen.queryByRole('link', { name: 'Voir mon site' }) !== null

describe('MenuButton', () => {
  let container: HTMLElement
  let rerender: (ui: React.ReactNode) => void
  const page = () => (
    <>
      <MenuButton label="Menu de Morel" trigger="MP" buttonClassName="" panelClassName="">
        <a href="/site">Voir mon site</a>
      </MenuButton>
      <button type="button">Ailleurs</button>
    </>
  )

  beforeEach(async () => {
    navigation.pathname = '/app'
    ;({ container, rerender } = render(page()))
    await userEvent.click(toggle())
  })

  it('unfolds its panel, and folds it on a second click', async () => {
    expect(isOpen()).toBe(true)
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    expect((await axe(container)).violations).toEqual([])

    await userEvent.click(toggle())
    expect(isOpen()).toBe(false)
  })

  it('folds on Escape and gives the focus back to the button', async () => {
    await userEvent.tab()
    await userEvent.keyboard('{Escape}')

    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(toggle())
  })

  it('folds when the page changes under it', () => {
    navigation.pathname = '/app/mails'
    rerender(page())

    expect(isOpen()).toBe(false)
  })

  it('folds on a click elsewhere, or when the focus leaves', async () => {
    await userEvent.click(document.body)
    expect(isOpen()).toBe(false)

    await userEvent.click(toggle())
    await userEvent.tab()
    expect(isOpen()).toBe(true)
    await userEvent.tab()
    expect(isOpen()).toBe(false)
  })
})
