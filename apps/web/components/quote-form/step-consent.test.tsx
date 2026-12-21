import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { type ReviewedRequest, StepConsent } from './step-consent'
import { descriptionOf } from './test-step'

const REQUEST: ReviewedRequest = {
  serviceId: 'svc-dressings',
  workType: 'Dressings et placards',
  description: 'Un dressing sous pente pour la chambre.',
  commune: 'Seynod',
  budget: '5k_10k',
  timeframe: 'within_3_months',
  timeframeDependsOnOtherWork: true,
  name: 'Claire Martin',
  email: 'claire.martin@mail.example',
  phone: '06 39 98 12 34',
  contactPreference: 'phone',
}

function renderConsent(props: Partial<ComponentProps<typeof StepConsent>> = {}) {
  const onSend = vi.fn()
  const onEdit = vi.fn()
  const { container } = render(
    <StepConsent
      businessName="Menuiserie Lambert"
      request={REQUEST}
      photos={[]}
      photosLabel="Aucune photo"
      onEdit={onEdit}
      onSend={onSend}
      onBack={vi.fn()}
      pending={false}
      failure={undefined}
      {...props}
    />,
  )
  return { container, onSend, onEdit, user: userEvent.setup() }
}

const send = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Envoyer ma demande' })

describe('StepConsent', () => {
  it('asks for the consent before sending', async () => {
    const { container, onSend, user } = renderConsent()
    await user.click(send())
    expect(onSend).not.toHaveBeenCalled()
    const consent = screen.getByRole('checkbox')
    expect(document.activeElement).toBe(consent)
    expect(descriptionOf(consent)).toBe('Votre accord est nécessaire pour envoyer la demande.')
    expect((await axe(container)).violations).toEqual([])

    await user.click(consent)
    expect(descriptionOf(consent)).toBe('')
    await user.click(send())
    expect(onSend).toHaveBeenCalledExactlyOnceWith({ consent: true, website: undefined })
  })

  it('recaps the request and opens a step again', async () => {
    const { container, onEdit, user } = renderConsent()
    const recap = container.querySelector('dl')?.textContent
    expect(recap).toContain('Dressings et placards')
    expect(recap).toContain('Dans les 3 mois, selon un autre chantier')
    expect(recap).toContain('Claire Martin, 06 39 98 12 34, claire.martin@mail.example')
    expect(recap).toContain('Aucune photo')

    await user.click(screen.getByRole('button', { name: /Modifier\s*Budget/ }))
    expect(onEdit).toHaveBeenCalledWith(4)
  })

  it('hides the honeypot from people and hands over what a bot typed', async () => {
    const { container, onSend, user } = renderConsent()
    const honeypot = container.querySelector<HTMLInputElement>('input[name="website"]')
    expect(honeypot?.tabIndex).toBe(-1)
    expect(honeypot?.autocomplete).toBe('off')
    expect(screen.queryByRole('textbox')).toBeNull()

    if (honeypot) honeypot.value = 'https://spam.example'
    await user.click(screen.getByRole('checkbox'))
    await user.click(send())
    expect(onSend).toHaveBeenCalledWith({ consent: true, website: 'https://spam.example' })
  })

  it('freezes the step while the request is being sent', () => {
    renderConsent({ pending: true })

    for (const button of screen.getAllByRole<HTMLButtonElement>('button')) {
      expect(button.disabled).toBe(true)
    }
  })

  it('moves the focus to the reason of a failure', () => {
    renderConsent({ failure: 'Trop de demandes envoyées.' })

    expect(document.activeElement).toBe(screen.getByRole('alert'))
  })
})
