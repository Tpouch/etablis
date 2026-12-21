import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { StepTimeframe } from './step-timeframe'
import { continueButton, descriptionOf, renderStep } from './test-step'

describe('StepTimeframe', () => {
  it('asks for a timeframe', async () => {
    const { container, onContinue, user } = renderStep(StepTimeframe)
    await user.click(continueButton())

    expect(onContinue).not.toHaveBeenCalled()
    const first = screen.getByRole('radio', { name: 'Dès que possible' })
    expect(document.activeElement).toBe(first)
    expect(descriptionOf(first)).toContain('Choisissez un délai.')
    expect((await axe(container)).violations).toEqual([])
  })

  it('records a date that depends on other work', async () => {
    const { latest, onContinue, user } = renderStep(StepTimeframe)
    await user.click(screen.getByRole('radio', { name: 'Dans les 3 mois' }))
    await user.click(screen.getByRole('checkbox', { name: /dépend d'un autre chantier/ }))
    expect(latest.draft).toMatchObject({
      timeframe: 'within_3_months',
      timeframeDependsOnOtherWork: true,
    })

    await user.click(continueButton())
    expect(onContinue).toHaveBeenCalledOnce()
  })

  it('records that there is no date when skipped', async () => {
    const { latest, onContinue, user } = renderStep(StepTimeframe)
    await user.click(screen.getByRole('button', { name: 'Passer cette étape' }))

    expect(latest.draft.timeframe).toBe('no_date')
    expect(onContinue).toHaveBeenCalledOnce()
  })
})
