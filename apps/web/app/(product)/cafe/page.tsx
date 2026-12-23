import { ArrowUpRight, Coffee } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Button } from '../../../components/ui/button'

export const metadata: Metadata = {
  title: 'Je suis une théière',
  robots: { index: false },
}

/**
 * An Easter egg: no page links here, and `proxy.ts` answers it with a real 418 (RFC 2324). The
 * scrapers get it in place of every page.
 */
export default function TeapotPage() {
  return (
    <div className="flex max-w-200 flex-col gap-6 px-5 py-16 lg:px-10 lg:py-32">
      <p className="flex items-center gap-3 text-label-m text-brand">
        <Coffee size={28} strokeWidth={1.8} aria-hidden="true" />
        Erreur 418
      </p>
      <h1 className="font-display text-[clamp(3rem,1.9rem+4.5vw,6rem)] leading-[0.98] font-extrabold tracking-[-0.045em]">
        Je suis une théière.
      </h1>
      <p className="text-body-m text-text-secondary lg:text-body-l">
        Vous demandez un café, mais cet atelier ne sert que du thé. L'erreur 418 existe
        vraiment&nbsp;: c'est un poisson d'avril des ingénieurs du web, qui date de 1998.
      </p>
      <Button asChild icon={ArrowUpRight} className="w-fit">
        <Link href="/">Retourner à l'établi</Link>
      </Button>
    </div>
  )
}
