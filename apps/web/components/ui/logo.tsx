/**
 * The Établi wordmark (Figma 4:294): the workbench mark, always in Cordeau, and the name in the
 * display face. The name takes the current text colour, so `text-text-inverse` gives the inverse
 * variant. On a showcase site the business name replaces it.
 */
export function Logo({ className }: Readonly<{ className?: string }>) {
  return (
    <span className={`inline-flex items-center gap-2 text-text ${className ?? ''}`}>
      <svg width="28" height="28" viewBox="0 0 28 28" fill="#2747D6" aria-hidden="true">
        <path d="M24.8 7H3.2C2.53726 7 2 7.53726 2 8.2V10.3C2 10.9627 2.53726 11.5 3.2 11.5H24.8C25.4627 11.5 26 10.9627 26 10.3V8.2C26 7.53726 25.4627 7 24.8 7Z" />
        <path d="M6.8 11H5.8C5.35817 11 5 11.3582 5 11.8V22.2C5 22.6418 5.35817 23 5.8 23H6.8C7.24183 23 7.6 22.6418 7.6 22.2V11.8C7.6 11.3582 7.24183 11 6.8 11Z" />
        <path d="M22.2 11H21.2C20.7582 11 20.4 11.3582 20.4 11.8V22.2C20.4 22.6418 20.7582 23 21.2 23H22.2C22.6418 23 23 22.6418 23 22.2V11.8C23 11.3582 22.6418 11 22.2 11Z" />
        <path d="M20.4 17H7.6C7.26863 17 7 17.2686 7 17.6V18.2C7 18.5314 7.26863 18.8 7.6 18.8H20.4C20.7314 18.8 21 18.5314 21 18.2V17.6C21 17.2686 20.7314 17 20.4 17Z" />
        <path d="M14.4 3.5H9.6C9.26863 3.5 9 3.76863 9 4.1V4.9C9 5.23137 9.26863 5.5 9.6 5.5H14.4C14.7314 5.5 15 5.23137 15 4.9V4.1C15 3.76863 14.7314 3.5 14.4 3.5Z" />
      </svg>
      <span className="text-heading-l">Établi</span>
    </span>
  )
}
