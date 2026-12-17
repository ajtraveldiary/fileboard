/**
 * Annual increment engine (Kerala Service Rules Part I, 11th Pay Revision).
 *
 * Rules applied:
 * - An increment falls due after 12 months of service that counts for
 *   increment. Non-qualifying periods (e.g. LWA that does not count) push
 *   the due date back day for day.
 * - The increment is drawn from the first day of the month in which it
 *   falls due. That date becomes the new increment date.
 * - Below the maximum of the scale, the increment is the next stage.
 * - At the maximum, stagnation increments follow at the rate of the last
 *   increment of the scale: at most five, four annual and the fifth two
 *   years after the fourth, and never above the master scale maximum.
 * - Probation, tests and penalties can bar an increment. The engine flags
 *   them for the clerk to decide; it does not decide them.
 */

import {
  addDays,
  addYears,
  firstOfMonth,
  formatDate,
  isIsoDate,
  sameMonth,
} from "@/lib/dates"
import {
  currentPayRevision,
  formatRupees,
  getScale,
  lastIncrementAmount,
  parseStages,
  type PayRevision,
  type PayScale,
} from "@/lib/pay-scales"

export const maxStagnationIncrements = 5

export type IncrementBar = "none" | "probation" | "test" | "penalty"

export const incrementBars: { value: IncrementBar; label: string }[] = [
  { value: "none", label: "None" },
  { value: "probation", label: "Probation not yet declared" },
  { value: "test", label: "Required test not passed" },
  { value: "penalty", label: "Penalty withholding increment" },
]

export interface IncrementInput {
  scaleCode: string
  presentPay: number
  /** Date the last increment was drawn from, or of joining or promotion. */
  lastIncrementDate: string
  /** Days in the year that do not count for increment. */
  nonQualifyingDays?: number
  bar?: IncrementBar
}

export interface IncrementResult {
  ok: true
  kind: "regular" | "stagnation"
  /** 1 to 5 for a stagnation increment, otherwise null. */
  stagnationNumber: number | null
  amount: number
  newPay: number
  /** The day the qualifying service is completed. */
  dueOn: string
  /** First of the month of `dueOn`: the increment is drawn from this date. */
  effectiveFrom: string
  /** Set when non-qualifying days moved the increment into a later month. */
  dateChanged: boolean
  /** The increment after this one, if the next year counts in full. */
  nextDueFrom: string | null
  /** Probation, test or penalty: the clerk must decide before sanctioning. */
  needsDecision: boolean
  notes: string[]
}

export type IncrementErrorCode =
  | "unknown-scale"
  | "bad-pay"
  | "below-scale"
  | "not-a-stage"
  | "no-more-increments"
  | "bad-date"
  | "bad-days"

export interface IncrementError {
  ok: false
  code: IncrementErrorCode
  message: string
}

const barNotes: Record<Exclude<IncrementBar, "none">, string> = {
  probation:
    "Probation is not yet declared. An increment that depends on the declaration of probation is drawn only from the date probation is completed. Decide before sanctioning.",
  test: "A test required for this increment has not been passed. Decide whether the increment is barred before sanctioning.",
  penalty:
    "A penalty withholding increments is in force. Check its period before sanctioning.",
}

interface Step {
  kind: IncrementResult["kind"]
  stagnationNumber: number | null
  newPay: number
  /** Years of qualifying service this increment needs. */
  years: number
}

function fail(code: IncrementErrorCode, message: string): IncrementError {
  return { ok: false, code, message }
}

function rs(amount: number) {
  return `Rs ${formatRupees(amount)}`
}

/** The master scale's top stage: no pay may go above it. */
function payCeiling(revision: PayRevision) {
  const master = parseStages(revision.masterScale)
  return master[master.length - 1]
}

/** The increment that follows `pay`, or an error saying why there is none. */
function nextStep(
  scale: PayScale,
  pay: number,
  revision: PayRevision
): Step | IncrementError {
  const { stages, code, max } = scale

  if (pay < stages[0]) {
    return fail(
      "below-scale",
      `${rs(pay)} is below the minimum of ${code} (${rs(stages[0])}).`
    )
  }

  const index = stages.indexOf(pay)
  if (index !== -1 && index < stages.length - 1) {
    return {
      kind: "regular",
      stagnationNumber: null,
      newPay: stages[index + 1],
      years: 1,
    }
  }

  if (index === -1 && pay < max) {
    const below = stages.filter((stage) => stage < pay).at(-1)
    const above = stages.find((stage) => stage > pay)
    return fail(
      "not-a-stage",
      `${rs(pay)} is not a stage of ${code}. The nearest stages are ${rs(below ?? stages[0])} and ${rs(above ?? max)}.`
    )
  }

  // At or above the maximum: stagnation increments.
  const rate = lastIncrementAmount(scale)
  const above = pay - max
  if (above % rate !== 0) {
    return fail(
      "not-a-stage",
      `${rs(pay)} is above the maximum of ${code} (${rs(max)}) but is not the maximum plus whole stagnation increments of ${rs(rate)}.`
    )
  }

  const drawn = above / rate
  if (drawn >= maxStagnationIncrements) {
    return fail(
      "no-more-increments",
      `All ${maxStagnationIncrements} stagnation increments of ${code} have been drawn.`
    )
  }

  const newPay = pay + rate
  const ceiling = payCeiling(revision)
  if (newPay > ceiling) {
    return fail(
      "no-more-increments",
      `A further increment would take pay above ${rs(ceiling)}, the maximum of the master scale.`
    )
  }

  const stagnationNumber = drawn + 1
  return {
    kind: "stagnation",
    stagnationNumber,
    newPay,
    years: stagnationNumber === maxStagnationIncrements ? 2 : 1,
  }
}

