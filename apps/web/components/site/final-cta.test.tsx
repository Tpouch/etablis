import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { FinalCta } from './final-cta'

describe('FinalCta', () => {
  it('invites the visitor to the quote form', async () => {
    const { container } = render(<FinalCta />)

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
      'Un projet ? Décrivez-le en trois minutes.',
    )
    expect(screen.getByRole('link', { name: 'Demander un devis' }).getAttribute('href')).toBe(
      '/devis',
    )
    expect((await axe(container)).violations).toEqual([])
  })
})
