import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { HeroName } from './hero-name'

function renderInHero(text: string, decorative?: boolean) {
  return render(
    <div className="relative">
      <HeroName text={text} decorative={decorative} />
    </div>,
  )
}

describe('HeroName', () => {
  it('sets --chars to the length of the name, for the fit-to-width size', async () => {
    const { container } = renderInHero('Lambert')

    const name = screen.getByText('Lambert')
    expect(name.style.getPropertyValue('--chars')).toBe('7')
    expect(name.className).toContain('100cqi')
    expect((await axe(container)).violations).toEqual([])
  })

  it('sizes itself against its own container and lets the photo edge cut its foot', () => {
    renderInHero('Morel')

    const name = screen.getByText('Morel')
    expect(name.style.getPropertyValue('--chars')).toBe('5')
    expect(name.parentElement?.className).toContain('@container')
    expect(name.className).toContain('translate-y-[0.16em]')
  })

  it('is read out by default', () => {
    renderInHero('Lambert')

    expect(screen.getByText('Lambert').getAttribute('aria-hidden')).toBeNull()
  })

  it('is hidden from assistive technology when the page heading already gives the name', async () => {
    const { container } = render(
      <div className="relative">
        <h1>Menuiserie Lambert</h1>
        <HeroName text="Lambert" decorative />
      </div>,
    )

    expect(screen.getByText('Lambert').getAttribute('aria-hidden')).toBe('true')
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'Menuiserie Lambert',
    ])
    expect((await axe(container)).violations).toEqual([])
  })
})
