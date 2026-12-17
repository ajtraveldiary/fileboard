/**
 * Calendar dates as ISO strings ("2025-06-01"), with no time of day, so
 * time zones never shift a date. Arithmetic runs in UTC.
 */

const isoPattern = /^(\d{4})-(\d{2})-(\d{2})$/

function toUtc(iso: string) {
  const match = isoPattern.exec(iso)
  if (!match) return null
  const [, y, m, d] = match.map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  const roundTrips =
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  return roundTrips ? date : null
}

function fromUtc(date: Date) {
  return date.toISOString().slice(0, 10)
}

function mustParse(iso: string) {
  const date = toUtc(iso)
  if (!date) throw new Error(`Not a date: ${iso}`)
  return date
}

/** Today's date on this device, as an ISO date. */
export function todayIso(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${month}-${day}`
}

export function isIsoDate(value: string) {
  return toUtc(value) !== null
}

/** Same day `years` later; 29 February becomes 28 February. */
export function addYears(iso: string, years: number) {
  const date = mustParse(iso)
  const y = date.getUTCFullYear() + years
  const m = date.getUTCMonth()
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return fromUtc(new Date(Date.UTC(y, m, Math.min(date.getUTCDate(), lastDay))))
}

export function addDays(iso: string, days: number) {
  const date = mustParse(iso)
  date.setUTCDate(date.getUTCDate() + days)
  return fromUtc(date)
}

export function firstOfMonth(iso: string) {
  return `${iso.slice(0, 7)}-01`
}

export function sameMonth(a: string, b: string) {
  return a.slice(0, 7) === b.slice(0, 7)
}

/** "2025-06-01" → "01.06.2025", the form used in Kerala orders. */
export function formatDate(iso: string) {
  const [y, m, d] = iso.split("-")
  return `${d}.${m}.${y}`
}

/** Last day of the month `iso` falls in. */
export function lastOfMonth(iso: string) {
  const date = mustParse(iso)
  return fromUtc(
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0))
  )
}

/** Age in completed years on `on`, for someone born on `birth`. */
export function ageOn(birth: string, on: string) {
  const years = Number(on.slice(0, 4)) - Number(birth.slice(0, 4))
  return on.slice(5) < birth.slice(5) ? years - 1 : years
}
