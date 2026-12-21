import type { ReactNode } from 'react'

export type PageHeaderProps = {
  title: string
  /** Next to the title, such as a status. */
  badge?: ReactNode
  lead: ReactNode
  /** Links or controls, on the right on a wide screen. */
  actions?: ReactNode
}

/** The title of a workspace page. On a narrow screen, `AppBar` sits at the right of its row. */
export function PageHeader({ title, badge, lead, actions }: Readonly<PageHeaderProps>) {
  return (
    <header className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:gap-4">
          <h1 className="flex min-h-11 items-center pr-28 text-heading-l break-words lg:pr-0 lg:font-bold lg:text-display-m">
            {title}
          </h1>
          {badge}
        </div>
        <div className="text-[0.8125rem] leading-5 text-text-secondary">{lead}</div>
      </div>
      {actions}
    </header>
  )
}
