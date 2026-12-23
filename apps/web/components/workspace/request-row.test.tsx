import { requestListFixture } from '@etabli/shared/fixtures'
import type { RequestListItem } from '@etabli/shared/requests'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { RequestCard } from './request-card'
import { RequestRow } from './request-row'

// Shows the `prefetch` prop, which the real link keeps to itself.
vi.mock('next/link', () => ({
  default: ({ prefetch, ...props }: React.ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a data-prefetch={String(prefetch)} {...props} />
  ),
}))

const [unread, , read] = requestListFixture.items as [
  RequestListItem,
  RequestListItem,
  RequestListItem,
]

describe.each([
  ['RequestRow', RequestRow],
  ['RequestCard', RequestCard],
])('%s', (_name, Item) => {
  it('links to the request without prefetching it, which would mark it as read', async () => {
    const { container } = render(<Item request={unread} />)

    const link = screen.getByRole('link', { name: /Claire Martin/ })
    expect(link.getAttribute('href')).toBe('/app/demandes/req-0142')
    expect(link.dataset.prefetch).toBe('false')
    expect((await axe(container)).violations).toEqual([])
  })

  it('marks an unread request only', () => {
    const { rerender } = render(<Item request={unread} />)
    expect(screen.getByText('Non lue')).toBeTruthy()

    rerender(<Item request={read} />)
    expect(screen.queryByText('Non lue')).toBeNull()
  })

  it('shows the reference in Geist Mono', () => {
    render(<Item request={unread} />)

    expect(screen.getByText('DEV-2026-0142').className).toContain('font-mono')
  })

  it('counts the photos when there are some', () => {
    const { rerender } = render(<Item request={unread} />)
    expect(screen.getByText(/2 photos/)).toBeTruthy()

    rerender(<Item request={{ ...unread, photoCount: 0 }} />)
    expect(screen.queryByText(/photo/)).toBeNull()
  })
})
