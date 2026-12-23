import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import Link from 'next/link'

export type PaginationProps = {
  page: number
  pageSize: number
  total: number
  hrefOf: (page: number) => string
}

const STEP = 'flex size-11 items-center justify-center border border-border-subtle bg-elevated'

/** Where the list stands in the results, and the way to the pages around (Figma 25:793). */
export function Pagination({ page, pageSize, total, hrefOf }: Readonly<PaginationProps>) {
  const pages = Math.ceil(total / pageSize)
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)

  function step(target: number, label: string, Icon: LucideIcon) {
    const icon = <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
    if (target < 1 || target > pages) {
      return <span className={`${STEP} text-text-tertiary opacity-50`}>{icon}</span>
    }
    return (
      <Link
        href={hrefOf(target)}
        aria-label={label}
        className={`${STEP} transition-colors hover:border-border-strong`}
      >
        {icon}
      </Link>
    )
  }

  return (
    <div className="flex items-center justify-between gap-4 text-body-s text-text-secondary">
      <p>
        Affichage de {first} à {last} sur {total}
      </p>
      {pages > 1 && (
        <nav aria-label="Pages des demandes" className="flex items-center gap-3">
          {step(page - 1, 'Page précédente', ChevronLeft)}
          <span>
            Page {page} sur {pages}
          </span>
          {step(page + 1, 'Page suivante', ChevronRight)}
        </nav>
      )}
    </div>
  )
}
