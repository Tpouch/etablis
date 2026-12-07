import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { Stepper } from './stepper'

function segments(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('[data-segment]')).map(
    (segment) => segment.getAttribute('data-segment') ?? '',
  )
}

describe('Stepper', () => {
  it('renders "Étape 3 sur 7" and a bar of seven segments, three of them done', async () => {
    const { container } = render(<Stepper current={3} total={7} />)

    expect(screen.getByText('Étape 3 sur 7')).toBeTruthy()
    expect(segments(container)).toEqual(['done', 'done', 'done', 'todo', 'todo', 'todo', 'todo'])
    expect((await axe(container)).violations).toEqual([])
  })

  it('shows the step name when given', () => {
    render(<Stepper current={3} total={7} label="Photos" />)

    expect(screen.getByText('Photos')).toBeTruthy()
  })

  it('hides the bar from assistive technologies, the text already says it', () => {
    const { container } = render(<Stepper current={1} total={7} />)

    expect(
      container.querySelector('[data-segment]')?.parentElement?.getAttribute('aria-hidden'),
    ).toBe('true')
  })

  it('keeps the current step within the bounds', () => {
    const { container } = render(<Stepper current={9} total={7} />)

    expect(screen.getByText('Étape 7 sur 7')).toBeTruthy()
    expect(segments(container).every((segment) => segment === 'done')).toBe(true)
  })
})
