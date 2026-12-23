import { render, screen, within } from '@testing-library/react'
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

it('shows the Lighthouse scores of each measured page, and how they were measured', () => {
  render(<UnderTheHoodPage />)

  const table = screen.getByRole('table', { name: 'Scores Lighthouse' })
  const rows = within(table).getAllByRole('row').slice(1)
  expect(rows).toHaveLength(3)
  for (const row of rows) {
    const scores = within(row)
      .getAllByRole('cell')
      .map((cell) => Number(cell.textContent))
    // The thresholds of lighthouserc.cjs.
    expect(scores[0]).toBeGreaterThanOrEqual(90)
    expect(scores[1]).toBeGreaterThanOrEqual(95)
  }
  expect(screen.getByText(/Médiane de cinq mesures par page/)).toBeTruthy()
})
