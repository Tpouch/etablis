/**
 * Quote request reference, unique per organization: `DEV-<year>-<sequence>`, where the sequence
 * restarts every year and is padded to 4 digits. `(2026, 142)` gives `DEV-2026-0142`.
 */
export function formatReference(year: number, sequence: number): string {
  if (!Number.isInteger(year) || year < 1000 || year > 9999) {
    throw new RangeError(`Invalid reference year: ${String(year)}`)
  }
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new RangeError(`Invalid reference sequence: ${String(sequence)}`)
  }
  return `DEV-${String(year)}-${String(sequence).padStart(4, '0')}`
}

/** The year and the sequence of a reference written by `formatReference`. Throws on any other. */
export function parseReference(reference: string): { year: number; sequence: number } {
  const match = /^DEV-(\d{4})-(\d{4,})$/.exec(reference)
  const parts = match && { year: Number(match[1]), sequence: Number(match[2]) }
  // `formatReference` throws on a year or a sequence out of range; it never pads past 4 digits.
  if (!parts || formatReference(parts.year, parts.sequence) !== reference) {
    throw new RangeError(`Invalid reference: ${reference}`)
  }
  return parts
}

const yearFormat = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric' })

/** The year of a reference made at `date`: references follow the calendar of French businesses. */
export function referenceYear(date: Date): number {
  return Number(yearFormat.format(date))
}
