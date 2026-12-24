import { Slot, Slottable } from '@radix-ui/react-slot'
import type { LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'

export type ButtonVariant = 'primary' | 'brand' | 'secondary' | 'ghost'
export type ButtonSize = 'md' | 'lg'

export type ButtonProps = ComponentProps<'button'> & {
  /** primary: graphite, the one main action. brand: the business accent, for showcase CTAs. */
  variant?: ButtonVariant
  /** lg is 52 px high (Figma M), md is 40 px (Figma S). */
  size?: ButtonSize
  /** Renders the single child element (a link, usually) with the button styles. */
  asChild?: boolean
  /** A trailing lucide icon, decorative: the label alone names the button. */
  icon?: LucideIcon
}

// The colours fade as they did; only the press has a time and a curve of its own.
const TRANSITION =
  '[transition:color_150ms,background-color_150ms,border-color_150ms,scale_160ms_var(--ease-out)]'

const BASE =
  `inline-flex shrink-0 items-center gap-3 whitespace-nowrap active:scale-[0.97] ${TRANSITION} ` +
  'disabled:pointer-events-none disabled:opacity-50'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-inverse text-text-inverse hover:bg-inverse-soft',
  brand: 'bg-brand text-on-brand hover:bg-brand-strong',
  secondary: 'border border-border-subtle bg-elevated text-text hover:border-border-strong',
  ghost: 'text-text hover:bg-sunken/60',
}

const SIZES: Record<
  ButtonSize,
  { plain: string; withIcon: string; iconBox: string; iconSize: number }
> = {
  lg: {
    plain: 'h-13 px-6 text-label-m',
    withIcon: 'h-13 pl-6 pr-1.5 text-label-m',
    iconBox: 'size-10',
    iconSize: 18,
  },
  md: {
    plain: 'h-10 px-4 text-label-s',
    withIcon: 'h-10 pl-4 pr-1.5 text-label-s',
    iconBox: 'size-7',
    iconSize: 14,
  },
}

export function Button({
  variant = 'primary',
  size = 'lg',
  asChild = false,
  icon: Icon,
  type,
  className,
  children,
  ...props
}: ButtonProps) {
  const sizing = SIZES[size]
  const classes = [
    BASE,
    VARIANTS[variant],
    Icon ? `${sizing.withIcon} justify-between` : `${sizing.plain} justify-center`,
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const icon = Icon ? (
    <span className={`flex items-center justify-center ${sizing.iconBox}`}>
      <Icon size={sizing.iconSize} strokeWidth={1.8} aria-hidden="true" />
    </span>
  ) : null

  if (asChild) {
    return (
      <Slot className={classes} {...props}>
        <Slottable>{children}</Slottable>
        {icon}
      </Slot>
    )
  }

  return (
    <button type={type ?? 'button'} className={classes} {...props}>
      {children}
      {icon}
    </button>
  )
}
