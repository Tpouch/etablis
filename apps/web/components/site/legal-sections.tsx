import type { ReactNode } from 'react'

export type LegalSection = { id: string; title: string; body: ReactNode }

/** The body of a legal page (Figma 22:2265): a table of contents beside ruled sections. */
export function LegalSections({ sections }: Readonly<{ sections: LegalSection[] }>) {
  return (
    <div className="flex flex-col gap-10 px-5 pt-12 pb-20 lg:grid lg:grid-cols-12 lg:gap-6 lg:px-10 lg:pt-16 lg:pb-35">
      <nav
        aria-labelledby="sommaire"
        className="border border-border-subtle bg-elevated p-5 lg:sticky lg:top-6 lg:col-span-3 lg:self-start"
      >
        <h2 id="sommaire" className="text-label-s text-text-secondary">
          Sommaire
        </h2>
        <ol className="mt-2">
          {sections.map(({ id, title }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="block py-1.5 text-body-s underline-offset-4 hover:underline"
              >
                {title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="border-b border-border-subtle lg:col-span-7 lg:col-start-5">
        {sections.map(({ id, title, body }) => (
          <section
            key={id}
            id={id}
            aria-labelledby={`${id}-titre`}
            className="scroll-mt-6 border-t border-border-subtle py-8 lg:py-9"
          >
            <h2 id={`${id}-titre`} className="text-heading-l">
              {title}
            </h2>
            <div className="mt-3 text-body-m text-text-secondary lg:text-body-l">{body}</div>
          </section>
        ))}
      </div>
    </div>
  )
}
