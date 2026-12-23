import type { ComponentProps } from 'react'

/** An on/off switch (Figma 26:1297). The caller labels it, usually with a `label` around it. */
export function Toggle(props: Readonly<Omit<ComponentProps<'input'>, 'type' | 'role'>>) {
  return (
    <span className="relative inline-flex h-6 w-10 shrink-0">
      <input
        type="checkbox"
        role="switch"
        className="peer absolute inset-0 cursor-pointer appearance-none bg-inverse checked:bg-brand"
        {...props}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-[3px] left-[3px] size-4.5 bg-elevated transition-transform peer-checked:translate-x-4"
      />
    </span>
  )
}
