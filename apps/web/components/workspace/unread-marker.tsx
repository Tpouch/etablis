/** Marks a request nobody has opened yet, before the name of the customer. */
export function UnreadMarker() {
  return (
    <span className="size-2 shrink-0 bg-brand">
      <span className="sr-only">Non lue</span>
    </span>
  )
}
