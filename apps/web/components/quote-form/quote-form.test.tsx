import { siteViewFixture } from '@etabli/shared/fixtures'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { startTransition, useSyncExternalStore } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { QuoteForm } from './quote-form'
import { submitQuote, type SubmitQuoteResult } from './submit-quote'
import { stubBlobUrls } from './test-photos'
import { descriptionOf } from './test-step'
import { draftKey, type QuoteDraft } from './use-quote-draft'

vi.mock('./submit-quote', () => ({ submitQuote: vi.fn() }))

// One object for all renders, like the router of Next.js.
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }))
const { replace, refresh } = router
// Like Next.js, `useSearchParams` follows `history.pushState`, `replaceState` and the Back button.
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        (notify) => {
          const spies = (['pushState', 'replaceState'] as const).map((method) => {
            const original = history[method].bind(history)
            return vi.spyOn(history, method).mockImplementation((...args) => {
              original(...args)
              notify()
            })
          })
          addEventListener('popstate', notify)
          return () => {
            for (const spy of spies) spy.mockRestore()
            removeEventListener('popstate', notify)
          }
        },
        () => location.search,
      ),
    ),
}))

const { slug } = siteViewFixture.organization

const ANSWERS: Partial<QuoteDraft> = {
  serviceId: 'svc-dressings',
  description: 'Un dressing sous pente pour la chambre.',
  commune: 'Seynod',
  budget: '5k_10k',
  timeframe: 'within_3_months',
  name: 'Claire Martin',
  email: 'claire.martin@mail.example',
  phone: '06 39 98 12 34',
  contactPreference: 'phone',
}

function open(url: string, stored?: Partial<QuoteDraft>) {
  history.replaceState(null, '', url)
  if (stored) sessionStorage.setItem(draftKey(slug), JSON.stringify(stored))
  const view = render(<QuoteForm site={siteViewFixture} />)
  return { ...view, user: userEvent.setup() }
}

const heading = () => screen.getByRole('heading', { level: 1 })
const next = () => screen.getByRole('button', { name: 'Continuer' })
const storedDraft = () => sessionStorage.getItem(draftKey(slug))

async function addPhoto(user: UserEvent, container: HTMLElement) {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')
  if (input === null) throw new Error('No file input')
  await user.upload(input, new File(['x'], 'mur.jpg', { type: 'image/jpeg' }))
}

