import { render, screen } from '@testing-library/react'
import { ArrowUpRight } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { Button } from './button'
import { NewTabLink } from './new-tab-link'

describe('NewTabLink', () => {
  it('opens a new tab and says so', async () => {
    const { container } = render(<NewTabLink href="/app">Ouvrir</NewTabLink>)

    const link = screen.getByRole<HTMLAnchorElement>('link', { name: 'Ouvrir, nouvel onglet' })
    expect(link.getAttribute('href')).toBe('/app')
    expect(link.target).toBe('_blank')
    expect(link.rel).toBe('noreferrer')
    expect((await axe(container)).violations).toEqual([])
  })

  it('takes the styles and the icon of a button', () => {
    render(
      <Button asChild variant="brand" icon={ArrowUpRight}>
        <NewTabLink href="/app">Ouvrir</NewTabLink>
      </Button>,
    )

    const link = screen.getByRole('link', { name: 'Ouvrir, nouvel onglet' })
    expect(link.className).toContain('bg-brand')
    expect(link.querySelector('svg')).not.toBeNull()
  })
})
