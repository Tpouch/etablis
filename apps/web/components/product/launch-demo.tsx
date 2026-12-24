'use client'

import {
  type DemoInstanceCreated,
  demoInstanceCreatedSchema,
  demoSessionSchema,
} from '@etabli/shared/demo'
import { apiErrorSchema } from '@etabli/shared/errors'
import { ArrowUpRight } from 'lucide-react'
import { type ReactNode, useEffect, useId, useState } from 'react'

import { ApiError, apiGet, apiSend } from '../../lib/api'
import { Button } from '../ui/button'

const TOO_MANY_STARTS = 'Trop de démos lancées depuis votre connexion. Réessayez dans une heure.'
const OFFLINE = "La démo n'a pas pu démarrer. Vérifiez votre connexion, puis réessayez."
const FAILURE =
  "La démo n'a pas pu démarrer : le problème vient de notre côté. Réessayez plus tard."

function messageFor(error: unknown): string {
  // `fetch` rejects with a TypeError when no answer came back.
  if (error instanceof TypeError) return OFFLINE
  if (!(error instanceof ApiError)) return FAILURE
  // The rate limiter's own message is in English.
  if (error.status === 429) return TOO_MANY_STARTS
  const body = apiErrorSchema.safeParse(error.body).data
  return (body?.error === 'demo_capacity' ? body.message : undefined) ?? FAILURE
}

async function isDemoRunning(): Promise<boolean> {
  try {
    return (await apiGet('/api/demo/session', demoSessionSchema, { cache: 'no-store' })) !== null
  } catch (error) {
    // Signed out. Any other failure leaves the question open, so nothing may be started.
    if (error instanceof ApiError && error.status === 401) return false
    throw error
  }
}

/** The new demo, or `'running'` when there is one already, which a start would delete. */
type Launch = DemoInstanceCreated | 'running'

async function launchDemo(restart: boolean): Promise<Launch> {
  if (!restart && (await isDemoRunning())) return 'running'
  const demo = await apiSend('POST', '/api/demo/instances', undefined, demoInstanceCreatedSchema)
  if (demo === null) throw new Error('The API has no demo route')
  return demo
}

// Shared by every button, and kept when one leaves the page: a second start would delete the
// demo of the first, and each one counts against the hourly limit.
let pendingLaunch: Promise<Launch> | null = null

function joinOrLaunch(restart: boolean): Promise<Launch> {
  pendingLaunch ??= launchDemo(restart).finally(() => {
    pendingLaunch = null
  })
  return pendingLaunch
}

type State =
  | { step: 'idle'; error?: string }
  | { step: 'pending' }
  | { step: 'running' }
  // The only copy of the password: never stored, logged or put in a URL.
  | { step: 'created'; demo: DemoInstanceCreated }

/**
 * Starts the visitor's own demo instance, signed in by the API, then shows its credentials and
 * the way into its workspace. A demo already running is only replaced when the visitor asks to.
 *
 * Plain links to the workspace, not `next/link`: a CSP belongs to the document it came with, so
 * only a full page load swaps the policy of this page for the stricter one of the workspace.
 */
export function LaunchDemo({ className }: Readonly<{ className?: string }>) {
  const [state, setState] = useState<State>({ step: 'idle' })

  useEffect(() => {
    // A page restored by the Back button comes back as it was left, possibly mid-launch.
    function reset(event: PageTransitionEvent) {
      if (event.persisted) setState({ step: 'idle' })
    }
    window.addEventListener('pageshow', reset)
    return () => {
      window.removeEventListener('pageshow', reset)
    }
  }, [])

  async function launch(restart: boolean) {
    setState({ step: 'pending' })
    try {
      const result = await joinOrLaunch(restart)
      setState(result === 'running' ? { step: 'running' } : { step: 'created', demo: result })
    } catch (cause) {
      setState({ step: 'idle', error: messageFor(cause) })
    }
  }

  if (state.step === 'created') {
    const { credentials, redirectTo } = state.demo
    return (
      <Panel title="Votre démo est prête" className={className}>
        <dl className="flex flex-col gap-2 text-body-s">
          <div>
            <dt className="text-text-secondary">Email</dt>
            <dd className="font-mono wrap-anywhere select-all">{credentials.email}</dd>
          </div>
          <div>
            <dt className="text-text-secondary">Mot de passe</dt>
            <dd className="font-mono wrap-anywhere select-all">{credentials.password}</dd>
          </div>
        </dl>
        <p className="text-body-s text-text-secondary">
          Ces identifiants ne sont affichés qu'une fois et fonctionnent jusqu'à la suppression de la
          démo.
        </p>
        <Button asChild icon={ArrowUpRight}>
          <a href={redirectTo}>Ouvrir l'espace pro</a>
        </Button>
      </Panel>
    )
  }

  if (state.step === 'running') {
    return (
      <Panel title="Une démo est déjà en cours" className={className}>
        <Button asChild icon={ArrowUpRight}>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- see above */}
          <a href="/app">Reprendre ma démo</a>
        </Button>
        <Button variant="secondary" onClick={() => void launch(true)}>
          Repartir de zéro
        </Button>
        <p className="text-body-s text-text-secondary">
          Repartir de zéro efface la démo en cours et tout ce que vous y avez fait.
        </p>
      </Panel>
    )
  }

  const pending = state.step === 'pending'
  return (
    <div className={`flex flex-col gap-3 ${className ?? ''}`}>
      <Button icon={ArrowUpRight} disabled={pending} onClick={() => void launch(false)}>
        {pending ? 'Préparation de votre démo…' : 'Lancer la démo'}
      </Button>
      {state.step === 'idle' && state.error !== undefined && (
        <p role="alert" className="max-w-90 text-body-s text-error">
          {state.error}
        </p>
      )}
    </div>
  )
}

function focusOnMount(panel: HTMLElement | null): void {
  panel?.focus()
}

/** Takes the place of the button, and its focus, which would be lost with it. */
function Panel({
  title,
  className,
  children,
}: Readonly<{ title: string; className?: string; children: ReactNode }>) {
  const titleId = useId()
  return (
    <section
      ref={focusOnMount}
      aria-labelledby={titleId}
      tabIndex={-1}
      className={`flex w-full origin-top flex-col gap-4 border border-border-strong bg-elevated p-5 text-left transition-[opacity,scale] duration-200 ease-out lg:min-w-90 starting:scale-[0.97] starting:opacity-0 ${className ?? ''}`}
    >
      <p id={titleId} className="text-heading-s">
        {title}
      </p>
      {children}
    </section>
  )
}
