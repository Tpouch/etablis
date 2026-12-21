import { NBSP } from '@etabli/shared/labels'
import type { Metadata } from 'next'

import { PHOTO_CREDITS } from '../../../components/product/credits'
import { DEVGOBLIN_URL, LICENCE_URL } from '../../../components/product/links'
import { LegalSections } from '../../../components/site/legal-sections'
import { PageHeading } from '../../../components/site/page-heading'

export const metadata: Metadata = { title: 'Mentions légales' }

const LINK = 'text-text underline underline-offset-4 hover:no-underline'

export default function LegalNoticePage() {
  return (
    <>
      <PageHeading current="Mentions légales" title="Mentions légales." />
      <LegalSections
        sections={[
          {
            id: 'editeur',
            title: 'Éditeur du site',
            body: (
              <p>
                Établi est édité par DevGoblin, l'activité de développement web en freelance de
                Thibault Pouch. Site{NBSP}:{' '}
                <a href={DEVGOBLIN_URL} className={LINK}>
                  devgoblin.fr
                </a>
                {'.'}
              </p>
            ),
          },
          {
            id: 'demonstration',
            title: 'Un projet de démonstration',
            body: (
              <p>
                Établi n'est pas un produit commercial{NBSP}: ni inscription, ni paiement. Les
                entreprises et les personnes présentées dans ses démonstrations sont fictives.
              </p>
            ),
          },
          {
            id: 'donnees',
            title: 'Données personnelles et cookies',
            body: (
              <p>
                Les données saisies dans une démo sont supprimées avec elle, au plus tard 3 jours
                après son lancement. Dans la boîte mail de démo, les champs nom, email et téléphone
                sont masqués, comme les emails et téléphones écrits dans la description. L'adresse
                IP à l'origine de chaque requête figure dans les journaux techniques de l'API et,
                avec le type de navigateur, dans la session ouverte pour la démo. Le site n'utilise
                que les cookies strictement nécessaires à la session, et aucun traceur tiers.
              </p>
            ),
          },
          {
            id: 'licence',
            title: 'Licence du code',
            body: (
              <p>
                Copyright 2026 Thibault Pouch, DevGoblin. Le code source est publié sous la licence{' '}
                <a href={LICENCE_URL} className={LINK}>
                  PolyForm Noncommercial 1.0.0
                </a>
                {NBSP}: chacun peut le lire, l'exécuter et le modifier à des fins non commerciales.
                Tout usage commercial demande l'accord de l'auteur.
              </p>
            ),
          },
          {
            id: 'photos',
            title: 'Crédits photos',
            body: (
              <>
                <p>
                  Les photos viennent d'Unsplash et sont utilisées selon la{' '}
                  <a href="https://unsplash.com/license" className={LINK}>
                    licence Unsplash
                  </a>
                  {'.'}
                </p>
                <ul className="mt-4 grid gap-x-6 gap-y-2 text-body-s sm:grid-cols-2">
                  {PHOTO_CREDITS.map(({ file, author, authorUrl, photo, photoUrl }) => (
                    <li key={file}>
                      <a href={photoUrl} className={LINK}>
                        Photo {photo}
                      </a>
                      , par{' '}
                      <a href={authorUrl} className={LINK}>
                        {author}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            ),
          },
        ]}
      />
    </>
  )
}
