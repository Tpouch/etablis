import { NBSP } from '@etabli/shared/labels'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { LegalSections } from '../../../../components/site/legal-sections'
import { PageHeading } from '../../../../components/site/page-heading'
import { getSite } from '../../../../lib/site'

export const metadata: Metadata = { title: 'Politique de confidentialité' }

export default async function PrivacyPage({ params }: PageProps<'/sites/[slug]/confidentialite'>) {
  const site = await getSite((await params).slug)
  if (site === null) notFound()
  const { name } = site.organization

  return (
    <>
      <PageHeading
        current="Politique de confidentialité"
        title="Politique de confidentialité."
        lead="Mise à jour le 21 décembre 2026."
      />
      <LegalSections
        sections={[
          {
            id: 'donnees-collectees',
            title: 'Données collectées',
            body: (
              <>
                <p>
                  Lorsque vous demandez un devis{NBSP}: type de travaux, description du projet,
                  commune du chantier, photos facultatives, budget, délai, le fait que le projet
                  dépend d'un autre chantier, nom, téléphone, adresse e-mail et préférence de
                  contact. Rien d'autre, et ce site ne dépose aucun cookie.
                </p>
                <p className="mt-3">
                  Vos réponses, sans les photos, sont aussi gardées en brouillon dans l'onglet de
                  votre navigateur, jusqu'à l'envoi de la demande ou la fermeture de l'onglet.
                </p>
              </>
            ),
          },
          {
            id: 'finalite',
            title: 'Finalité et base légale',
            body: (
              <p>
                Ces données servent uniquement à étudier votre projet et à vous répondre. Base
                légale{NBSP}: votre consentement, donné en envoyant le formulaire (article 6.1.a du
                RGPD).
              </p>
            ),
          },
          {
            id: 'conservation',
            title: 'Durée de conservation',
            body: (
              <p>
                {name} est une entreprise fictive et ce site sert de démonstration. Les demandes
                envoyées depuis une démo, photos comprises, sont effacées quand la démo se termine,
                et au plus tard 3 jours après son lancement.
              </p>
            ),
          },
          {
            id: 'destinataires',
            title: 'Destinataires',
            body: (
              <p>
                {name} uniquement. Les données ne sont ni vendues ni transmises à des tiers, et
                restent sur un serveur situé dans l'Union européenne. Sur la démo, les e-mails de
                notification arrivent dans une boîte de test où votre nom, votre adresse e-mail et
                votre téléphone sont masqués.
              </p>
            ),
          },
          {
            id: 'droits',
            title: 'Vos droits',
            body: (
              <p>
                Vous pouvez demander l'accès, la rectification ou l'effacement de vos données, ou
                vous opposer à leur traitement, en écrivant à {site.settings.email}. Vous pouvez
                aussi saisir la CNIL.
              </p>
            ),
          },
        ]}
      />
    </>
  )
}
