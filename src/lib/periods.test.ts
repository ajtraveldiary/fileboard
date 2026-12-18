import { describe, expect, it } from "vitest"

import { addMonths, addYears, daysBetween } from "@/lib/dates"
import {
  daysInPeriod,
  formatDays,
  formatLength,
  formatPeriod,
  monthsAndDays,
  periodLength,
} from "@/lib/periods"

describe("month and day arithmetic", () => {
  it("moves by months, to the month's last day when the day is missing", () => {
    expect(addMonths("2025-01-15", 1)).toBe("2025-02-15")
    expect(addMonths("2025-01-31", 1)).toBe("2025-02-28")
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29")
    expect(addMonths("2025-11-30", 3)).toBe("2026-02-28")
    expect(addMonths("2025-03-31", -1)).toBe("2025-02-28")
    expect(addMonths("2025-01-10", -13)).toBe("2023-12-10")
    expect(addYears("2024-02-29", 1)).toBe("2025-02-28")
  })

  it("counts the days between two dates", () => {
    expect(daysBetween("2025-06-01", "2025-06-01")).toBe(0)
    expect(daysBetween("2025-02-28", "2025-03-01")).toBe(1)
    expect(daysBetween("2025-01-01", "2026-01-01")).toBe(365)
    expect(daysBetween("2025-06-10", "2025-06-01")).toBe(-9)
  })
})

describe("periods", () => {
  it("count both the first and the last day", () => {
    expect(daysInPeriod("2025-06-01", "2025-06-01")).toBe(1)
    expect(daysInPeriod("2025-06-01", "2025-06-30")).toBe(30)
    expect(daysInPeriod("2024-02-01", "2024-03-01")).toBe(30)
  })

  it.each([
    ["2025-06-01", "2026-05-31", { years: 1, months: 0, days: 0 }],
    ["2025-06-01", "2025-06-30", { years: 0, months: 1, days: 0 }],
    ["2025-01-15", "2025-03-14", { years: 0, months: 2, days: 0 }],
    ["2025-01-15", "2025-03-20", { years: 0, months: 2, days: 6 }],
    ["2025-01-31", "2025-02-28", { years: 0, months: 0, days: 29 }],
    ["2025-06-10", "2025-06-12", { years: 0, months: 0, days: 3 }],
    ["2019-07-01", "2025-12-18", { years: 6, months: 5, days: 18 }],
    ["2025-12-20", "2026-01-05", { years: 0, months: 0, days: 17 }],
  ])("%s to %s is %o", (from, to, length) => {
    expect(periodLength(from, to)).toEqual(length)
  })

  it("can be given in months and days only", () => {
    expect(monthsAndDays("2024-06-01", "2025-08-15")).toEqual({
      years: 0,
      months: 14,
      days: 15,
    })
  })

  it("refuse an end before the start, and dates that are not dates", () => {
    expect(() => daysInPeriod("2025-06-10", "2025-06-01")).toThrow(RangeError)
    expect(() => periodLength("2025-02-30", "2025-03-01")).toThrow(RangeError)
    expect(() => formatPeriod("", "2025-03-01", "en")).toThrow(RangeError)
  })
})

describe("periods in words", () => {
  it("name the dates", () => {
    expect(formatPeriod("2025-06-01", "2025-06-30", "en")).toBe(
      "from 01.06.2025 to 30.06.2025"
    )
    expect(formatPeriod("2025-06-01", "2025-06-30", "ml")).toBe(
      "01.06.2025 മുതൽ 30.06.2025 വരെ"
    )
    expect(formatPeriod("2025-06-01", "2025-06-01", "en")).toBe("on 01.06.2025")
    expect(formatPeriod("2025-06-01", "2025-06-01", "ml")).toBe("01.06.2025-ന്")
  })

  it("give the length, leaving out what is nought", () => {
    expect(formatLength({ years: 1, months: 2, days: 5 }, "en")).toBe(
      "1 year, 2 months and 5 days"
    )
    expect(formatLength({ months: 1, days: 15 }, "en")).toBe(
      "1 month and 15 days"
    )
    expect(formatLength({ years: 2 }, "en")).toBe("2 years")
    expect(formatLength({}, "en")).toBe("0 days")
    expect(formatLength({ years: 1, months: 2, days: 5 }, "ml")).toBe(
      "1 വർഷം 2 മാസം 5 ദിവസം"
    )
    expect(formatLength({ months: 3 }, "ml")).toBe("3 മാസം")
    expect(formatDays(1, "en")).toBe("1 day")
    expect(formatDays(30, "ml")).toBe("30 ദിവസം")
  })
})
