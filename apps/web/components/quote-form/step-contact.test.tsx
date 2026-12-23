import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { StepContact } from './step-contact'
import type { StepProps } from './step-frame'
import { descriptionOf, renderStep } from './test-step'

function Step(props: Readonly<StepProps>) {
  return <StepContact {...props} businessName="Menuiserie Lambert" />
}

const CLAIRE = {
  name: 'Claire Martin',
  email: 'claire.martin@mail.example',
  phone: '06 39 98 12 34',
  contactPreference: 'phone',
} as const

const next = () => screen.getByRole('button', { name: 'Vérifier ma demande' })

describe('StepContact', () => {
  it('refuses an invalid phone number', async () => {
    const { container, onContinue, user } = renderStep(Step, { ...CLAIRE, phone: '06 39' })
    await user.click(next())

    expect(onContinue).not.toHaveBeenCalled()
    const phone = screen.getByLabelText(/Téléphone \*/)
    expect(document.activeElement).toBe(phone)
    expect(descriptionOf(phone)).toBe('Numéro de téléphone invalide, par exemple 06 12 34 56 78.')
    expect((await axe(container)).violations).toEqual([])
  })

  it('asks how the visitor would rather be contacted', async () => {
    const { latest, onContinue, user } = renderStep(Step, {
      ...CLAIRE,
      contactPreference: undefined,
    })
    await user.click(next())
    expect(screen.getByRole('radiogroup', { name: 'Votre préférence de contact *' })).toBeDefined()
    const phone = screen.getByRole('radio', { name: 'Téléphone' })
    expect(document.activeElement).toBe(phone)
    expect(descriptionOf(phone)).toBe('Choisissez comment vous préférez être contacté.')

    await user.click(screen.getByRole('radio', { name: 'Email' }))
    expect(latest.draft.contactPreference).toBe('email')
    await user.click(next())
    expect(onContinue).toHaveBeenCalledOnce()
  })
})
