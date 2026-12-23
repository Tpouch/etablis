import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import DemoEndedPage from './page'

it('says that the data is deleted and leads back home, without starting another demo', async () => {
  const { container } = render(<DemoEndedPage />)

  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Votre démo est terminée.')
  expect(screen.getByText(/votre démo sont effacés/)).toBeTruthy()
  expect(screen.getByRole('link', { name: "Retour à l'accueil" }).getAttribute('href')).toBe('/')
  expect(screen.queryByRole('button')).toBeNull()
  expect((await axe(container)).violations).toEqual([])
})
