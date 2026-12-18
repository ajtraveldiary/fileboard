import { describe, expect, it } from "vitest"

import { addDays, addYears, formatDate, isIsoDate } from "@/lib/dates"
import {
  calculateAdditionalIncrement,
  calculateIncrement,
  isValidPay,
  type AdditionalIncrementInput,
  type IncrementInput,
  type IncrementResult,
} from "@/lib/increment"

function ok(input: IncrementInput): IncrementResult {
  const result = calculateIncrement(input)
  if (!result.ok) throw new Error(result.message)
  return result
}

function errorCode(input: IncrementInput) {
  const result = calculateIncrement(input)
  return result.ok ? null : result.code
}

const base = { scaleCode: "S1", lastIncrementDate: "2024-06-01" }

describe("dates", () => {
  it("checks ISO dates", () => {
    expect(isIsoDate("2024-02-29")).toBe(true)
    expect(isIsoDate("2025-02-29")).toBe(false)
    expect(isIsoDate("01.06.2025")).toBe(false)
  })

  it("adds years, turning 29 February into 28 February", () => {
    expect(addYears("2024-06-15", 1)).toBe("2025-06-15")
    expect(addYears("2024-02-29", 1)).toBe("2025-02-28")
  })

  it("adds days across months and years", () => {
    expect(addDays("2025-06-01", 40)).toBe("2025-07-11")
    expect(addDays("2025-12-25", 10)).toBe("2026-01-04")
  })

  it("writes dates as DD.MM.YYYY", () => {
    expect(formatDate("2025-06-01")).toBe("01.06.2025")
  })
})

describe("regular increment", () => {
  it("moves to the next stage a year later", () => {
    const result = ok({ ...base, presentPay: 23000 })
    expect(result).toMatchObject({
      kind: "regular",
      stagnationNumber: null,
      amount: 700,
      newPay: 23700,
      dueOn: "2025-06-01",
      effectiveFrom: "2025-06-01",
      dateChanged: false,
      nextDueFrom: "2026-06-01",
      needsDecision: false,
    })
    expect(result.notes).toEqual([])
  })

  it("uses the larger step where the scale changes rate", () => {
    expect(ok({ ...base, presentPay: 27900 })).toMatchObject({
      newPay: 28700,
      amount: 800,
    })
  })

  it("draws from the first of the month when service started mid-month", () => {
    const result = ok({
      ...base,
      presentPay: 23000,
      lastIncrementDate: "2024-06-15",
    })
    expect(result.dueOn).toBe("2025-06-15")
    expect(result.effectiveFrom).toBe("2025-06-01")
    expect(result.nextDueFrom).toBe("2026-06-01")
  })

  it("handles a 29 February start", () => {
    const result = ok({
      ...base,
      presentPay: 23000,
      lastIncrementDate: "2024-02-29",
    })
    expect(result.effectiveFrom).toBe("2025-02-01")
  })

  it("notes when the new pay reaches the maximum", () => {
    const result = ok({ ...base, presentPay: 49000 })
    expect(result.newPay).toBe(50200)
    expect(result.notes.join(" ")).toMatch(
      /next increment will be a stagnation/
    )
    expect(result.nextDueFrom).toBe("2026-06-01")
  })
})

describe("non-qualifying days", () => {
  it("keeps the increment date when the delay ends in the same month", () => {
    const result = ok({ ...base, presentPay: 23000, nonQualifyingDays: 10 })
    expect(result.dueOn).toBe("2025-06-11")
    expect(result.effectiveFrom).toBe("2025-06-01")
    expect(result.dateChanged).toBe(false)
  })

  it("moves the increment date when the delay ends in a later month", () => {
    const result = ok({ ...base, presentPay: 23000, nonQualifyingDays: 40 })
    expect(result.dueOn).toBe("2025-07-11")
    expect(result.effectiveFrom).toBe("2025-07-01")
    expect(result.dateChanged).toBe(true)
    expect(result.nextDueFrom).toBe("2026-07-01")
  })
})

