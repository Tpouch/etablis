import {
  DASHBOARD_RANGES,
  type DashboardRange,
  dashboardQuerySchema,
  dashboardSchema,
} from '@etabli/shared/dashboard'
import { NBSP } from '@etabli/shared/labels'
import { ArrowRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Button } from '../../../components/ui/button'
import { INBOX_PATH } from '../../../components/workspace/nav'
import { PageHeader } from '../../../components/workspace/page-header'
import { Pipeline } from '../../../components/workspace/pipeline'
import { RequestItems } from '../../../components/workspace/request-items'
import { StatTile } from '../../../components/workspace/stat-tile'
import { Card } from '../../../components/workspace/card'
import { formatLongDay } from '../../../lib/format-date'
import { getInbox } from '../../../lib/inbox'
import { getWorkspaceSession, workspaceGet } from '../../../lib/session'

export const metadata: Metadata = { title: 'Tableau de bord | Établi' }

const RANGE_LABELS: Record<DashboardRange, string> = { '30d': '30 jours', '90d': '90 jours' }

/** The figures over a period, then the newest requests (Figma 24:344). */
export default async function DashboardPage({ searchParams }: PageProps<'/app'>) {
  const query = dashboardQuerySchema.safeParse(await searchParams)
  const range = query.data?.range ?? '30d'
  const [session, dashboard, inbox] = await Promise.all([
    getWorkspaceSession(),
    workspaceGet(`/api/app/dashboard?range=${range}`, dashboardSchema),
    getInbox(),
  ])
  if (dashboard === null) throw new Error('The API has no dashboard route')
  if (inbox === null) throw new Error('The API has no inbox route')

  const { countsByStatus, conversionRate, recent } = dashboard
  const received = Object.values(countsByStatus).reduce((sum, count) => sum + count, 0)
  const firstName = session?.user.name.split(' ')[0] ?? ''
  const period = `Sur ${RANGE_LABELS[range]}`

  return (
    <>
      <PageHeader
        title={`Bonjour ${firstName}`.trim()}
        lead={formatLongDay()}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <nav aria-label="Période" className="flex border border-border-subtle bg-elevated">
              {DASHBOARD_RANGES.map((option) => (
                <Link
                  key={option}
                  href={`/app?range=${option}`}
                  aria-current={option === range ? 'true' : undefined}
                  className={`flex h-11 items-center px-4 text-label-s transition-colors ${
                    option === range
                      ? 'bg-inverse text-text-inverse'
                      : 'text-text-secondary hover:text-text'
                  }`}
                >
                  {RANGE_LABELS[option]}
                </Link>
              ))}
            </nav>
            {/* On a phone, the tab bar is enough. */}
            <div className="hidden lg:block">
              <Button asChild icon={ArrowRight}>
                <Link href={INBOX_PATH}>Voir les demandes</Link>
              </Button>
            </div>
          </div>
        }
      />

      <dl className="grid grid-cols-2 gap-x-3 gap-y-6 lg:grid-cols-4 lg:gap-x-4">
        <StatTile label="Demandes reçues" value={String(received)} detail={period} />
        {/* Whatever the period: an old request still waits for an answer. */}
        <StatTile
          label="À traiter"
          value={String(inbox.countsByStatus.new)}
          detail="Encore nouvelles"
        />
        <StatTile label="Demandes gagnées" value={String(countsByStatus.won)} detail={period} />
        <StatTile
          label="Taux de conversion"
          value={
            conversionRate === null
              ? 'Aucun'
              : `${String(Math.round(conversionRate * 100))}${NBSP}%`
          }
          detail="Gagnées sur gagnées et perdues"
        />
      </dl>

      <Card title="Suivi des demandes" note={period}>
        <Pipeline counts={countsByStatus} />
      </Card>

      <section aria-labelledby="recentes" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="recentes" className="text-heading-m">
            Dernières demandes
          </h2>
          <Link
            href={INBOX_PATH}
            className="text-label-s text-brand-strong underline-offset-4 hover:underline"
          >
            Tout voir
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="border border-border-subtle bg-elevated p-5 text-body-m text-text-secondary">
            Aucune demande pour le moment. Elles arriveront ici depuis votre site.
          </p>
        ) : (
          <RequestItems requests={recent} />
        )}
      </section>
    </>
  )
}
