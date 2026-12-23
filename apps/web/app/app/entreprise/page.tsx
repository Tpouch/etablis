import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { Logo } from '../../../components/ui/logo'
import { OrgOptions } from '../../../components/workspace/org-options'
import { isDemo } from '../../../components/workspace/sidebar'
import { SignOutButton } from '../../../components/workspace/sign-out-button'
import { getWorkspaceSession, LOGIN_PATH } from '../../../lib/session'

export const metadata: Metadata = { title: 'Choisir une entreprise | Établi' }

/**
 * Where a session without an active business ends up. Outside the guarded pages, and it never
 * sends back to them by itself: only choosing a business does.
 */
export default async function ChooseOrganizationPage() {
  const session = await getWorkspaceSession()
  if (session === null) redirect(LOGIN_PATH)
  const { organizations, activeOrganization } = session

  return (
    <main className="flex min-h-dvh flex-col gap-10 px-6 py-10 lg:px-30 lg:py-18">
      <Logo />
      <div className="flex max-w-110 flex-col gap-6">
        <h1 className="text-display-m">Quelle entreprise ouvrir ?</h1>
        {organizations.length === 0 ? (
          <p className="text-body-m text-text-secondary">
            Votre compte n&apos;est rattaché à aucune entreprise.
          </p>
        ) : (
          <div className="border border-border-subtle bg-elevated">
            <OrgOptions organizations={organizations} activeId={activeOrganization?.id} />
          </div>
        )}
        {/* The visitor of a demo could not sign back in. */}
        {!organizations.some(isDemo) && <SignOutButton />}
      </div>
    </main>
  )
}
