import { render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { StepFrame } from './step-frame'

const frame = (
  <StepFrame step={6} title="Comment vous joindre ?" lead="" onSubmit={vi.fn()}>
    <input name="email" aria-label="Email" />
  </StepFrame>
)

describe('StepFrame', () => {
  it('keeps the answers out of the URL when submitted before React is ready', () => {
    const page = new DOMParser().parseFromString(renderToString(frame), 'text/html')

    expect(page.querySelector('form')?.method).toBe('post')
    expect(page.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true)
  })

  it('takes no answer before React is ready, as React would reset it', () => {
    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = renderToString(frame)
    const inert = () => container.querySelector('input')?.closest('[inert]')
    expect(inert()).toBeTruthy()

    render(frame, { container, hydrate: true })

    expect(inert()).toBeNull()
  })

  it('can be submitted once React is ready', () => {
    render(frame)

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Continuer' }).disabled).toBe(
      false,
    )
  })
})
