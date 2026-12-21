'use client'

import { LogOut } from 'lucide-react'
import { useState } from 'react'

import { authClient } from '../../lib/auth-client'
import { openPage } from '../../lib/open-page'

/** Signs the user out. Not shown in a demo, where the visitor could not sign back in. */
export function SignOutButton() {
  const [state, setState] = useState<'idle' | 'pending' | 'failed'>('idle')

  async function signOut() {
    setState('pending')
    try {
      const { error } = await authClient.signOut()
      if (error === null) {
        openPage('/app/connexion')
        return
      }
    } catch {
      // The network failed: same message as a refusal.
    }
    setState('failed')
  }

  return (
    <>
      <button
        type="button"
        disabled={state === 'pending'}
        onClick={() => {
          void signOut()
        }}
        className="flex h-11 w-full items-center gap-3 px-3 text-label-m text-text-secondary transition-colors hover:text-text disabled:opacity-50"
      >
        <LogOut size={20} strokeWidth={1.8} aria-hidden="true" />
        Se déconnecter
      </button>
      {state === 'failed' && (
        <p role="alert" className="px-3 pb-2 text-body-s text-error">
          La déconnexion a échoué. Réessayez dans un instant.
        </p>
      )}
    </>
  )
}
