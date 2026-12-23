export type StatTileProps = {
  label: string
  value: string
  detail: string
}

/** A figure of the dashboard under a rule (Figma 8:201). */
export function StatTile({ label, value, detail }: Readonly<StatTileProps>) {
  return (
    <div className="flex flex-col gap-4 border-t border-border-strong pt-5 pb-1">
      <dt className="text-label-s text-text-secondary">{label}</dt>
      <dd className="font-display text-[1.875rem] leading-[1.05] font-semibold tracking-[-0.03em] lg:text-[2.5rem]">
        {value}
      </dd>
      <dd className="text-body-s text-text-secondary">{detail}</dd>
    </div>
  )
}
