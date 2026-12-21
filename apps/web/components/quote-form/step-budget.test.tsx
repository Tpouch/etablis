import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { StepBudget } from './step-budget'
import { continueButton, descriptionOf, renderStep } from './test-step'

describe('StepBudget', () => {
  it('asks for a budget', async () => {
    const { container, onContinue, user } = renderStep(StepBudget)
    await user.click(continueButton())

    expect(onContinue).not.toHaveBeenCalled()
    const [first] = screen.getAllByRole('radio')
    expect(document.activeElement).toBe(first)
    expect(first && descriptionOf(first)).toContain('Choisissez un budget.')
    expect((await axe(container)).violations).toEqual([])
  })

  it('takes a range or "je ne sais pas", never both', async () => {
    const { latest, onContinue, user } = renderStep(StepBudget)
    const unsure = screen.getByRole<HTMLInputElement>('checkbox', {
      name: "Je ne sais pas encore, j'aimerais un conseil",
    })
    await user.click(unsure)
    expect(latest.draft.budget).toBe('unknown')

    const range = screen.getByRole<HTMLInputElement>('radio', { name: /^5.000/ })
    await user.click(range)
    expect(latest.draft.budget).toBe('5k_10k')
    expect(unsure.checked).toBe(false)

    await user.click(unsure)
    expect(range.checked).toBe(false)
    await user.click(unsure)
    expect(latest.draft.budget).toBeUndefined()

    await user.click(range)
    await user.click(continueButton())
    expect(onContinue).toHaveBeenCalledOnce()
  })

  it('records that the budget is unknown when skipped', async () => {
    const { latest, onContinue, user } = renderStep(StepBudget)
    await user.click(screen.getByRole('button', { name: 'Passer cette étape' }))

    expect(latest.draft.budget).toBe('unknown')
    expect(onContinue).toHaveBeenCalledOnce()
  })
})
