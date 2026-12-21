import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { StatTile } from './stat-tile'

describe('StatTile', () => {
  it('names its figure', async () => {
    const { container } = render(
      <dl>
        <StatTile label="Demandes reçues" value="7" detail="Sur 30 jours" />
      </dl>,
    )

    expect(screen.getByRole('term').textContent).toBe('Demandes reçues')
    expect(screen.getAllByRole('definition').map((node) => node.textContent)).toEqual([
      '7',
      'Sur 30 jours',
    ])
    expect((await axe(container)).violations).toEqual([])
  })
})
