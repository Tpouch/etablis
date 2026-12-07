import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Hammer } from 'lucide-react'
import { useState } from 'react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { Choice, type ChoiceOption } from './choice'

type Work = 'dressing' | 'cuisine' | 'escalier'

const OPTIONS: ChoiceOption<Work>[] = [
  {
    value: 'dressing',
    label: 'Agencement et dressing',
    description: 'Placards, dressings, bibliothèques',
    icon: Hammer,
  },
  { value: 'cuisine', label: 'Cuisine', description: 'Cuisine complète, îlot, plan de travail' },
  { value: 'escalier', label: 'Escalier' },
]

function ControlledChoice({ onChange }: { onChange?: (value: Work) => void }) {
  const [value, setValue] = useState<Work | undefined>(undefined)
  return (
    <Choice
      name="work"
      legend="Quel type de travaux ?"
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        setValue(next)
        onChange?.(next)
      }}
    />
  )
}

describe('Choice', () => {
  // jsdom has no CSS.escape, which user-event needs to walk a radio group with the arrow keys.
  beforeAll(() => {
    vi.stubGlobal('CSS', { escape: (value: string) => value.replace(/["\\]/g, '\\$&') })
  })
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('renders a named radio group with one radio per option', async () => {
    const { container } = render(<ControlledChoice />)

    expect(screen.getByRole('radiogroup', { name: 'Quel type de travaux ?' })).toBeTruthy()
    const radios = screen.getAllByRole<HTMLInputElement>('radio')
    expect(radios).toHaveLength(3)
    expect(radios.every((radio) => radio.name === 'work' && !radio.checked)).toBe(true)
    const dressing = screen.getByRole('radio', { name: 'Agencement et dressing' })
    const descriptionId = dressing.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(descriptionId)?.textContent).toBe(
      'Placards, dressings, bibliothèques',
    )
    expect((await axe(container)).violations).toEqual([])
  })

  it('selects an option when its tile is clicked', async () => {
    const onChange = vi.fn()
    render(<ControlledChoice onChange={onChange} />)

    await userEvent.click(screen.getByText('Cuisine'))
    expect(onChange).toHaveBeenCalledWith('cuisine')
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Cuisine' }).checked).toBe(true)
  })

  it('moves the selection with the arrow keys', async () => {
    const onChange = vi.fn()
    render(<ControlledChoice onChange={onChange} />)

    await userEvent.click(screen.getByText('Cuisine'))
    await userEvent.keyboard('{ArrowDown}')
    expect(onChange).toHaveBeenLastCalledWith('escalier')
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Escalier' }).checked).toBe(true)
  })

  it('marks the radio group invalid and describes each radio with the error', () => {
    render(
      <Choice
        name="work"
        legend="Quel type de travaux ?"
        options={OPTIONS}
        value={undefined}
        onChange={vi.fn()}
        error="Choisissez un type de travaux."
      />,
    )

    // ARIA supports aria-invalid on the radiogroup, not on its radios.
    const group = screen.getByRole('radiogroup', { name: 'Quel type de travaux ?' })
    expect(group.getAttribute('aria-invalid')).toBe('true')
    const described = (name: string) => {
      const radio = screen.getByRole('radio', { name })
      expect(radio.getAttribute('aria-invalid')).toBeNull()
      return (radio.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent)
    }
    expect(described('Agencement et dressing')).toEqual([
      'Placards, dressings, bibliothèques',
      'Choisissez un type de travaux.',
    ])
    expect(described('Escalier')).toEqual(['Choisissez un type de travaux.'])
  })

  it('shows the error under the group', async () => {
    const { container } = render(
      <Choice
        name="budget"
        legend="Quel budget envisagez-vous ?"
        options={OPTIONS}
        value={undefined}
        onChange={vi.fn()}
        error="Choisissez un budget."
      />,
    )

    const group = screen.getByRole('radiogroup', { name: 'Quel budget envisagez-vous ?' })
    expect(group.textContent).toContain('Choisissez un budget.')
    expect((await axe(container)).violations).toEqual([])
  })

  it('can hide its legend visually when a heading already says it', () => {
    render(
      <Choice
        name="work"
        legend="Quel type de travaux ?"
        hideLegend
        options={OPTIONS}
        value="cuisine"
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByText('Quel type de travaux ?').className).toContain('sr-only')
    expect(screen.getByRole('radiogroup', { name: 'Quel type de travaux ?' })).toBeTruthy()
  })
})
