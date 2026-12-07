import { QUOTE_STATUSES } from '@etabli/shared/enums'
import { STATUS_LABELS } from '@etabli/shared/labels'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { StatusBadge } from './status-badge'

describe('StatusBadge', () => {
  it('renders the label of quote_sent', async () => {
    const { container } = render(<StatusBadge status="quote_sent" />)

    expect(screen.getByText(STATUS_LABELS.quote_sent)).toBeTruthy()
    expect((await axe(container)).violations).toEqual([])
  })

  it.each(QUOTE_STATUSES)('marks %s with a decorative square in its status colour', (status) => {
    const { container } = render(<StatusBadge status={status} />)

    const square = container.querySelector('[aria-hidden="true"]')
    expect(square?.className).toContain(`bg-status-${status.replace('_', '-')}-fg`)
    expect(container.textContent).toBe(STATUS_LABELS[status])
  })
})
