import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { PageHeading } from './page-heading'

describe('PageHeading', () => {
  it('gives the page its title under a breadcrumb back home', async () => {
    const { container } = render(
      <PageHeading current="Services" title="Nos prestations." lead="Du relevé à la pose." />,
    )

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Nos prestations.')
    expect(screen.getByText('Du relevé à la pose.')).toBeTruthy()
    const breadcrumb = screen.getByRole('navigation', { name: "Fil d'Ariane" })
    expect(screen.getByRole('link', { name: 'Accueil' }).getAttribute('href')).toBe('/')
    expect(breadcrumb.querySelector('[aria-current="page"]')?.textContent).toBe('/ Services')
    expect((await axe(container)).violations).toEqual([])
  })

  it('leaves the lead out when there is none', () => {
    const { container } = render(<PageHeading current="Mentions légales" title="Mentions." />)

    expect(container.querySelectorAll('p')).toHaveLength(0)
  })
})
