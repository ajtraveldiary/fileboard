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
 *   Part-time contingent scales allow three: two annual, the third two
 *   years after the second.
 * - Part-time contingent employees also get one additional increment on
 *   completing 8, 15, 22 and 27 years of qualifying service (para 32(4) and
 *   Annexure VII item xii). It is drawn from the day the years are complete
 *   and does not move the annual increment date. At the maximum it is at the
 *   rate of the last increment and is not one of the three stagnation
 *   increments.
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
  /**
   * Part-time scales: how many additional increments (8, 15, 22, 27 years)
   * make up part of the pay above the maximum. They are not stagnation
   * increments, so they are left out when counting those.
   */
  additionalAboveMax?: number
}

/** Years of qualifying service that earn a part-time additional increment. */
export const additionalIncrementYears = [8, 15, 22, 27] as const

export type AdditionalIncrementYears = (typeof additionalIncrementYears)[number]

export interface AdditionalIncrementInput {
  scaleCode: string
  presentPay: number
  /** The day qualifying service began. */
  serviceFrom: string
  years: number
  /** Days in the whole service that do not count. */
  nonQualifyingDays?: number
  /** Date the last annual increment was drawn from; it does not change. */
  lastIncrementDate: string
  additionalAboveMax?: number
  bar?: IncrementBar
}

