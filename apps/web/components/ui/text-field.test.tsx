import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { TextField } from './text-field'

describe('TextField', () => {
  it('labels the input with a visible label and links the hint', async () => {
    const { container } = render(
      <TextField
        label="Adresse email *"
        name="email"
        type="email"
        hint="Nous vous répondons uniquement à cette adresse."
      />,
    )

    const input = screen.getByRole('textbox', { name: 'Adresse email *' })
    expect(input.getAttribute('name')).toBe('email')
    expect(input.getAttribute('type')).toBe('email')
    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(screen.getByText('Adresse email *').tagName).toBe('LABEL')

    const hintId = input.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(hintId)?.textContent).toBe(
      'Nous vous répondons uniquement à cette adresse.',
    )
    expect((await axe(container)).violations).toEqual([])
  })

  it('marks the input invalid and links the error in place of the hint', async () => {
    const { container } = render(
      <TextField
        label="Adresse email *"
        name="email"
        hint="Nous vous répondons uniquement à cette adresse."
        error="Adresse incomplète. Exemple : marie@exemple.fr"
      />,
    )

    const input = screen.getByRole('textbox', { name: 'Adresse email *' })
    expect(input.getAttribute('aria-invalid')).toBe('true')

    const errorId = input.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(errorId)?.textContent).toBe(
      'Adresse incomplète. Exemple : marie@exemple.fr',
    )
    expect(screen.queryByText('Nous vous répondons uniquement à cette adresse.')).toBeNull()
    expect((await axe(container)).violations).toEqual([])
  })

  it('keeps a caller-provided id', () => {
    render(<TextField label="Téléphone" name="phone" id="phone" />)

    expect(screen.getByRole('textbox', { name: 'Téléphone' }).id).toBe('phone')
  })
})
