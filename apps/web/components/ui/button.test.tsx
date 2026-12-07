import { render, screen } from '@testing-library/react'
import { ArrowUpRight } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { Button } from './button'

describe('Button', () => {
  it('renders a submit-safe button with its label', async () => {
    const { container } = render(<Button>Continuer</Button>)

    const button = screen.getByRole('button', { name: 'Continuer' })
    expect(button.getAttribute('type')).toBe('button')
    expect((await axe(container)).violations).toEqual([])
  })

  it('keeps an explicit type and the native button props', () => {
    render(
      <Button type="submit" disabled>
        Envoyer
      </Button>,
    )

    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Envoyer' })
    expect(button.type).toBe('submit')
    expect(button.disabled).toBe(true)
  })

  it('styles each variant from the design tokens', () => {
    render(
      <>
        <Button variant="primary">Primaire</Button>
        <Button variant="brand">Marque</Button>
        <Button variant="secondary">Secondaire</Button>
        <Button variant="ghost">Discret</Button>
      </>,
    )

    expect(screen.getByRole('button', { name: 'Primaire' }).className).toContain('bg-inverse')
    expect(screen.getByRole('button', { name: 'Marque' }).className).toContain('bg-brand')
    expect(screen.getByRole('button', { name: 'Secondaire' }).className).toContain(
      'border-border-subtle',
    )
    expect(screen.getByRole('button', { name: 'Discret' }).className).not.toMatch(/(^| )bg-/)
  })

  it('uses the 52 px height by default and 40 px at size md', () => {
    render(
      <>
        <Button>Grand</Button>
        <Button size="md">Moyen</Button>
      </>,
    )

    expect(screen.getByRole('button', { name: 'Grand' }).className).toContain('h-13')
    expect(screen.getByRole('button', { name: 'Moyen' }).className).toContain('h-10')
  })

  it('renders a decorative trailing icon that does not change the name', () => {
    render(<Button icon={ArrowUpRight}>Demander un devis</Button>)

    const button = screen.getByRole('button', { name: 'Demander un devis' })
    const icon = button.querySelector('svg')
    expect(icon?.getAttribute('aria-hidden')).toBe('true')
    expect(icon?.getAttribute('stroke-width')).toBe('1.8')
  })

  it('renders its child element instead of a button with asChild', async () => {
    const { container } = render(
      <Button asChild variant="brand" icon={ArrowUpRight}>
        <a href="/devis">Demander un devis</a>
      </Button>,
    )

    const link = screen.getByRole('link', { name: 'Demander un devis' })
    expect(link.getAttribute('href')).toBe('/devis')
    expect(link.className).toContain('bg-brand')
    expect(link.getAttribute('type')).toBeNull()
    expect(link.querySelector('svg')).not.toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect((await axe(container)).violations).toEqual([])
  })
})
