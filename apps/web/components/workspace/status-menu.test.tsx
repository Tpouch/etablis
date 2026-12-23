import { QUOTE_STATUSES } from '@etabli/shared/enums'
import { STATUS_LABELS } from '@etabli/shared/labels'
import { ALLOWED_TRANSITIONS } from '@etabli/shared/status'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { StatusMenu, type StatusMenuProps } from './status-menu'

const noop: StatusMenuProps['action'] = (state) => Promise.resolve(state)

function options() {
  return screen.queryAllByRole('button').map((button) => button.textContent)
}

describe('StatusMenu', () => {
  it('offers only "En cours" and "Perdue" for a new request', async () => {
    const { container } = render(<StatusMenu status="new" action={noop} />)

    expect(options()).toEqual(['En cours', 'Perdue'])
    expect(screen.getByRole('status').textContent).toContain('Nouvelle')
    expect((await axe(container)).violations).toEqual([])
  })

  it.each(QUOTE_STATUSES)('offers the allowed transitions from %s', (status) => {
    render(<StatusMenu status={status} action={noop} />)

    expect(options()).toEqual(ALLOWED_TRANSITIONS[status].map((next) => STATUS_LABELS[next]))
  })

  it('says that a won request is final, before and after', () => {
    const { rerender } = render(<StatusMenu status="quote_sent" action={noop} />)
    expect(screen.getByText('Une demande gagnée ne change plus de statut.')).toBeTruthy()

    rerender(<StatusMenu status="won" action={noop} />)
    expect(screen.getByText('Ce statut est définitif.')).toBeTruthy()
  })

  it('sends the chosen status and shows the error that comes back', async () => {
    const action = vi.fn<StatusMenuProps['action']>().mockResolvedValue({ error: 'Impossible.' })
    render(<StatusMenu status="new" action={action} />)

    await userEvent.click(screen.getByRole('button', { name: 'Perdue' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Impossible.')
    expect(action.mock.lastCall?.[1].get('status')).toBe('lost')
  })
})
