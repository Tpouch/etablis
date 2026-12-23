import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentType, useState } from 'react'
import { vi } from 'vitest'

import type { StepProps } from './step-frame'
import { EMPTY_DRAFT, type QuoteDraft } from './use-quote-draft'

/** Test helper: renders a step with a live draft, as the form does. */
export function renderStep(Step: ComponentType<StepProps>, initial: Partial<QuoteDraft> = {}) {
  const onContinue = vi.fn()
  const onBack = vi.fn()
  const latest = { draft: { ...EMPTY_DRAFT, ...initial } }
  function Harness() {
    const [draft, setDraft] = useState(latest.draft)
    return (
      <Step
        draft={draft}
        onChange={(patch) => {
          latest.draft = { ...latest.draft, ...patch }
          setDraft(latest.draft)
        }}
        onContinue={onContinue}
        onBack={onBack}
      />
    )
  }
  const { container } = render(<Harness />)
  return { container, latest, onContinue, onBack, user: userEvent.setup() }
}

export function continueButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Continuer' })
}

/** The text a field points at with `aria-describedby`. */
export function descriptionOf(element: HTMLElement): string {
  const ids = element.getAttribute('aria-describedby')?.split(' ') ?? []
  return ids.map((id) => document.getElementById(id)?.textContent ?? '').join(' ')
}
