import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import WorkspaceError from './error'

it('explains the failure and tries again on demand', async () => {
  const retry = vi.fn()
  render(<WorkspaceError retry={retry} />)

  expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Impossible')
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(retry).toHaveBeenCalledOnce()
})
