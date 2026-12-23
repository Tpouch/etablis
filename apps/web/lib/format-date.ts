/**
 * Dates of the workspace, in French and on Paris time wherever the server runs. `now` is a
 * parameter for the tests.
 */
const timeZone = 'Europe/Paris'

const isoDay = new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' })
const time = new Intl.DateTimeFormat('fr-FR', { timeZone, hour: '2-digit', minute: '2-digit' })
const dayAndMonth = new Intl.DateTimeFormat('fr-FR', { timeZone, day: 'numeric', month: 'short' })
const shortDay = new Intl.DateTimeFormat('fr-FR', { timeZone, dateStyle: 'medium' })
const longDay = new Intl.DateTimeFormat('fr-FR', { timeZone, dateStyle: 'full' })

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS

/** Calendar days in Paris from `date` to `now`: 0 is today, 1 is yesterday. */
function daysAgo(date: Date, now: Date): number {
  const midnight = (value: Date) => Date.parse(isoDay.format(value))
  return (midnight(now) - midnight(date)) / DAY_MS
}

/** For a list: `Il y a 12 min`, `08:40` today, `Hier`, `30 nov.`, then with the year. */
export function formatShortDate(iso: string, now = new Date()): string {
  const date = new Date(iso)
  const minutes = Math.floor((now.getTime() - date.getTime()) / MINUTE_MS)
  if (minutes < 1) return "À l'instant"
  if (minutes < 60) return `Il y a ${String(minutes)} min`
  const days = daysAgo(date, now)
  if (days === 0) return time.format(date)
  if (days === 1) return 'Hier'
  const sameYear = isoDay.format(date).slice(0, 4) === isoDay.format(now).slice(0, 4)
  return (sameYear ? dayAndMonth : shortDay).format(date)
}

/** Within a sentence: `aujourd'hui à 10:28`, `hier à 18:05`, `le 28 nov. 2026 à 15:30`. */
export function formatDateTime(iso: string, now = new Date()): string {
  const date = new Date(iso)
  const days = daysAgo(date, now)
  let day = `le ${shortDay.format(date)}`
  if (days === 0) day = "aujourd'hui"
  if (days === 1) day = 'hier'
  return `${day} à ${time.format(date)}`
}

/** `Lundi 7 décembre 2026` */
export function formatLongDay(date = new Date()): string {
  const day = longDay.format(date)
  return day.charAt(0).toUpperCase() + day.slice(1)
}

/** Time until a date, in its two largest units: `2 j 23 h`, `5 h 12 min`, `8 min`. */
export function formatTimeLeft(iso: string, now = new Date()): string {
  const left = Math.max(0, Math.round((Date.parse(iso) - now.getTime()) / MINUTE_MS))
  const days = Math.floor(left / (24 * 60))
  const hours = Math.floor(left / 60) % 24
  const minutes = left % 60
  if (days > 0) return `${String(days)} j ${String(hours)} h`
  if (hours > 0) return `${String(hours)} h ${String(minutes)} min`
  return `${String(minutes)} min`
}
