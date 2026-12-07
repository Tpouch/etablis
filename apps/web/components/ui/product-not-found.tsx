import { ArrowUpRight } from 'lucide-react'

import { Button } from './button'
import { Logo } from './logo'

/** The product 404 page, whose links lead to `home`: the product home page. */
export function ProductNotFound({ home }: Readonly<{ home: string }>) {
  return (
    <main className="flex min-h-dvh flex-col gap-16 px-5 py-8 lg:px-10">
      <a href={home} className="w-fit">
        <Logo />
      </a>
      <div className="flex max-w-200 flex-col gap-6">
        <h1 className="font-display text-[clamp(3rem,1.9rem+4.5vw,6rem)] leading-[0.98] font-extrabold tracking-[-0.045em]">
          Rien à cette adresse.
        </h1>
        <p className="text-body-m text-text-secondary lg:text-body-l">
          La page n'existe pas, ou plus. Une démo terminée emporte avec elle ses sites de
          démonstration.
        </p>
        <Button asChild icon={ArrowUpRight} className="w-fit">
          <a href={home}>Retour à Établi</a>
        </Button>
      </div>
    </main>
  )
}
