import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { Textarea } from './textarea'

describe('Textarea', () => {
  it('labels the textarea and links the hint', async () => {
    const { container } = render(
      <Textarea
        label="Décrivez votre projet *"
        name="description"
        hint="Dimensions, matériaux, contraintes d'accès."
      />,
    )

    const textarea = screen.getByRole('textbox', { name: 'Décrivez votre projet *' })
    expect(textarea.tagName).toBe('TEXTAREA')
    expect(textarea.getAttribute('name')).toBe('description')
    const hintId = textarea.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(hintId)?.textContent).toBe(
      "Dimensions, matériaux, contraintes d'accès.",
    )
    expect((await axe(container)).violations).toEqual([])
  })

  it('counts characters against maxLength as the visitor types', async () => {
    render(<Textarea label="Description" name="description" maxLength={2000} />)

    expect(screen.getByText('0 / 2000')).toBeTruthy()
    await userEvent.type(screen.getByRole('textbox', { name: 'Description' }), 'Un dressing')
    expect(screen.getByText('11 / 2000')).toBeTruthy()
  })

  it('counts the value of a controlled textarea', async () => {
    function Controlled() {
      const [value, setValue] = useState('Placard')
      return (
        <Textarea
          label="Description"
          name="description"
          maxLength={500}
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
          }}
        />
      )
    }
    render(<Controlled />)

    expect(screen.getByText('7 / 500')).toBeTruthy()
    await userEvent.type(screen.getByRole('textbox', { name: 'Description' }), 's')
    expect(screen.getByText('8 / 500')).toBeTruthy()
  })

  it('marks the textarea invalid and links the error', async () => {
    const { container } = render(
      <Textarea
        label="Description"
        name="description"
        error="Décrivez votre projet en 20 caractères au moins."
      />,
    )

    const textarea = screen.getByRole('textbox', { name: 'Description' })
    expect(textarea.getAttribute('aria-invalid')).toBe('true')
    const errorId = textarea.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(errorId)?.textContent).toBe(
      'Décrivez votre projet en 20 caractères au moins.',
    )
    expect((await axe(container)).violations).toEqual([])
  })
})