describe("stagnation increments", () => {
  it("gives the first stagnation increment at the rate of the last increment", () => {
    expect(ok({ ...base, presentPay: 50200 })).toMatchObject({
      kind: "stagnation",
      stagnationNumber: 1,
      amount: 1200,
      newPay: 51400,
      nextDueFrom: "2026-06-01",
    })
  })

  it("puts the fifth two years after the fourth", () => {
    const fourth = ok({ ...base, presentPay: 50200 + 3 * 1200 })
    expect(fourth).toMatchObject({ stagnationNumber: 4, newPay: 55000 })
    expect(fourth.nextDueFrom).toBe("2027-06-01")

    const fifth = ok({ ...base, presentPay: 55000 })
    expect(fifth).toMatchObject({
      stagnationNumber: 5,
      newPay: 56200,
      dueOn: "2026-06-01",
      effectiveFrom: "2026-06-01",
      nextDueFrom: null,
    })
  })

  it("allows no more than five", () => {
    expect(errorCode({ ...base, presentPay: 56200 })).toBe("no-more-increments")
  })

  it("never goes above the master scale maximum", () => {
    expect(errorCode({ ...base, scaleCode: "S26", presentPay: 166800 })).toBe(
      "no-more-increments"
    )

    const s24 = ok({ ...base, scaleCode: "S24", presentPay: 163400 })
    expect(s24).toMatchObject({ newPay: 166800, nextDueFrom: null })
  })
})

describe("part-time contingent scales", () => {
  const partTime = { scaleCode: "PT3", lastIncrementDate: "2024-06-01" }

  it("steps through the part-time stages", () => {
    expect(ok({ ...partTime, presentPay: 14500 })).toMatchObject({
      kind: "regular",
      newPay: 14830,
    })
  })

  it("allows three stagnation increments, the third two years on", () => {
    const first = ok({ ...partTime, presentPay: 18940 })
    expect(first).toMatchObject({
      stagnationNumber: 1,
      maxStagnation: 3,
      newPay: 19300,
    })
    const second = ok({ ...partTime, presentPay: 19300 })
    expect(second.nextDueFrom).toBe("2027-06-01")
    const third = ok({ ...partTime, presentPay: 19660 })
    expect(third).toMatchObject({ stagnationNumber: 3, nextDueFrom: null })
    expect(errorCode({ ...partTime, presentPay: 20020 })).toBe(
      "no-more-increments"
    )
  })
})

