import { ACCENT_HEX } from '@etabli/shared/accent'
import { type Accent, ACCENTS } from '@etabli/shared/enums'
import { ACCENT_LABELS } from '@etabli/shared/labels'
import { Check } from 'lucide-react'

export type AccentPickerProps = { value: Accent; onChange: (accent: Accent) => void }

/** The colour of the showcase site (Figma 26:1254): native radios, so the arrow keys work. */
export function AccentPicker({ value, onChange }: Readonly<AccentPickerProps>) {
  return (
    <fieldset>
      <legend className="mb-3 text-label-m">Couleur principale</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-3">
        {ACCENTS.map((accent) => (
          <label
            key={accent}
            className="group flex min-w-14 cursor-pointer flex-col items-center gap-2 text-label-s text-text-secondary has-checked:text-text"
          >
            <input
              type="radio"
              name="accent"
              value={accent}
              checked={accent === value}
              onChange={() => {
                onChange(accent)
              }}
              className="peer sr-only"
            />
            <span className="flex size-14 items-center justify-center border-2 border-transparent p-1 peer-checked:border-border-strong peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
              <span
                style={{ backgroundColor: ACCENT_HEX[accent] }}
                className="flex size-full items-center justify-center text-on-brand"
              >
                <Check
                  size={18}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="invisible group-has-checked:visible"
                />
              </span>
            </span>
            {ACCENT_LABELS[accent]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
