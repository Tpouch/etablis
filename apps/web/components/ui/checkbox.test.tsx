import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { Checkbox } from './checkbox'

const CONSENT = "J'accepte que mes informations soient utilisées pour traiter ma demande de devis."

describe('Checkbox', () => {
  it('renders a native checkbox named by its visible label', async () => {
    const { container } = render(<Checkbox label={CONSENT} name="consent" />)

    const checkbox = screen.getByRole<HTMLInputElement>('checkbox', { name: CONSENT })
    expect(checkbox.type).toBe('checkbox')
    expect(checkbox.name).toBe('consent')
    expect((await axe(container)).violations).toEqual([])
  })

  it('toggles from a click on the label', async () => {
    const onChange = vi.fn()
    render(<Checkbox label={CONSENT} name="consent" onChange={onChange} />)

    await userEvent.click(screen.getByText(CONSENT))
    expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(true)
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('toggles from the keyboard', async () => {
    render(<Checkbox label={CONSENT} name="consent" />)

    await userEvent.tab()
    await userEvent.keyboard(' ')
    expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(true)
  })

  it('links an error to the checkbox', async () => {
    const { container } = render(
      <Checkbox label={CONSENT} name="consent" error="Votre accord est nécessaire." />,
    )

    const checkbox = screen.getByRole('checkbox', { name: CONSENT })
    expect(checkbox.getAttribute('aria-invalid')).toBe('true')
    const messageId = checkbox.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(messageId)?.textContent).toBe('Votre accord est nécessaire.')
    expect((await axe(container)).violations).toEqual([])
  })

  it('accepts rich content as its label', () => {
    render(
      <Checkbox
        name="consent"
        label={
          <>
            J&apos;accepte la <a href="/confidentialite">politique de confidentialité</a>.
          </>
        }
      />,
    )

    expect(
      screen.getByRole('checkbox', { name: "J'accepte la politique de confidentialité." }),
    ).toBeTruthy()
  })
})
