import {
  addDays,
  daysBetween,
  firstOfMonth,
  formatDate,
  isIsoDate,
} from "@/lib/dates"
import type { DocumentLanguage } from "@/lib/db"

/**
 * Periods of leave or service, from one date to another with both days
 * counted, as orders give them: "from 01.06.2025 to 30.06.2025", "30 days",
 * "1 year, 2 months and 5 days".
 */

/** How long a period is, in completed years, months and days. */
export interface PeriodLength {
  years: number
  months: number
  days: number
}

function checkPeriod(from: string, to: string) {
  if (!isIsoDate(from)) throw new RangeError(`Not a date: ${from}`)
  if (!isIsoDate(to)) throw new RangeError(`Not a date: ${to}`)
  if (to < from) throw new RangeError(`${to} is before ${from}`)
}

/** Days from `from` to `to`, both counted: one day when they are the same. */
export function daysInPeriod(from: string, to: string) {
  checkPeriod(from, to)
  return daysBetween(from, to) + 1
}

/**
 * Years, months and days from `from` to `to`, both counted, worked out as on
 * paper: the day after `to` less `from`, borrowing the days of the month
 * before when the days fall short. 01.06.2025 to 31.05.2026 is one year;
 * 31.01.2025 to 28.02.2025 is 29 days.
 */
export function periodLength(from: string, to: string): PeriodLength {
  checkPeriod(from, to)
  const end = addDays(to, 1)
  const part = (iso: string, start: number, length: number) =>
    Number(iso.slice(start, start + length))
  let years = part(end, 0, 4) - part(from, 0, 4)
  let months = part(end, 5, 2) - part(from, 5, 2)
  let days = part(end, 8, 2) - part(from, 8, 2)
  let month = firstOfMonth(end)
  while (days < 0) {
    const lastOfBefore = addDays(month, -1)
    days += part(lastOfBefore, 8, 2)
    months--
    month = firstOfMonth(lastOfBefore)
  }
  while (months < 0) {
    months += 12
    years--
  }
  return { years, months, days }
}

/** Months and days only, as leave is given: 45 days is 1 month and 15 days. */
export function monthsAndDays(from: string, to: string): PeriodLength {
  const { years, months, days } = periodLength(from, to)
  return { years: 0, months: years * 12 + months, days }
}

const unitsEn = [
  ["year", "years"],
  ["month", "months"],
  ["day", "days"],
] as const

const unitsMl = ["വർഷം", "മാസം", "ദിവസം"] as const

/**
 * "1 year, 2 months and 5 days" / "1 വർഷം 2 മാസം 5 ദിവസം". Parts that are
 * nought are left out; a period of none at all is "0 days".
 */
export function formatLength(
  length: Partial<PeriodLength>,
  language: DocumentLanguage
) {
  const counts = [length.years ?? 0, length.months ?? 0, length.days ?? 0]
  const parts = counts.flatMap((count, index) => {
    if (count === 0) return []
    if (language === "ml") return [`${count} ${unitsMl[index]}`]
    return [`${count} ${unitsEn[index][count === 1 ? 0 : 1]}`]
  })
  if (parts.length === 0) {
    return language === "en" ? "0 days" : `0 ${unitsMl[2]}`
  }
  if (language === "ml") return parts.join(" ")
  return parts.length === 1
    ? parts[0]
    : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`
}

/** "30 days" / "30 ദിവസം". */
export function formatDays(days: number, language: DocumentLanguage) {
  return formatLength({ days }, language)
}

/**
 * "from 01.06.2025 to 30.06.2025" / "01.06.2025 മുതൽ 30.06.2025 വരെ"; a
 * single day is "on 01.06.2025" / "01.06.2025-ന്".
 */
export function formatPeriod(
  from: string,
  to: string,
  language: DocumentLanguage
) {
  checkPeriod(from, to)
  const start = formatDate(from)
  const end = formatDate(to)
  if (from === to) return language === "en" ? `on ${start}` : `${start}-ന്`
  return language === "en"
    ? `from ${start} to ${end}`
    : `${start} മുതൽ ${end} വരെ`
}
