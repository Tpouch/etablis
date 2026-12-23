import { type ReactNode, useId } from 'react'

export type CardProps = {
  title: string
  /** A short note at the right of the title. */
  note?: ReactNode
  children: ReactNode
}

/** A titled block of a workspace page. */
export function Card({ title, note, children }: Readonly<CardProps>) {
  const titleId = useId()
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-5 border border-border-subtle bg-elevated p-5"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id={titleId} className="text-heading-m">
          {title}
        </h2>
        {note !== undefined && <p className="text-[0.8125rem] text-text-secondary">{note}</p>}
      </div>
      {children}
    </section>
  )
}
