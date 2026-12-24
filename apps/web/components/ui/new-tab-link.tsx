import type { ComponentProps } from 'react'

/** A link that leaves the current page in place, and tells screen readers so. */
export function NewTabLink({ children, ...props }: Readonly<ComponentProps<'a'>>) {
  return (
    <a {...props} target="_blank" rel="noreferrer">
      {children}
      <span className="sr-only">, nouvel onglet</span>
    </a>
  )
}
