export type StepperProps = {
  current: number
  total: number
  /** The name of the current step, shown on the right ("Photos"). */
  label?: string
}

/** Each step of the form mounts its own stepper: the segment fills as it appears. */
const FILL = 'origin-left transition-[scale] duration-250 ease-out starting:scale-x-0'

/** Progress of a multi-step form (Figma 6:201): the text, then a plain segmented bar. */
export function Stepper({ current, total, label }: Readonly<StepperProps>) {
  const step = Math.min(Math.max(current, 1), total)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-label-s text-text-secondary">
          Étape {step} sur {total}
        </p>
        {label !== undefined && <p className="text-label-m text-text">{label}</p>}
      </div>
      <div aria-hidden="true" className="flex gap-1">
        {Array.from({ length: total }, (_, index) => index + 1).map((segment) => {
          const done = segment <= step
          return (
            <span
              key={segment}
              data-segment={done ? 'done' : 'todo'}
              className="h-1 flex-1 bg-sunken"
            >
              {done && <span className={`block h-full bg-brand ${segment === step ? FILL : ''}`} />}
            </span>
          )
        })}
      </div>
    </div>
  )
}
