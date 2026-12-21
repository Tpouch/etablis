'use client'

import { emailSchema } from '@etabli/shared/fields'
import { ArrowUpRight } from 'lucide-react'
import { type SyntheticEvent, useRef, useState } from 'react'

import { authClient } from '../../lib/auth-client'
import { openPage } from '../../lib/open-page'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { TextField } from '../ui/text-field'

type Errors = { email?: string; password?: string; form?: string }

function refusalMessage(status: number): string {
  if (status === 401) return 'Email ou mot de passe incorrect.'
  if (status === 429) return 'Trop de tentatives. Patientez une minute avant de réessayer.'
  return 'Connexion impossible pour le moment. Réessayez dans un instant.'
}

/** Text of a field; a file, which these fields never hold, reads as empty. */
function text(form: FormData, name: string): string {
  const value = form.get(name)
  return typeof value === 'string' ? value : ''
}

/** Signing in does not pick a business: open the first one, so that the dashboard shows at once. */
async function activateFirstOrganization(): Promise<void> {
  try {
    const { data: organizations } = await authClient.organization.list()
    const first = organizations?.[0]
    if (first) await authClient.organization.setActive({ organizationId: first.id })
  } catch {
    // The user is signed in all the same: the workspace asks which business to open.
  }
}

/** Email and password (Figma 24:178). The errors show under their field, or above the button. */
export function LoginForm() {
  const [errors, setErrors] = useState<Errors>({})
  const [pending, setPending] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  function refuse(next: Errors, focus: 'email' | 'password') {
    setErrors(next)
    formRef.current?.querySelector<HTMLInputElement>(`[name="${focus}"]`)?.focus()
  }

  async function signIn(form: FormData) {
    const email = emailSchema.safeParse(text(form, 'email'))
    const password = text(form, 'password')
    const next: Errors = {
      email: email.error?.issues[0]?.message,
      password: password === '' ? 'Saisissez votre mot de passe.' : undefined,
    }
    if (!email.success || password === '') {
      refuse(next, email.success ? 'password' : 'email')
      return
    }

    setErrors({})
    setPending(true)
    // The client rejects when the network fails: status 0, for "no answer".
    const { error } = await authClient.signIn
      .email({ email: email.data, password, rememberMe: form.has('remember') })
      .catch(() => ({ error: { status: 0 } }))
    if (error !== null) {
      setPending(false)
      refuse({ form: refusalMessage(error.status) }, 'password')
      return
    }
    await activateFirstOrganization()
    openPage('/app')
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    void signIn(new FormData(event.currentTarget))
  }

  return (
    // `post`: should the form be sent before React takes over, the password stays out of the URL.
    <form ref={formRef} method="post" noValidate onSubmit={submit} className="flex flex-col gap-6">
      <TextField
        label="Adresse email"
        name="email"
        type="email"
        autoComplete="username"
        required
        error={errors.email}
      />
      <TextField
        label="Mot de passe"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={errors.password}
      />
      <Checkbox label="Rester connecté" name="remember" defaultChecked />
      {errors.form !== undefined && (
        <p role="alert" className="text-body-s text-error">
          {errors.form}
        </p>
      )}
      <Button type="submit" icon={ArrowUpRight} disabled={pending} className="w-full">
        Se connecter
      </Button>
    </form>
  )
}
