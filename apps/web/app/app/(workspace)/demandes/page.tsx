import {
  type RequestListQuery,
  requestListQuerySchema,
  requestListSchema,
  REQUESTS_PAGE_SIZE,
} from '@etabli/shared/requests'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { inboxPath, inboxQuery } from '../../../../components/workspace/inbox-path'
import { PageHeader } from '../../../../components/workspace/page-header'
import { Pagination } from '../../../../components/workspace/pagination'
import { RequestItems } from '../../../../components/workspace/request-items'
import { RequestSearch } from '../../../../components/workspace/request-search'
import { StatusTabs } from '../../../../components/workspace/status-tabs'
import { workspaceGet } from '../../../../lib/session'

export const metadata: Metadata = { title: 'Demandes de devis | Établi' }

/** Why the list is empty, and the way back to a page that is not. */
function EmptyInbox({ q, status }: Readonly<Pick<RequestListQuery, 'q' | 'status'>>) {
  if (!q && !status) {
    return <p>Aucune demande pour le moment. Elles arriveront ici depuis votre site.</p>
  }
  return (
    <p>
      {q ? `Aucune demande ne correspond à « ${q} ».` : 'Aucune demande à afficher ici.'}{' '}
      <Link href={inboxPath({})} className="text-brand-strong underline underline-offset-4">
        Voir toutes les demandes
      </Link>
    </p>
  )
}

/** The requests of the business: by status, searched, page by page (Figma 25:558). */
export default async function InboxPage({ searchParams }: PageProps<'/app/demandes'>) {
  // A hand-made query the API would refuse shows the whole inbox instead.
  const query = requestListQuerySchema.safeParse(await searchParams).data ?? { page: 1 }
  const { status, q, page } = query
  const inbox = await workspaceGet(`/api/app/requests${inboxQuery(query)}`, requestListSchema)
  if (inbox === null) throw new Error('The API has no inbox route')
  const { items, total, countsByStatus } = inbox
  // Past the last page, such as after the requests of that page changed status.
  const lastPage = Math.max(1, Math.ceil(total / REQUESTS_PAGE_SIZE))
  if (page > lastPage) redirect(inboxPath({ status, q, page: lastPage }))

  return (
    <>
      <PageHeader
        title="Demandes de devis"
        lead={`${String(total)} demande${total > 1 ? 's' : ''}, les plus récentes d'abord`}
        actions={<RequestSearch q={q} status={status} />}
      />
      <StatusTabs current={status} q={q} counts={countsByStatus} />
      {items.length === 0 ? (
        <div className="border border-border-subtle bg-elevated p-5 text-body-m text-text-secondary">
          <EmptyInbox q={q} status={status} />
        </div>
      ) : (
        <>
          <RequestItems requests={items} />
          <Pagination
            page={page}
            pageSize={REQUESTS_PAGE_SIZE}
            total={total}
            hrefOf={(target) => inboxPath({ status, q, page: target })}
          />
        </>
      )}
    </>
  )
}