describe("part-time additional increments (8, 15, 22, 27 years)", () => {
  const input: AdditionalIncrementInput = {
    scaleCode: "PT3",
    presentPay: 14500,
    serviceFrom: "2018-03-15",
    years: 8,
    lastIncrementDate: "2025-06-01",
  }

  function additional(overrides: Partial<AdditionalIncrementInput> = {}) {
    const result = calculateAdditionalIncrement({ ...input, ...overrides })
    if (!result.ok) throw new Error(result.message)
    return result
  }

  function additionalError(overrides: Partial<AdditionalIncrementInput>) {
    const result = calculateAdditionalIncrement({ ...input, ...overrides })
    return result.ok ? null : result.code
  }

  it("gives the next stage from the day the years are complete", () => {
    expect(additional()).toMatchObject({
      kind: "additional",
      newPay: 14830,
      effectiveFrom: "2026-03-15",
      dateChanged: false,
      // The annual increment keeps its date.
      nextDueFrom: "2026-06-01",
    })
  })

  it("puts the date back by non-qualifying days", () => {
    expect(additional({ nonQualifyingDays: 10 })).toMatchObject({
      effectiveFrom: "2026-03-25",
      dateChanged: true,
    })
  })

  it("notes an annual increment that is due first", () => {
    const result = additional({ lastIncrementDate: "2025-01-01" })
    expect(result.nextDueFrom).toBe("2026-01-01")
    expect(result.notes.join(" ")).toMatch(/sanction it separately/)
  })

  it("is at the rate of the last increment at the maximum, not a stagnation one", () => {
    const result = additional({ presentPay: 18940, years: 15 })
    expect(result).toMatchObject({ newPay: 19300, stagnationNumber: null })
    // The next annual increment is still the first stagnation increment.
    const next = ok({
      scaleCode: "PT3",
      presentPay: 19300,
      lastIncrementDate: "2026-06-01",
      additionalAboveMax: 1,
    })
    expect(next).toMatchObject({ stagnationNumber: 1, newPay: 19660 })
  })

  it("is still given after the three stagnation increments", () => {
    expect(additional({ presentPay: 20020, years: 22 }).newPay).toBe(20380)
    expect(
      errorCode({
        scaleCode: "PT3",
        presentPay: 20380,
        lastIncrementDate: "2026-06-01",
        additionalAboveMax: 1,
      })
    ).toBe("no-more-increments")
    expect(
      additionalError({ presentPay: 20380 + 3 * 360, additionalAboveMax: 4 })
    ).toBe("no-more-increments")
  })

  it("leaves additional increments out of the stagnation count", () => {
    const result = ok({
      scaleCode: "PT3",
      presentPay: 19660,
      lastIncrementDate: "2025-06-01",
      additionalAboveMax: 1,
    })
    expect(result).toMatchObject({ stagnationNumber: 2, newPay: 20020 })
    expect(result.nextDueFrom).toBe("2028-06-01")
  })

  it("asks how many additional increments when the pay is above three stagnation", () => {
    const result = calculateIncrement({
      scaleCode: "PT3",
      presentPay: 20380,
      lastIncrementDate: "2025-06-01",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toMatch(/additional increments/)
  })

  it("is for part-time scales only", () => {
    expect(additionalError({ scaleCode: "S7", presentPay: 31100 })).toBe(
      "not-part-time"
    )
    expect(
      errorCode({ ...base, presentPay: 50200, additionalAboveMax: 1 })
    ).toBe("not-part-time")
  })

  it("rejects bad input", () => {
    expect(additionalError({ years: 10 })).toBe("bad-years")
    expect(additionalError({ serviceFrom: "" })).toBe("bad-service-date")
    expect(additionalError({ lastIncrementDate: "" })).toBe("bad-date")
    expect(additionalError({ presentPay: 18940, additionalAboveMax: 1 })).toBe(
      "bad-additional"
    )
  })
})

describe("problems", () => {
  it("rejects pay that is not a stage", () => {
    const result = calculateIncrement({ ...base, presentPay: 23500 })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.code).toBe("not-a-stage")
      expect(result.message).toContain("23,000")
      expect(result.message).toContain("23,700")
    }
    expect(errorCode({ ...base, presentPay: 50700 })).toBe("not-a-stage")
  })

  it("rejects pay below the scale", () => {
    expect(errorCode({ ...base, scaleCode: "S2", presentPay: 23000 })).toBe(
      "below-scale"
    )
  })

  it("rejects bad input", () => {
    expect(errorCode({ ...base, scaleCode: "S99", presentPay: 23000 })).toBe(
      "unknown-scale"
    )
    expect(errorCode({ ...base, presentPay: 23000.5 })).toBe("bad-pay")
    expect(
      errorCode({ ...base, presentPay: 23000, lastIncrementDate: "2025-02-30" })
    ).toBe("bad-date")
    expect(
      errorCode({ ...base, presentPay: 23000, nonQualifyingDays: -1 })
    ).toBe("bad-days")
  })
})

describe("bars", () => {
  it("flags the increment for a decision but still works it out", () => {
    const result = ok({ ...base, presentPay: 23000, bar: "probation" })
    expect(result.needsDecision).toBe(true)
    expect(result.newPay).toBe(23700)
    expect(result.notes.join(" ")).toMatch(/Probation/)
  })
})

describe("isValidPay", () => {
  it("accepts stages and stagnation pay, nothing else", () => {
    expect(isValidPay("S1", 23000)).toBe(true)
    expect(isValidPay("S1", 50200)).toBe(true)
    expect(isValidPay("S1", 56200)).toBe(true)
    expect(isValidPay("S1", 57400)).toBe(false)
    expect(isValidPay("S1", 23500)).toBe(false)
    expect(isValidPay("S2", 23000)).toBe(false)
    expect(isValidPay("S99", 23000)).toBe(false)
    // Part-time: three stagnation and four additional increments at most.
    expect(isValidPay("PT3", 18940 + 7 * 360)).toBe(true)
    expect(isValidPay("PT3", 18940 + 8 * 360)).toBe(false)
  })
})
