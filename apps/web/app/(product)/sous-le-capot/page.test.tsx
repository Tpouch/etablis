import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import UnderTheHoodPage from './page'

it('explains the build, and links to the source, the decisions and the API documentation', async () => {
  const { container } = render(<UnderTheHoodPage />)

  const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
  expect(href('Voir le code source')).toBe('https://github.com/Tpouch/etablis')
  expect(href('ADR, dans le dépôt')).toBe('https://github.com/Tpouch/etablis/tree/main/docs/adr')
  expect(href("Documentation de l'API")).toBe('/api/docs')
  // The diagram is text, read in the order of a request.
  expect(screen.getByRole('region', { name: 'Architecture' }).textContent).toMatch(
    /Navigateur.*Nginx Proxy Manager.*Next\.js 16.*API Fastify.*PostgreSQL/,
  )
  expect(screen.getByText(/au plus tard après deux heures sans activité/)).toBeTruthy()
  expect(screen.getByText(/en cache une heure au plus/)).toBeTruthy()
  expect((await axe(container)).violations).toEqual([])
})
