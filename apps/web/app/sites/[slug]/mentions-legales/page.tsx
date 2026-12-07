import { NBSP } from '@etabli/shared/labels'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { LegalSections } from '../../../../components/site/legal-sections'
import { PageHeading } from '../../../../components/site/page-heading'
import { getSite } from '../../../../lib/site'

export const metadata: Metadata = { title: 'Mentions légales' }

export default async function LegalNoticePage({
  params,
}: PageProps<'/sites/[slug]/mentions-legales'>) {
  const site = await getSite((await params).slug)
  if (site === null) notFound()
  const { name } = site.organization
  const { address, phone, email } = site.settings

  return (
    <>
      <PageHeading
        current="Mentions légales"
        title="Mentions légales."
        lead="Mises à jour le 7 décembre 2026."
      />
      <LegalSections
        sections={[
          {
            id: 'editeur',
            title: 'Éditeur du site',
            body: (
              <p>
                {name}, entreprise fictive créée pour la démonstration d'Établi. Siège{NBSP}:{' '}
                {address}. Téléphone{NBSP}: {phone}. E-mail{NBSP}: {email}. SIRET{NBSP}: sans objet,
                l'entreprise n'existe pas.
              </p>
            ),
          },
          {
            id: 'directeur',
            title: 'Directeur de la publication',
            body: <p>Le gérant de {name}, personnage fictif.</p>,
          },
          {
            id: 'hebergement',
            title: 'Hébergement',
            body: (
              <p>
                Site généré et hébergé par Établi, sur un serveur situé dans l'Union européenne.
                Établi est un projet de démonstration de DevGoblin.
              </p>
            ),
          },
          {
            id: 'propriete',
            title: 'Propriété intellectuelle',
            body: (
              <p>
                Les textes et visuels de ce site sont fournis à titre d'exemple. Les photos
                d'exemple proviennent d'Unsplash et sont utilisées selon sa licence. Toute
                reproduction à des fins commerciales est interdite sans accord préalable.
              </p>
            ),
          },
          {
            id: 'donnees',
            title: 'Données personnelles',
            body: (
              <p>
                Le traitement des informations envoyées avec le formulaire de devis est décrit dans
                la{' '}
                <Link
                  href="/confidentialite"
                  className="text-text underline underline-offset-4 hover:no-underline"
                >
                  politique de confidentialité
                </Link>
                .
              </p>
            ),
          },
        ]}
      />
    </>
  )
}
