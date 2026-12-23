import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import TeapotPage, { metadata } from './page'

it('refuses to brew coffee, out of search engines, and leads back home', async () => {
  const { container } = render(<TeapotPage />)

  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Je suis une théière.')
  expect(screen.getByText('Erreur 418')).toBeTruthy()
  expect(screen.getByRole('link', { name: "Retourner à l'établi" }).getAttribute('href')).toBe('/')
  expect(metadata.robots).toEqual({ index: false })
  expect((await axe(container)).violations).toEqual([])
})
