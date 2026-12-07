import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { Logo } from './logo'

describe('Logo', () => {
  it('renders the Établi wordmark in the display face, with a decorative mark', async () => {
    const { container } = render(<Logo />)

    const wordmark = screen.getByText('Établi')
    expect(wordmark.className).toContain('text-heading-l')
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(container.textContent).toBe('Établi')
    expect((await axe(container)).violations).toEqual([])
  })

  it('takes a colour for its inverse variant', () => {
    const { container } = render(<Logo className="text-text-inverse" />)

    expect(container.firstElementChild?.className).toContain('text-text-inverse')
  })
})
