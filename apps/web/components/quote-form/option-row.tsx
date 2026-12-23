import { Checkbox, type CheckboxProps } from '../ui/checkbox'

/** A checkbox on its own band, under the choices of a step (Figma 20:1902). */
export function OptionRow({ label, ...props }: Readonly<CheckboxProps>) {
  return (
    <Checkbox
      label={<span className="text-body-m">{label}</span>}
      className="bg-surface p-4"
      {...props}
    />
  )
}