export interface IncrementResult {
  ok: true
  /** "additional": a part-time additional increment for years of service. */
  kind: "regular" | "stagnation" | "additional"
  /** 1 to 5 (1 to 3 part-time) for a stagnation increment, else null. */
  stagnationNumber: number | null
  /** Stagnation increments the scale allows: 5, or 3 part-time. */
  maxStagnation: number
  amount: number
  newPay: number
  /** The day the qualifying service is completed. */
  dueOn: string
  /** First of the month of `dueOn`: the increment is drawn from this date. */
  effectiveFrom: string
  /**
   * Set when non-qualifying days moved the increment into a later month (or,
   * for an additional increment, to a later day).
   */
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
  | "not-part-time"
  | "bad-years"
  | "bad-service-date"
  | "bad-additional"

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
  revision: PayRevision,
  additionalAboveMax = 0
): Step | IncrementError {
  const { stages, max, name } = scale

  if (pay < stages[0]) {
    return fail(
      "below-scale",
      `${rs(pay)} is below the minimum of ${name} (${rs(stages[0])}).`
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
      `${rs(pay)} is not a stage of ${name}. The nearest stages are ${rs(below ?? stages[0])} and ${rs(above ?? max)}.`
    )
  }

  // At or above the maximum: stagnation increments.
  const rate = lastIncrementAmount(scale)
  const above = pay - max
  if (above % rate !== 0) {
    return fail(
      "not-a-stage",
      `${rs(pay)} is above the maximum of ${name} (${rs(max)}) but is not the maximum plus whole stagnation increments of ${rs(rate)}.`
    )
  }

  const drawn = above / rate - additionalAboveMax
  if (drawn < 0) {
    return fail(
      "bad-additional",
      `${rs(pay)} is only ${above / rate} increment${above === rate ? "" : "s"} above the maximum of ${name}, fewer than the ${additionalAboveMax} additional increments entered.`
    )
  }
  if (drawn >= scale.maxStagnation) {
    return fail(
      "no-more-increments",
      scale.partTime
        ? `All ${scale.maxStagnation} stagnation increments of ${scale.name} have been drawn. If additional increments (8, 15, 22, 27 years) are part of the pay above the maximum, enter how many.`
        : `All ${scale.maxStagnation} stagnation increments of ${scale.name} have been drawn.`
    )
  }

  const newPay = pay + rate
  const ceiling = payCeiling(revision)
  if (!scale.partTime && newPay > ceiling) {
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
    years: stagnationNumber === scale.maxStagnation ? 2 : 1,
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

  const additionalAboveMax = input.additionalAboveMax ?? 0
  const additionalProblem = checkAdditionalAboveMax(scale, additionalAboveMax)
  if (additionalProblem) return additionalProblem

  const step = nextStep(scale, input.presentPay, revision, additionalAboveMax)
  if ("code" in step) return step

  const anniversary = addYears(input.lastIncrementDate, step.years)
  const dueOn = addDays(anniversary, nonQualifyingDays)
  const effectiveFrom = firstOfMonth(dueOn)
  const dateChanged = !sameMonth(anniversary, dueOn)

  const notes: string[] = []
  if (step.kind === "stagnation") {
    notes.push(
      `This is the ${ordinals[step.stagnationNumber! - 1]} stagnation increment, at ${rs(step.newPay - input.presentPay)}, the last increment of ${scale.name}.`
    )
    if (step.years === 2) {
      const n = step.stagnationNumber!
      notes.push(
        `The ${ordinals[n - 1]} stagnation increment falls due two years after the ${ordinals[n - 2]}.`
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

  const following = nextStep(scale, step.newPay, revision, additionalAboveMax)
  let nextDueFrom: string | null = null
  if ("newPay" in following) {
    nextDueFrom = addYears(effectiveFrom, following.years)
    if (following.kind === "stagnation" && following.stagnationNumber === 1) {
      notes.push(
        `The new pay is the maximum of ${scale.name}; the next increment will be a stagnation increment.`
      )
    }
  } else {
    notes.push(`No further increment after this one: ${following.message}`)
  }

  return {
    ok: true,
    kind: step.kind,
    stagnationNumber: step.stagnationNumber,
    maxStagnation: scale.maxStagnation,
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

/** Additional increments above the maximum: none on a full-time scale. */
function checkAdditionalAboveMax(
  scale: PayScale,
  count: number
): IncrementError | null {
  if (count === 0) return null
  if (!scale.partTime) {
    return fail(
      "not-part-time",
      "Additional increments for years of service are for part-time contingent scales only."
    )
  }
  if (
    !Number.isInteger(count) ||
    count < 0 ||
    count > additionalIncrementYears.length
  ) {
    return fail(
      "bad-additional",
      `Additional increments above the maximum must be 0 to ${additionalIncrementYears.length}.`
    )
  }
  return null
}

/**
 * The additional increment of a part-time contingent employee on completing
 * `years` (8, 15, 22 or 27) of qualifying service: one increment, drawn from
 * the day the years are complete, with the annual increment date unchanged.
 */
export function calculateAdditionalIncrement(
  input: AdditionalIncrementInput,
  revision: PayRevision = currentPayRevision
): IncrementResult | IncrementError {
  const scale = getScale(input.scaleCode, revision)
  if (!scale) {
    return fail(
      "unknown-scale",
      `There is no scale ${input.scaleCode} in the ${revision.name}.`
    )
  }
  if (!scale.partTime) {
    return fail(
      "not-part-time",
      `${scale.name} is not a part-time contingent scale: the additional increment for years of service is for part-time contingent employees only.`
    )
  }
  if (!Number.isInteger(input.presentPay) || input.presentPay <= 0) {
    return fail("bad-pay", "Present pay must be a whole number of rupees.")
  }
  if (!additionalIncrementYears.some((years) => years === input.years)) {
    return fail(
      "bad-years",
      "Pick 8, 15, 22 or 27 years of qualifying service."
    )
  }
  if (!isIsoDate(input.serviceFrom)) {
    return fail("bad-service-date", "Enter the date qualifying service began.")
  }
  if (!isIsoDate(input.lastIncrementDate)) {
    return fail("bad-date", "Enter the date of the last annual increment.")
  }
  const nonQualifyingDays = input.nonQualifyingDays ?? 0
  if (!Number.isInteger(nonQualifyingDays) || nonQualifyingDays < 0) {
    return fail(
      "bad-days",
      "Non-qualifying days must be zero or a whole number."
    )
  }
  const additionalAboveMax = input.additionalAboveMax ?? 0
  const additionalProblem = checkAdditionalAboveMax(scale, additionalAboveMax)
  if (additionalProblem) return additionalProblem

  const { presentPay } = input
  const { max, name } = scale
  const rate = lastIncrementAmount(scale)
  const notes: string[] = [
    `Additional increment on completing ${input.years} years of qualifying service (para 32(4), ${revision.name}). It does not change the date of the annual increment.`,
  ]

  let newPay: number
  let aboveMaxAfter = additionalAboveMax
  if (presentPay < max) {
    // Same checks as an annual increment: a stage of the scale.
    const step = nextStep(scale, presentPay, revision)
    if ("code" in step) return step
    newPay = step.newPay
  } else {
    // At the maximum: at the rate of the last increment, not counted among
    // the stagnation increments.
    const above = presentPay - max
    const drawn = above / rate - additionalAboveMax
    if (above % rate !== 0) {
      return fail(
        "not-a-stage",
        `${rs(presentPay)} is above the maximum of ${name} (${rs(max)}) but is not the maximum plus whole increments of ${rs(rate)}.`
      )
    }
    if (drawn < 0) {
      return fail(
        "bad-additional",
        `${rs(presentPay)} is only ${above / rate} increment${above === rate ? "" : "s"} above the maximum of ${name}, fewer than the ${additionalAboveMax} additional increments entered.`
      )
    }
    if (drawn > scale.maxStagnation) {
      return fail(
        "not-a-stage",
        `${rs(presentPay)} is more than ${scale.maxStagnation} stagnation increments above the maximum of ${name}. Enter how many additional increments are part of it.`
      )
    }
    if (additionalAboveMax >= additionalIncrementYears.length) {
      return fail(
        "no-more-increments",
        `All ${additionalIncrementYears.length} additional increments have been drawn.`
      )
    }
    newPay = presentPay + rate
    aboveMaxAfter = additionalAboveMax + 1
    notes.push(
      `The pay is at or above the maximum of ${name}, so the increment is ${rs(rate)}, the last increment of the scale. It is not one of the ${scale.maxStagnation} stagnation increments.`
    )
  }

  const anniversary = addYears(input.serviceFrom, input.years)
  const dueOn = addDays(anniversary, nonQualifyingDays)
  if (nonQualifyingDays > 0) {
    notes.push(
      `${nonQualifyingDays} non-qualifying days move the date from ${formatDate(anniversary)} to ${formatDate(dueOn)}.`
    )
  }

  const bar = input.bar ?? "none"
  if (bar !== "none") notes.push(barNotes[bar])

  // The annual increment keeps its date, from the new pay.
  const following = nextStep(scale, newPay, revision, aboveMaxAfter)
  let nextDueFrom: string | null = null
  if ("newPay" in following) {
    nextDueFrom = addYears(input.lastIncrementDate, following.years)
    if (nextDueFrom <= dueOn) {
      notes.push(
        `The annual increment from ${formatDate(nextDueFrom)} is due on or before this date; sanction it separately, from the new pay.`
      )
    }
  } else {
    notes.push(`No further annual increment: ${following.message}`)
  }

  return {
    ok: true,
    kind: "additional",
    stagnationNumber: null,
    maxStagnation: scale.maxStagnation,
    amount: newPay - presentPay,
    newPay,
    dueOn,
    effectiveFrom: dueOn,
    dateChanged: nonQualifyingDays > 0,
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
  // Part-time pay above the maximum may also hold additional increments.
  const most = scale.partTime
    ? scale.maxStagnation + additionalIncrementYears.length
    : scale.maxStagnation
  return (
    Number.isInteger(drawn) &&
    drawn > 0 &&
    drawn <= most &&
    (scale.partTime || pay <= payCeiling(revision))
  )
}