describe('QuoteForm', () => {
  let restore: () => void
  beforeEach(() => {
    restore = stubBlobUrls()
    vi.mocked(submitQuote).mockResolvedValue({ ok: true, reference: 'DEV-2026-0142' })
  })
  afterEach(() => {
    restore()
    vi.mocked(submitQuote).mockReset()
    replace.mockReset()
    refresh.mockReset()
    sessionStorage.clear()
  })

  it('goes through the seven steps and sends the request once', async () => {
    const { container, user } = open('/devis')

    await user.click(screen.getByRole('radio', { name: 'Dressings et placards' }))
    await user.click(next())
    expect(document.activeElement).toBe(heading())
    expect(heading().textContent).toBe('Parlez-nous de votre projet')
    await user.type(
      screen.getByLabelText(/Décrivez votre projet/),
      'Un dressing sous pente pour la chambre.',
    )
    await user.type(screen.getByLabelText(/Commune/), 'Seynod')
    await user.click(next())
    await addPhoto(user, container)
    await user.click(next())
    await user.click(screen.getByRole('radio', { name: /^5.000/ }))
    await user.click(next())
    await user.click(screen.getByRole('radio', { name: 'Dans les 3 mois' }))
    await user.click(next())
    await user.type(screen.getByLabelText(/Prénom et nom/), 'Claire Martin')
    await user.type(screen.getByLabelText(/Téléphone \*/), '06 39 98 12 34')
    await user.type(screen.getByLabelText(/Adresse email/), 'claire.martin@mail.example')
    await user.click(screen.getByRole('radio', { name: 'Téléphone' }))
    await user.click(screen.getByRole('button', { name: 'Vérifier ma demande' }))
    expect(heading().textContent).toMatch(/^Tout est bon/)
    expect((await axe(container)).violations).toEqual([])
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Envoyer ma demande' }))

    await waitFor(() => {
      expect(replace).toHaveBeenCalledExactlyOnceWith('/devis/confirmation?ref=DEV-2026-0142')
    })
    expect(submitQuote).toHaveBeenCalledExactlyOnceWith(
      slug,
      {
        ...ANSWERS,
        workType: 'Dressings et placards',
        timeframeDependsOnOtherWork: false,
        consent: true,
        submissionId: expect.any(String) as string,
      },
      [expect.objectContaining({ name: 'mur.jpg' })],
    )
    expect(storedDraft()).toBeNull()
  }, 20_000)

  it('sends one request for a double click', async () => {
    let finish: (result: SubmitQuoteResult) => void = () => undefined
    vi.mocked(submitQuote).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const { container, user } = open('/devis?etape=7', ANSWERS)
    await user.click(screen.getByRole('checkbox'))
    const form = container.querySelector('form')
    if (form === null) throw new Error('No form')
    // Both events before React renders the button disabled, as two fast clicks would.
    act(() => {
      fireEvent.submit(form)
      fireEvent.submit(form)
    })

    expect(submitQuote).toHaveBeenCalledOnce()
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Envoi en cours' })
    expect(button.disabled).toBe(true)

    await act(async () => {
      finish({ ok: true, reference: 'DEV-2026-0142' })
      await Promise.resolve()
    })
    expect(submitQuote).toHaveBeenCalledOnce()
    expect(replace).toHaveBeenCalledOnce()
  })

  it('keeps the answers and the photos after a failure, for another try', async () => {
    vi.mocked(submitQuote).mockResolvedValueOnce({ ok: false, message: 'Réessayez plus tard.' })
    const { container, user } = open('/devis?etape=3', ANSWERS)
    await addPhoto(user, container)
    act(() => {
      history.pushState(null, '', '?etape=7')
    })
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Envoyer ma demande' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe('Réessayez plus tard.')
    expect(document.activeElement).toBe(alert)
    expect(storedDraft()).toContain('Claire Martin')
    expect(replace).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Envoyer ma demande' }))
    await waitFor(() => {
      expect(replace).toHaveBeenCalledOnce()
    })
    expect(vi.mocked(submitQuote).mock.calls.map(([, , photos]) => photos.length)).toEqual([1, 1])
    // The same id: the API records the request once, even if only its answer was lost.
    const [first, second] = vi.mocked(submitQuote).mock.calls.map(([, sent]) => sent.submissionId)
    expect(first).toBeTruthy()
    expect(second).toBe(first)
  })

  it('returns to the previous step with the Back button', async () => {
    const { user } = open('/devis', ANSWERS)
    await user.click(next())
    expect(heading().textContent).toBe('Parlez-nous de votre projet')

    act(() => {
      history.back()
    })
    await waitFor(() => {
      expect(heading().textContent).toMatch(/^Quel type de travaux/)
    })
    expect(document.activeElement).toBe(heading())
  })

  it.each(['0', '8', 'x', '1.5'])('opens step 1 for ?etape=%s', (etape) => {
    open(`/devis?etape=${etape}`, ANSWERS)

    expect(heading().textContent).toMatch(/^Quel type de travaux/)
  })

  it('does not open a step before the ones it follows are answered', () => {
    open('/devis?etape=7', { ...ANSWERS, budget: undefined })

    expect(heading().textContent).toMatch(/^Quel budget/)
    expect(location.search).toBe('?etape=4')
  })

  it('stays on the step being answered when the URL asked for a later one', async () => {
    const { user } = open('/devis?etape=6')
    await user.click(screen.getByRole('radio', { name: 'Dressings et placards' }))
    expect(heading().textContent).toMatch(/^Quel type de travaux/)

    await user.click(next())
    await user.type(screen.getByLabelText(/Décrivez votre projet/), String(ANSWERS.description))
    await user.type(screen.getByLabelText(/Commune/), 'Seynod')
    expect(heading().textContent).toBe('Parlez-nous de votre projet')
    expect(storedDraft()).toContain('"Seynod"')
  })

  it('stays on the contact step when a cleared field is typed again after Forward', async () => {
    const { user } = open('/devis?etape=6', ANSWERS)
    await user.click(screen.getByRole('button', { name: 'Vérifier ma demande' }))
    act(() => {
      history.back()
    })
    const name = await screen.findByLabelText(/Prénom et nom/)
    await user.clear(name)
    act(() => {
      history.forward()
    })
    await waitFor(() => {
      expect(location.search).toBe('?etape=6')
    })

    await user.type(screen.getByLabelText(/Prénom et nom/), 'Claire Martin')
    expect(heading().textContent).toMatch(/^Comment vous joindre/)
    expect(storedDraft()).toContain('"Claire Martin"')
  })

  it('asks for the work again when its service was hidden before a reload', async () => {
    const { user } = open('/devis?etape=7', { ...ANSWERS, serviceId: 'svc-masque' })
    expect(location.search).toBe('?etape=1')

    await user.click(screen.getByRole('radio', { name: 'Cuisines' }))
    expect(heading().textContent).toMatch(/^Quel type de travaux/)
    await user.click(next())
    expect(heading().textContent).toBe('Parlez-nous de votre projet')
  })

  it('returns to step 1 with the reason when the service is refused, photos kept', async () => {
    const message = 'Choisissez un type de travaux proposé par cette entreprise.'
    vi.mocked(submitQuote).mockResolvedValueOnce({ ok: false, message, path: ['serviceId'] })
    const { container, rerender, user } = open('/devis?etape=3', ANSWERS)
    let refreshedAt = ''
    let refreshed: () => void = () => undefined
    refresh.mockImplementation(() => {
      refreshedAt = location.search
      // Next.js keeps the transition around `refresh` pending until the data is there.
      startTransition(() => new Promise<void>((resolve) => (refreshed = resolve)))
    })
    await addPhoto(user, container)
    act(() => {
      history.pushState(null, '', '?etape=7')
    })
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Envoyer ma demande' }))

    expect(await screen.findByText(message)).toBeDefined()
    expect(heading().textContent).toMatch(/^Quel type de travaux/)
    expect(location.search).toBe('?etape=1')
    expect(refresh).toHaveBeenCalledOnce()
    // Not before: Next.js reloads the page when the URL changes during a refresh.
    expect(refreshedAt).toBe('?etape=1')
    expect(next().hasAttribute('disabled')).toBe(true)
    const services = siteViewFixture.services.filter(({ id }) => id !== ANSWERS.serviceId)
    await act(async () => {
      rerender(<QuoteForm site={{ ...siteViewFixture, services }} />)
      refreshed()
      await Promise.resolve()
    })
    expect(next().hasAttribute('disabled')).toBe(false)
    expect(screen.queryByRole('radio', { name: 'Dressings et placards' })).toBeNull()
    const first = screen.getByRole('radio', { name: 'Cuisines' })
    expect(document.activeElement).toBe(first)
    expect(descriptionOf(first)).toContain(message)

    await user.click(first)
    expect(screen.queryByText(message)).toBeNull()
    act(() => {
      history.pushState(null, '', '?etape=7')
    })
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Envoyer ma demande' }))
    await waitFor(() => {
      expect(replace).toHaveBeenCalledOnce()
    })
    const [, request, photos] = vi.mocked(submitQuote).mock.lastCall ?? []
    expect(request?.serviceId).toBe('svc-cuisines')
    expect(photos).toHaveLength(1)
  })

  it('forgets the failure once the visitor leaves the last step', async () => {
    vi.mocked(submitQuote).mockResolvedValueOnce({ ok: false, message: 'Réessayez plus tard.' })
    const { user } = open('/devis?etape=7', ANSWERS)
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Envoyer ma demande' }))
    await screen.findByRole('alert')

    await user.click(screen.getByRole('button', { name: 'Retour' }))
    await user.click(screen.getByRole('button', { name: 'Vérifier ma demande' }))
    expect(heading().textContent).toMatch(/^Tout est bon/)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('sends nothing without the consent', async () => {
    const { user } = open('/devis?etape=7', ANSWERS)
    await user.click(screen.getByRole('button', { name: 'Envoyer ma demande' }))

    expect(submitQuote).not.toHaveBeenCalled()
  })

  it('preselects the service of the link, over an earlier draft', async () => {
    const { user } = open('/devis?prestation=svc-escaliers', ANSWERS)
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Escaliers' }).checked).toBe(true)

    await user.click(next())
    expect(storedDraft()).toContain('svc-escaliers')
    // The entry left behind no longer holds the link: a reload there keeps a later choice.
    act(() => {
      history.back()
    })
    await waitFor(() => {
      expect(location.search).toBe('?etape=1')
    })
  })

  it('lets the visitor change the preselected service', async () => {
    const { user } = open('/devis?prestation=svc-escaliers')
    await user.click(screen.getByRole('radio', { name: 'Cuisines' }))

    expect(location.search).toBe('?etape=1')
    expect(storedDraft()).toContain('svc-cuisines')
  })

  it('ignores a service the site does not have', () => {
    open('/devis?prestation=svc-inconnu')

    for (const radio of screen.getAllByRole<HTMLInputElement>('radio')) {
      expect(radio.checked).toBe(false)
    }
  })

  describe('after a reload that lost the photos', () => {
    const lost = { ...ANSWERS, photoCount: 2 }

    it('asks for them again', async () => {
      const { container, user } = open('/devis?etape=7', lost)
      expect(screen.getByRole('status').textContent).toMatch(/Ajoutez-les de nouveau/)
      expect(container.querySelector('dl')?.textContent).toContain('À ajouter de nouveau')

      await user.click(screen.getByRole('button', { name: 'Ajouter mes photos' }))
      expect(heading().textContent).toMatch(/^Avez-vous des photos/)
      await addPhoto(user, container)
      expect(screen.queryByText(/Ajoutez-les de nouveau/)).toBeNull()
    })

    it('stops asking once the visitor goes on without them', async () => {
      const { user } = open('/devis?etape=7', lost)
      await user.click(screen.getByRole('button', { name: 'Continuer sans photos' }))

      expect(screen.queryByText(/Ajoutez-les de nouveau/)).toBeNull()
      expect(document.activeElement).toBe(heading())
      expect(storedDraft()).toContain('"photoCount":0')
    })
  })
})
