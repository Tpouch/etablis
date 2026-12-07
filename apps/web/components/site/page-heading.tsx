import Link from 'next/link'

export type PageHeadingProps = {
  /** The page's name in the breadcrumb. */
  current: string
  title: string
  lead?: string
}

/** The top of an inner showcase page: breadcrumb, Display/L title and an optional lead. */
export function PageHeading({ current, title, lead }: Readonly<PageHeadingProps>) {
  return (
    <div className="flex flex-col gap-6 px-5 pt-10 lg:px-10 lg:pt-16">
      <nav aria-label="Fil d'Ariane">
        <ol className="flex flex-wrap gap-1.5 text-body-s text-text-secondary">
          <li>
            <Link href="/" className="underline-offset-4 hover:text-text hover:underline">
              Accueil
            </Link>
          </li>
          <li aria-current="page">
            <span aria-hidden="true">/ </span>
            {current}
          </li>
        </ol>
      </nav>
      <h1 className="max-w-250 text-display-l">{title}</h1>
      {lead !== undefined && <p className="max-w-160 text-body-l text-text-secondary">{lead}</p>}
    </div>
  )
}
