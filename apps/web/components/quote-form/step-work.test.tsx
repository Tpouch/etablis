import { siteViewFixture } from '@etabli/shared/fixtures'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import type { StepProps } from './step-frame'
import { chosenWork, StepWork } from './step-work'
import { continueButton, descriptionOf, renderStep } from './test-step'
import { EMPTY_DRAFT } from './use-quote-draft'

const { services } = siteViewFixture

function Step(props: Readonly<StepProps>) {
  return <StepWork {...props} services={services} />
}

describe('StepWork', () => {
  it('offers every service, then another project', async () => {
    const { container } = renderStep(Step)

    expect(screen.getAllByRole<HTMLInputElement>('radio').map((radio) => radio.value)).toEqual([
      'svc-cuisines',
      'svc-escaliers',
      'svc-dressings',
      'autre',
    ])
    expect((await axe(container)).violations).toEqual([])
  })

  it('asks for a choice before going on', async () => {
    const { onContinue, user } = renderStep(Step)
    await user.click(continueButton())

    expect(onContinue).not.toHaveBeenCalled()
    const first = screen.getByRole('radio', { name: 'Cuisines' })
    expect(document.activeElement).toBe(first)
    expect(descriptionOf(first)).toContain('Choisissez un type de travaux.')
  })

  it('shows why the service sent was refused', () => {
    render(
      <StepWork
        services={services}
        draft={EMPTY_DRAFT}
        onChange={vi.fn()}
        onContinue={vi.fn()}
        refusal="Ce service n'est plus proposé."
      />,
    )

    expect(descriptionOf(screen.getByRole('radio', { name: 'Cuisines' }))).toContain(
      "Ce service n'est plus proposé.",
    )
  })

  it('records the service chosen, or none for another project', async () => {
    const { latest, onContinue, user } = renderStep(Step)
    await user.click(screen.getByRole('radio', { name: 'Escaliers' }))
    expect(latest.draft.serviceId).toBe('svc-escaliers')

    await user.click(screen.getByRole('radio', { name: 'Autre projet' }))
    expect(latest.draft.serviceId).toBeNull()

    await user.click(continueButton())
    expect(onContinue).toHaveBeenCalledOnce()
  })

  it('forgets a service that is no longer on the site', () => {
    expect(chosenWork(services, 'svc-supprime')).toBeUndefined()
    expect(chosenWork(services, 'svc-cuisines')).toEqual({
      serviceId: 'svc-cuisines',
      workType: 'Cuisines',
    })
  })
})
