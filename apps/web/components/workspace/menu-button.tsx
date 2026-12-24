'use client'

import { usePathname } from 'next/navigation'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

export type MenuButtonProps = {
  /** Names a button whose content does not, and holds the text it shows (WCAG 2.5.3). */
  label?: string
  /** What the button shows. */
  trigger: ReactNode
  buttonClassName: string
  /** Its place, and the `origin-*` on the button's side, from which it unfolds. */
  panelClassName: string
  children: ReactNode
}

/**
 * A button that unfolds a panel over the page. Escape, a click elsewhere, the focus leaving it or
 * a change of page folds it back; Escape returns the focus to the button.
 */
export function MenuButton({
  label,
  trigger,
  buttonClassName,
  panelClassName,
  children,
}: Readonly<MenuButtonProps>) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const [openedOn, setOpenedOn] = useState(pathname)
  // The menu outlives the page: following one of its links must fold it.
  if (openedOn !== pathname) {
    setOpenedOn(pathname)
    setOpen(false)
  }
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    function closeFromOutside(event: Event) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false)
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', closeFromOutside)
    document.addEventListener('focusin', closeFromOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeFromOutside)
      document.removeEventListener('focusin', closeFromOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen(!open)
        }}
        className={buttonClassName}
      >
        {trigger}
      </button>
      {/* Always in the page, so that the button's aria-controls points at it. */}
      <div
        id={panelId}
        hidden={!open}
        className={`absolute z-20 border border-border-subtle bg-elevated shadow-float transition-[opacity,scale] duration-150 ease-out starting:scale-[0.97] starting:opacity-0 ${panelClassName}`}
      >
        {children}
      </div>
    </div>
  )
}
