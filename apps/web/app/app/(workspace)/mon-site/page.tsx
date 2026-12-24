import { siteEditSchema } from '@etabli/shared/site'
import { ArrowUpRight } from 'lucide-react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { Button } from '../../../../components/ui/button'
import { NewTabLink } from '../../../../components/ui/new-tab-link'
import { LogoField } from '../../../../components/workspace/logo-field'
import { PageHeader } from '../../../../components/workspace/page-header'
import { SiteEditor } from '../../../../components/workspace/site-editor'
import {
  CHOOSE_ORGANIZATION_PATH,
  getWorkspaceSession,
  workspaceGet,
} from '../../../../lib/session'
import { showcaseUrl } from '../../../../lib/showcase-url'
import { removeLogo, saveSite } from './actions'

export const metadata: Metadata = { title: 'Mon site | Établi' }

/** The settings and services of the showcase site (Figma 26:1071). */
export default async function SitePage() {
  const [session, site] = await Promise.all([
    getWorkspaceSession(),
    workspaceGet('/api/app/site', siteEditSchema),
  ])
  const active = session?.activeOrganization
  if (active == null) redirect(CHOOSE_ORGANIZATION_PATH)
  if (site === null) throw new Error('The active business has no site')

  return (
    <>
      <PageHeader
        title="Mon site"
        lead="Ce que vos clients voient sur votre site vitrine."
        actions={
          <Button asChild variant="secondary" icon={ArrowUpRight} className="w-fit">
            <NewTabLink href={showcaseUrl(active.slug)}>Voir le site</NewTabLink>
          </Button>
        }
      />
      <SiteEditor
        site={site}
        save={saveSite.bind(null, active.id)}
        logoField={
          <LogoField
            organizationId={active.id}
            organizationName={active.name}
            logoUrl={site.settings.logoUrl}
            onRemove={removeLogo.bind(null, active.id)}
          />
        }
      />
    </>
  )
}
