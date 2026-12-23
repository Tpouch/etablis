import { ACCENTS, type Accent } from '@etabli/shared/enums'
import { ACCENT_LABELS } from '@etabli/shared/labels'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { AccentPicker } from './accent-picker'

function Picker() {
  const [accent, setAccent] = useState<Accent>('cordeau')
  return <AccentPicker value={accent} onChange={setAccent} />
}

const checked = () => screen.getByRole<HTMLInputElement>('radio', { checked: true }).value

describe('AccentPicker', () => {
  it('offers exactly the shared accents, each with its name in sight', async () => {
    const { container } = render(<Picker />)

    const radios = screen.getAllByRole<HTMLInputElement>('radio')
    expect(radios.map((radio) => radio.value)).toEqual([...ACCENTS])
    for (const label of Object.values(ACCENT_LABELS)) {
      expect(screen.getByText(label).className).not.toContain('sr-only')
    }
    expect((await axe(container)).violations).toEqual([])
  })

  it('moves the selection with the arrow keys', async () => {
    // jsdom has no CSS.escape, which user-event needs to walk a radio group.
    vi.stubGlobal('CSS', { escape: (value: string) => value })
    render(<Picker />)

    await userEvent.tab()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}')
    expect(checked()).toBe('brique')
    await userEvent.keyboard('{ArrowLeft}')
    expect(checked()).toBe('sapin')
    vi.unstubAllGlobals()
  })
})
