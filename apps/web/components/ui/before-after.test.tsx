import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { BeforeAfter } from './before-after'

function renderSlider() {
  return render(
    <BeforeAfter
      before="/api/public/files/orgs/1/avant.webp"
      after="/api/public/files/orgs/1/apres.webp"
      alt="Escalier rénové en frêne, Talloires"
    />,
  )
}

function slider(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>('slider', { name: 'Comparer avant et après' })
}

/** Where the split is drawn: the clip edge, the rule and the handle all read `--split`. */
function split(): string {
  const after = screen.getByRole('img', { name: 'Escalier rénové en frêne, Talloires, après' })
  const frame = after.closest<HTMLElement>('[data-after]')
  expect(frame?.style.clipPath).toBe('inset(0 0 0 var(--split))')
  return frame?.parentElement?.style.getPropertyValue('--split') ?? ''
}

/** The native thumb stays 28 px (half the handle) inside each edge: the split follows it. */
function at(position: number): string {
  return `calc(28px + (100% - 56px) * ${String(position)} / 100)`
}

describe('BeforeAfter', () => {
  it('shows both photos split in the middle, with a labelled range input', async () => {
    const { container } = renderSlider()

    expect(
      screen.getByRole('img', { name: 'Escalier rénové en frêne, Talloires, avant' }),
    ).toBeTruthy()
    expect(slider().type).toBe('range')
    expect(slider().value).toBe('50')
    expect(split()).toBe(at(50))
    expect(slider().getAttribute('aria-valuetext')).toBe('50\u00a0% avant')
    expect((await axe(container)).violations).toEqual([])
  })

  it('moves to the right with ArrowRight and reveals less of the after photo', () => {
    renderSlider()

    fireEvent.keyDown(slider(), { key: 'ArrowRight' })

    expect(slider().value).toBe('55')
    expect(split()).toBe(at(55))
    expect(slider().getAttribute('aria-valuetext')).toBe('55\u00a0% avant')
  })

  it('moves to the left with ArrowLeft and jumps to the ends with Home and End', () => {
    renderSlider()

    fireEvent.keyDown(slider(), { key: 'ArrowLeft' })
    expect(Number(slider().value)).toBeLessThan(50)

    fireEvent.keyDown(slider(), { key: 'End' })
    expect(slider().value).toBe('100')

    fireEvent.keyDown(slider(), { key: 'Home' })
    expect(slider().value).toBe('0')
    fireEvent.keyDown(slider(), { key: 'ArrowLeft' })
    expect(slider().value).toBe('0')
  })

  it('follows the pointer through the native input', () => {
    renderSlider()

    fireEvent.change(slider(), { target: { value: '20' } })

    expect(split()).toBe(at(20))
  })
})
