import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Logo } from '../../../components/ui/logo'
import { LoginForm } from '../../../components/workspace/login-form'
import { getWorkspaceSession } from '../../../lib/session'
// Photo by HENG YIN on Unsplash (KKY0GrQPqVo), credited in apps/api/seed/CREDITS.md.
import workshop from './atelier.jpg'

export const metadata: Metadata = { title: 'Connexion | Établi' }

/** The login page (Figma 24:178), outside the guarded pages so that their redirect cannot loop. */
export default async function LoginPage() {
  if ((await getWorkspaceSession()) !== null) redirect('/app')

  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,640px)] lg:gap-6 lg:p-6">
      <div className="flex flex-col gap-10 px-6 py-10 lg:justify-between lg:px-24 lg:py-12">
        <Link href="/" aria-label="Établi, accueil" className="w-fit">
          <Logo />
        </Link>
        <div className="flex max-w-110 flex-col gap-6">
          <h1 className="text-display-l">Connexion à votre atelier.</h1>
          <p className="border border-border-strong p-4 text-body-s text-text-secondary">
            Pas encore d&apos;accès ?{' '}
            <Link href="/demo" className="text-text underline underline-offset-4">
              Lancez une démo privée
            </Link>
            , sans inscription.
          </p>
          <LoginForm />
        </div>
        <p className="text-body-s text-text-secondary">
          Une démo est supprimée au plus tard trois jours après son lancement.
        </p>
      </div>

      <div className="relative hidden flex-col justify-end overflow-hidden bg-inverse p-14 lg:flex">
        <Image
          src={workshop}
          alt=""
          fill
          sizes="(min-width: 1024px) 640px, 1px"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-b from-transparent from-35% to-inverse/80" />
        <div className="relative flex flex-col gap-4 text-text-inverse">
          <p className="text-display-l">Toutes vos demandes de devis, au même endroit.</p>
          <p className="text-label-m font-normal">
            Les demandes de votre site arrivent ici, triées et prêtes à rappeler.
          </p>
        </div>
      </div>
    </main>
  )
}
