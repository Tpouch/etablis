'use client'

import { type DemoSession, demoSessionSchema } from '@etabli/shared/demo'
import { NBSP } from '@etabli/shared/labels'
import { ArrowUpRight, Mail, Power } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { z } from 'zod'

import { ApiError, apiGet, apiSend } from '../../lib/api'
import { formatTimeLeft } from '../../lib/format-date'
import { openPage } from '../../lib/open-page'
import { NewTabLink } from '../ui/new-tab-link'
import { DEMO_MAILBOX } from './nav'

const ENDED_PATH = '/demo/terminee'
const BUTTON =
  'my-0.5 flex h-11 items-center gap-2 border border-text-inverse-muted px-3 text-label-s whitespace-nowrap hover:bg-inverse-soft focus-visible:outline-text-inverse disabled:opacity-50'
const LINK =
  'hidden h-11 items-center gap-1.5 px-2 text-label-s hover:underline underline-offset-4 focus-visible:outline-text-inverse lg:flex'

/** `null` for a visitor without a running demo: signed out with it, or signed in elsewhere. */
async function loadSession(): Promise<DemoSession | null> {
  try {
    return await apiGet('/api/demo/session', demoSessionSchema, { cache: 'no-store' })
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

/**
 * The bar above the workspace of a demo (Figma 7:121). Asking for the session on each page also
 * tells the API that the visitor is still there; leaving the page tells it the opposite, and the
 * demo is deleted unless they come back.
 */
export function DemoBar() {
  const pathname = usePathname()
  // `undefined` until the first answer: the bar already takes its place, so nothing moves.
  const [session, setSession] = useState<DemoSession | null>()
  const [now, setNow] = useState<number>()
  const [asking, setAsking] = useState(false)
  const [ending, setEnding] = useState(false)
  const [failed, setFailed] = useState(false)
  const endRef = useRef<HTMLButtonElement>(null)
  const questionId = useId()

  useEffect(() => {
    let stale = false
    function refresh() {
      loadSession().then(
        (answer) => {
          if (stale) return
          setNow(Date.now())
          setSession(answer)
        },
        // The API is down for now: the bar keeps what it shows.
        () => undefined,
      )
    }
    function comeBack(event: PageTransitionEvent) {
      // Restored by the Back button, as it was left: only the API must learn of the return.
      if (event.persisted) refresh()
    }
    function show() {
      // Another tab of the demo may have just closed, which told the API that the visitor left.
      if (document.visibilityState === 'visible') refresh()
    }
    refresh()
    window.addEventListener('pageshow', comeBack)
    document.addEventListener('visibilitychange', show)
    return () => {
      stale = true
      window.removeEventListener('pageshow', comeBack)
      document.removeEventListener('visibilitychange', show)
    }
  }, [pathname])

  useEffect(() => {
    function leave() {
      navigator.sendBeacon('/api/demo/leave')
    }
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
    }
  }, [])

  async function end() {
    setEnding(true)
    setFailed(false)
    try {
      await apiSend('POST', '/api/demo/end', undefined, z.undefined())
      openPage(ENDED_PATH)
    } catch (error) {
      // Signed out: the demo has already ended, in another tab or on its own.
      if (error instanceof ApiError && error.status === 401) {
        openPage(ENDED_PATH)
        return
      }
      setEnding(false)
      setFailed(true)
    }
  }

  function keep() {
    setAsking(false)
    setFailed(false)
    // The button in use goes with the question.
    endRef.current?.focus()
  }

  if (session === null) return null
  return (
    <section
      aria-label="Votre démo"
      className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 bg-inverse px-4 text-text-inverse lg:px-6"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 text-[0.8125rem] leading-5">
        <p className="text-label-s">Démo privée</p>
        {session !== undefined && now !== undefined && (
          <>
            <p className="text-text-inverse-muted">
              Supprimée dans {formatTimeLeft(session.expiresAt, new Date(now))}
            </p>
            <p className="hidden text-text-inverse-muted xl:block">{session.credentials.email}</p>
          </>
        )}
      </div>
      <div className="flex items-center gap-2">
        {/* On a narrow screen, the menu of the active business holds these links. In a new tab,
            the workspace stays open: closing it would start the countdown to the deletion. */}
        {session?.organizations.map(({ id, shortName, showcaseUrl }) => (
          <NewTabLink key={id} href={showcaseUrl} className={LINK}>
            Vitrine {shortName}
            <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" />
          </NewTabLink>
        ))}
        <Link href={DEMO_MAILBOX.href} className={LINK}>
          <Mail size={16} strokeWidth={1.8} aria-hidden="true" />
          Boîte mail
        </Link>
        <button
          ref={endRef}
          type="button"
          aria-expanded={asking}
          disabled={ending}
          onClick={() => {
            if (asking) keep()
            else setAsking(true)
          }}
          className={BUTTON}
        >
          <Power size={16} strokeWidth={1.8} aria-hidden="true" className="max-sm:hidden" />
          <span>
            Terminer <span className="max-sm:sr-only">la démo</span>
          </span>
        </button>
      </div>
      {asking && (
        <fieldset
          disabled={ending}
          aria-labelledby={questionId}
          className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-1 pb-2 transition-[opacity,translate] duration-200 ease-out starting:-translate-y-1 starting:opacity-0"
        >
          <p id={questionId} className="text-body-s">
            {`Terminer la démo${NBSP}? Vos deux sites et tout ce que vous y avez fait seront effacés.`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {/* The safe answer takes the focus, and the question is read out with it. */}
            <button type="button" autoFocus onClick={keep} className={BUTTON}>
              Continuer la démo
            </button>
            <button type="button" onClick={() => void end()} className={BUTTON}>
              {ending ? 'Suppression…' : 'Tout effacer'}
            </button>
          </div>
          {failed && (
            <p role="alert" className="w-full text-body-s">
              La démo n&apos;a pas pu être terminée. Réessayez dans un instant.
            </p>
          )}
        </fieldset>
      )}
    </section>
  )
}
