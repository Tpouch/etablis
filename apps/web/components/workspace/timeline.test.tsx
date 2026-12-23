import { requestDetailFixture } from '@etabli/shared/fixtures'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { Timeline } from './timeline'

const [received] = requestDetailFixture.history as [(typeof requestDetailFixture.history)[number]]
const started = {
  id: 'his-2',
  previousStatus: 'new' as const,
  newStatus: 'in_progress' as const,
  authorName: 'Julien Lambert',
  createdAt: '2026-12-08T08:00:00.000Z',
}
const sent = {
  id: 'his-3',
  previousStatus: 'in_progress' as const,
  newStatus: 'quote_sent' as const,
  authorName: null,
  createdAt: '2026-12-09T08:00:00.000Z',
}

function events() {
  return screen.getAllByRole('listitem').map((item) => item.textContent)
}

describe('Timeline', () => {
  it('orders the entries newest first', async () => {
    const { container } = render(<Timeline history={[received, started, sent]} />)

    expect(events()).toEqual([
      expect.stringContaining('Statut : En cours → Devis envoyé'),
      expect.stringContaining('Statut : Nouvelle → En cours'),
      expect.stringContaining('Demande reçue via le site vitrine'),
    ])
    expect((await axe(container)).violations).toEqual([])
  })

  it('keeps the later of two entries of the same instant first', () => {
    render(<Timeline history={[started, { ...sent, createdAt: started.createdAt }]} />)

    expect(events()[0]).toContain('Devis envoyé')
  })

  it('names the author of a change, or a neutral label without one', () => {
    render(<Timeline history={[received, started, sent]} />)

    const [last, middle, first] = events()
    expect(last).toContain("Un membre de l'équipe, le 9 déc. 2026")
    expect(middle).toContain('Julien Lambert, le 8 déc. 2026')
    expect(first).not.toContain("Un membre de l'équipe")
  })
})
