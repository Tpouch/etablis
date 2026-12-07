import { ArrowUpRight } from 'lucide-react'

/** The notice required at the top of every showcase page (Figma 7:91). */
export function DemoBanner({ productHref }: Readonly<{ productHref?: string }>) {
  return (
    <div className="flex min-h-9 items-center justify-center gap-3 bg-inverse px-4 py-2 text-center text-label-s sm:min-h-10">
      <p className="text-text-inverse">Site de démonstration, entreprise fictive</p>
      {productHref !== undefined && (
        <a
          href={productHref}
          className="inline-flex shrink-0 items-center text-text-inverse-muted hover:text-text-inverse focus-visible:outline-text-inverse"
        >
          <span className="sr-only sm:not-sr-only">Découvrir&nbsp;</span>Établi
          <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" className="ml-1" />
        </a>
      )}
    </div>
  )
}
