import { demoMailSchema, demoMailSummarySchema } from '@etabli/shared/demo'
import { NBSP } from '@etabli/shared/labels'
import { ShieldCheck } from 'lucide-react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { z } from 'zod'

import { MailList } from '../../../../components/workspace/mail-list'
import { MailViewer } from '../../../../components/workspace/mail-viewer'
import { PageHeader } from '../../../../components/workspace/page-header'
import { isDemo } from '../../../../components/workspace/sidebar'
import { getWorkspaceSession, workspaceGet } from '../../../../lib/session'

export const metadata: Metadata = { title: 'Boîte mail de démo | Établi' }

/** The mails sent by the visitor's demo instance, which reach no real mailbox (Figma 28:1570). */
export default async function DemoMailboxPage({ searchParams }: PageProps<'/app/boite-mail'>) {
  const active = (await getWorkspaceSession())?.activeOrganization
  if (active == null || !isDemo(active)) notFound()
  const mails = await workspaceGet('/api/demo/mails', z.array(demoMailSummarySchema))
  if (mails === null) notFound()

  // Only a mail of the list is asked for: the API refuses a malformed id.
  const { mail: requested } = await searchParams
  const selectedId = (mails.find(({ id }) => id === requested) ?? mails[0])?.id
  const mail =
    selectedId === undefined
      ? null
      : await workspaceGet(`/api/demo/mails/${encodeURIComponent(selectedId)}`, demoMailSchema)

  return (
    <>
      <PageHeader title="Boîte mail de démo" lead="Les emails envoyés par votre démo." />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex gap-3 bg-inverse p-4 text-text-inverse">
            <ShieldCheck
              size={18}
              strokeWidth={1.8}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <div className="flex flex-col gap-1">
              <h2 className="text-label-m">Données personnelles masquées</h2>
              <p className="text-body-s text-text-inverse-muted">
                {`Rien ne part vers une vraie boîte${NBSP}: ces emails sont interceptés. Noms, adresses et numéros saisis sont masqués, et tout est effacé avec votre démo.`}
              </p>
            </div>
          </div>
          {selectedId === undefined ? (
            <p className="border border-border-subtle bg-elevated p-5 text-body-m text-text-secondary">
              Aucun email pour le moment. Envoyez une demande de devis depuis votre site, puis
              rechargez cette page.
            </p>
          ) : (
            <MailList mails={mails} selectedId={selectedId} />
          )}
        </div>
        {mail !== null && <MailViewer key={mail.id} mail={mail} />}
      </div>
    </>
  )
}
