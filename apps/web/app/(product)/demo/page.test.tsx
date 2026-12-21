import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import DemoPage from './page'

it('says what the demo holds and when it is deleted, and launches it', async () => {
  const { container } = render(<DemoPage />)

  expect(screen.getByText('Menuiserie Lambert')).toBeTruthy()
  expect(screen.getByText('Morel Paysage')).toBeTruthy()
  expect(screen.getByText(/au bout de 3 jours maximum/)).toBeTruthy()
  expect(screen.getByText(/au plus tard après deux heures sans activité/)).toBeTruthy()
  expect(screen.getByText(/N'entrez pas d'informations personnelles réelles/)).toBeTruthy()
  expect(screen.getAllByRole('button', { name: 'Lancer la démo' })).toHaveLength(1)
  expect((await axe(container)).violations).toEqual([])
})
