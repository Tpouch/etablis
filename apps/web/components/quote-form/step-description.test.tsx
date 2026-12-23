import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { StepDescription } from './step-description'
import { continueButton, descriptionOf, renderStep } from './test-step'

describe('StepDescription', () => {
  it('refuses a description of 10 characters', async () => {
    const { container, onContinue, user } = renderStep(StepDescription, { commune: 'Seynod' })
    const description = screen.getByLabelText(/Décrivez votre projet/)
    await user.type(description, 'Un placard')
    await user.click(continueButton())

    expect(onContinue).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(description)
    expect(description.getAttribute('aria-invalid')).toBe('true')
    expect(descriptionOf(description)).toBe('Décrivez votre projet en 20 caractères au moins.')
    expect((await axe(container)).violations).toEqual([])
  })

  it('drops an error as soon as the field is corrected, and goes on', async () => {
    const { onContinue, user } = renderStep(StepDescription, {
      description: 'Un dressing sous pente pour la chambre.',
    })
    const commune = screen.getByLabelText(/Commune du chantier/)
    await user.click(continueButton())
    expect(document.activeElement).toBe(commune)
    expect(descriptionOf(commune)).toBe('Indiquez la commune des travaux.')

    await user.type(commune, 'Seynod')
    expect(commune.hasAttribute('aria-invalid')).toBe(false)
    await user.click(continueButton())
    expect(onContinue).toHaveBeenCalledOnce()
  })
})
