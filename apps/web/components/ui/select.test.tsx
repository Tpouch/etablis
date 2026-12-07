import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { Select } from './select'

describe('Select', () => {
  it('renders a labelled native select with its options', async () => {
    const { container } = render(
      <Select label="Budget indicatif" name="budget" defaultValue="5k_10k">
        <option value="2k_5k">2 000 - 5 000 €</option>
        <option value="5k_10k">5 000 - 10 000 €</option>
      </Select>,
    )

    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Budget indicatif' })
    expect(select.tagName).toBe('SELECT')
    expect(select.name).toBe('budget')
    expect(select.value).toBe('5k_10k')
    expect((await axe(container)).violations).toEqual([])
  })

  it('lets the visitor pick an option', async () => {
    render(
      <Select label="Budget indicatif" name="budget">
        <option value="2k_5k">2 000 - 5 000 €</option>
        <option value="5k_10k">5 000 - 10 000 €</option>
      </Select>,
    )

    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Budget indicatif' })
    await userEvent.selectOptions(select, '5k_10k')
    expect(select.value).toBe('5k_10k')
  })

  it('marks the select invalid and links the error', async () => {
    const { container } = render(
      <Select label="Budget indicatif" name="budget" error="Choisissez un budget.">
        <option value="">Choisir</option>
      </Select>,
    )

    const select = screen.getByRole('combobox', { name: 'Budget indicatif' })
    expect(select.getAttribute('aria-invalid')).toBe('true')
    const errorId = select.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(errorId)?.textContent).toBe('Choisissez un budget.')
    expect((await axe(container)).violations).toEqual([])
  })
})
