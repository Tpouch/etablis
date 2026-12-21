/** `2 non lues`, read out after the name of the link to the inbox. */
export function unreadLabel(count: number): string {
  return `${String(count)} ${count > 1 ? 'non lues' : 'non lue'}`
}

/** Number of unread requests, next to the link to the inbox; nothing when all are read. */
export function UnreadCount({ count, active }: Readonly<{ count: number; active: boolean }>) {
  if (count === 0) return null
  return (
    <span
      className={`flex h-[22px] items-center px-2 text-label-s ${
        active ? 'bg-brand text-on-brand' : 'bg-sunken text-text'
      }`}
    >
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">, {unreadLabel(count)}</span>
    </span>
  )
}