const ordinals = ["first", "second", "third", "fourth", "fifth"]

export function calculateIncrement(
  input: IncrementInput,
  revision: PayRevision = currentPayRevision
): IncrementResult | IncrementError {
  const scale = getScale(input.scaleCode, revision)
  if (!scale) {
    return fail(
      "unknown-scale",
      `There is no scale ${input.scaleCode} in the ${revision.name}.`
    )
  }
  if (!Number.isInteger(input.presentPay) || input.presentPay <= 0) {
    return fail("bad-pay", "Present pay must be a whole number of rupees.")
  }
  if (!isIsoDate(input.lastIncrementDate)) {
    return fail("bad-date", "Enter the date of the last increment.")
  }
  const nonQualifyingDays = input.nonQualifyingDays ?? 0
  if (!Number.isInteger(nonQualifyingDays) || nonQualifyingDays < 0) {
    return fail(
      "bad-days",
      "Non-qualifying days must be zero or a whole number."
    )
  }

  const step = nextStep(scale, input.presentPay, revision)
  if ("code" in step) return step

  const anniversary = addYears(input.lastIncrementDate, step.years)
  const dueOn = addDays(anniversary, nonQualifyingDays)
  const effectiveFrom = firstOfMonth(dueOn)
  const dateChanged = !sameMonth(anniversary, dueOn)

  const notes: string[] = []
  if (step.kind === "stagnation") {
    notes.push(
      `This is the ${ordinals[step.stagnationNumber! - 1]} stagnation increment, at ${rs(step.newPay - input.presentPay)}, the last increment of ${scale.code}.`
    )
    if (step.years === 2) {
      notes.push(
        "The fifth stagnation increment falls due two years after the fourth."
      )
    }
  }
  if (dueOn !== effectiveFrom) {
    notes.push(
      `Falls due on ${formatDate(dueOn)}; drawn from ${formatDate(effectiveFrom)}, the first day of that month.`
    )
  }
  if (nonQualifyingDays > 0) {
    notes.push(
      dateChanged
        ? `${nonQualifyingDays} non-qualifying days move the increment date from ${formatDate(firstOfMonth(anniversary))} to ${formatDate(effectiveFrom)}. Later increments follow the new date.`
        : `${nonQualifyingDays} non-qualifying days end within the same month, so the increment date does not change.`
    )
  }

  const bar = input.bar ?? "none"
  if (bar !== "none") notes.push(barNotes[bar])

  const following = nextStep(scale, step.newPay, revision)
  let nextDueFrom: string | null = null
  if ("newPay" in following) {
    nextDueFrom = addYears(effectiveFrom, following.years)
    if (following.kind === "stagnation" && following.stagnationNumber === 1) {
      notes.push(
        `The new pay is the maximum of ${scale.code}; the next increment will be a stagnation increment.`
      )
    }
  } else {
    notes.push(`No further increment after this one: ${following.message}`)
  }

  return {
    ok: true,
    kind: step.kind,
    stagnationNumber: step.stagnationNumber,
    amount: step.newPay - input.presentPay,
    newPay: step.newPay,
    dueOn,
    effectiveFrom,
    dateChanged,
    nextDueFrom,
    needsDecision: bar !== "none",
    notes,
  }
}

/** True when `pay` can be the present pay of an employee on `scaleCode`. */
export function isValidPay(
  scaleCode: string,
  pay: number,
  revision = currentPayRevision
) {
  const scale = getScale(scaleCode, revision)
  if (!scale) return false
  const { stages, max } = scale
  if (stages.includes(pay)) return true
  const rate = lastIncrementAmount(scale)
  const drawn = (pay - max) / rate
  return (
    Number.isInteger(drawn) &&
    drawn > 0 &&
    drawn <= maxStagnationIncrements &&
    pay <= payCeiling(revision)
  )
}
