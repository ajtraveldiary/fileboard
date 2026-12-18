/**
 * Annual increment proceedings: what the order form collects, the figures
 * worked out for each employee, the checks before saving, and saving the
 * order with the employee details it collected written back to the list.
 */

import {
  addYears,
  formatDate,
  isIsoDate,
  lastOfMonth,
  todayIso,
} from "@/lib/dates"
import {
  db,
  type BilingualText,
  type DocumentLanguage,
  type Employee,
  type Gender,
  type Office,
  type Officer,
  type OfficeProfile,
  type SavedDocument,
} from "@/lib/db"
import { normalizePen, payProblem, nextIncrement } from "@/lib/employees"
import {
  additionalIncrementYears,
  calculateAdditionalIncrement,
  calculateIncrement,
  isValidPay,
  type IncrementBar,
  type IncrementError,
  type IncrementErrorCode,
  type IncrementResult,
} from "@/lib/increment"
import {
  emptyOfficeForm,
  emptyOfficerForm,
  findOffice,
  findOfficer,
  formatFileNumber,
  getOfficeProfile,
  saveOffice,
  saveOfficer,
  toOfficeForm,
  toOfficerForm,
  type OfficeForm,
  type OfficerForm,
} from "@/lib/office-profile"
import { currentPayRevision, getScale } from "@/lib/pay-scales"

export const incrementOrderType = "annual-increment"

/** What the year of service for the increment is counted from. */
export type CountedFrom =
  "increment" | "joining" | "promotion" | "refixation" | "higherGrade"

export const countedFromOptions: {
  value: CountedFrom
  label: string
  /** The label of the date input. */
  dateLabel: string
}[] = [
  { value: "increment", label: "Last increment", dateLabel: "Last increment" },
  {
    value: "joining",
    label: "Joining service (first increment)",
    dateLabel: "Date of joining",
  },
  {
    value: "promotion",
    label: "Promotion (pay fixed under Rule 28A)",
    dateLabel: "Date of promotion",
  },
  {
    value: "refixation",
    label: "Re-fixation of pay (Rule 28A option)",
    dateLabel: "Date of re-fixation",
  },
  {
    value: "higherGrade",
    label: "Time Bound Higher Grade (Annexure VI)",
    dateLabel: "Last increment in the lower scale",
  },
]

/** Rows whose pay was fixed by an order cited in the "Read" list. */
export function citesBasisOrder(countedFrom: CountedFrom) {
  return (
    countedFrom === "promotion" ||
    countedFrom === "refixation" ||
    countedFrom === "higherGrade"
  )
}

/**
 * Which increment a row sanctions: the annual one, or for a part-time
 * contingent employee the additional one for 8, 15, 22 or 27 years of
 * qualifying service.
 */
export type IncrementKind = "annual" | "additional"

export const incrementKindOptions: { value: IncrementKind; label: string }[] = [
  { value: "annual", label: "Annual increment" },
  {
    value: "additional",
    label: "Additional increment (8, 15, 22, 27 years)",
  },
]

/** Whether the employee is on leave on the date of increment. */
export type LeaveOnDue = "none" | "leave" | "lwa"

export const leaveOnDueOptions: { value: LeaveOnDue; label: string }[] = [
  { value: "none", label: "On duty" },
  { value: "leave", label: "On leave with leave salary" },
  { value: "lwa", label: "On leave without allowances" },
]

/** One employee of the order. Numbers stay text until saved. */
export interface IncrementRowForm {
  /** Id of the row within the order. */
  key: string
  /** The saved employee this row came from, or "" when typed in. */
  employeeId: string
  pen: string
  name: BilingualText
  designation: BilingualText
  gender: Gender | ""
  scaleCode: string
  presentPay: string
  /** What `lastIncrementDate` is the date of. */
  countedFrom: CountedFrom
  /**
   * Date the last increment was drawn from, or of joining or promotion. For a
   * Time Bound Higher Grade, the last increment in the lower scale.
   */
  lastIncrementDate: string
  /**
   * The order that fixed or re-fixed the pay, for promotion, re-fixation and
   * higher grade rows; printed in the "Read" list. Optional.
   */
  basisOrder: string
  /** Time Bound Higher Grade: the date the grade took effect. */
  higherGradeDate: string
  /**
   * Time Bound Higher Grade: fixation gave more than two increments, so the
   * next increment comes one year after the grade, not on the date it would
   * have come in the lower scale (Annexure VI para 14).
   */
  higherGradeOneYear: boolean
  nonQualifyingDays: string
  /**
   * "additional" only counts on a part-time contingent scale; on any other
   * scale the row is an annual increment.
   */
  kind: IncrementKind
  /** Additional increment: the day qualifying service began. */
  serviceFrom: string
  /** Additional increment: "8", "15", "22" or "27"; "" until picked. */
  serviceYears: string
  /**
   * Part-time scales: how many additional increments are part of the pay
   * above the maximum (they are not stagnation increments). "" is none.
   */
  additionalAboveMax: string
  /** On leave on the date of increment. */
  leave: LeaveOnDue
  bar: IncrementBar
  /** The clerk has decided the increment is allowed in spite of `bar`. */
  barCleared: boolean
  /** The clerk's own figures in place of the worked-out ones; "" uses those. */
  newPayOverride: string
  effectiveFromOverride: string
  nextDueOverride: string
  /**
   * Typed in and not in the employee list: add them to it when the order is
   * saved. Off unless the clerk ticks it.
   */
  addToList: boolean
}

export type RowField = keyof Omit<
  IncrementRowForm,
  "key" | "employeeId" | "addToList"
>

export type RowErrors = Partial<Record<RowField, string>>

export interface IncrementOrderForm {
  language: DocumentLanguage
  /**
   * The saved office last picked, or "". Its file number pattern applies
   * while `office` still has its name.
   */
  officeId: string
  /**
   * The office the order is issued from, kept with the order: picked from
   * the office profile or typed in. A typed office has no file number
   * pattern, so `fileNo` is then the whole file number.
   */
  office: OfficeForm
  /** The saved officer last picked, or "". */
  officerId: string
  /** The officer who signs the order, kept with the order. */
  officer: OfficerForm
  /** Add the typed office to the office profile when the order is saved. */
  officeToProfile: boolean
  /** Add the typed officer to the office profile when the order is saved. */
  officerToProfile: boolean
  /**
   * Fills `{no}` of the office's file number pattern; with no pattern, the
   * whole file number ("A1-1234/2026/DMO").
   */
  fileNo: string
  /** Fills `{year}`. */
  fileYear: string
  orderDate: string
  subject: string
  /** The "Read" list, in the order's language. */
  references: string[]
  /** The "Copy to" list, in the order's language. */
  copyTo: string[]
  rows: IncrementRowForm[]
}

/** The order's fields a problem can be marked on. */
export type OrderField =
  | keyof Omit<
      IncrementOrderForm,
      | "language"
      | "officeId"
      | "office"
      | "officerId"
      | "officer"
      | "officeToProfile"
      | "officerToProfile"
    >
  | "officeName"
  | "officePlace"
  | "officerName"
  | "officerDesignation"

export interface OrderErrors {
  order: Partial<Record<OrderField, string>>
  /** By row key; rows with no problems are left out. */
  rows: Record<string, RowErrors>
}

// ---------------------------------------------------------------------------
// Defaults.

export const defaultSubject: Record<DocumentLanguage, string> = {
  en: "Establishment – Sanction of annual increment – Orders issued",
  ml: "സ്ഥാപനം – വാർഷിക ഇൻക്രിമെന്റ് അനുവദിക്കുന്നത് – ഉത്തരവ് പുറപ്പെടുവിക്കുന്നു",
}

/** The pay revision order, cited first in the "Read" list. */
const payRevisionOrder: Record<DocumentLanguage, string> = {
  en: currentPayRevision.order,
  ml: "സ.ഉ.(പി) നം.27/2021/ധന. തീയതി 10.02.2021",
}

export function defaultReferences(language: DocumentLanguage) {
  return [payRevisionOrder[language]]
}

/** The office profile's "Copy to" lines in `language`. */
export function profileCopyTo(
  profile: OfficeProfile | null,
  language: DocumentLanguage
) {
  return (profile?.copyTo ?? [])
    .map((entry) => entry[language].trim())
    .filter(Boolean)
}

/** An office picked from the office profile, copied into the order. */
export function pickedOffice(office: Office) {
  return { officeId: office.id, office: toOfficeForm(office) }
}

/** An officer picked from the office profile, copied into the order. */
export function pickedOfficer(officer: Officer) {
  return { officerId: officer.id, officer: toOfficerForm(officer) }
}

/**
 * The order's office after its name in the order's language is typed. The
 * office last picked stays remembered: while the name is still that office's
 * own (or it has none in this language), its file number pattern applies.
 * Any other name is an office typed in for this order, with no pattern, so a
 * typo fixed back brings the pattern back.
 */
export function typedOfficeName(
  form: IncrementOrderForm,
  profile: OfficeProfile | null,
  name: string
): Pick<IncrementOrderForm, "office"> {
  const lang = form.language
  const saved = profile?.offices.find((item) => item.id === form.officeId)
  const savedName = saved?.name[lang].trim() ?? ""
  const same = saved && (!savedName || savedName === name.trim())
  return {
    office: {
      ...form.office,
      name: { ...form.office.name, [lang]: name },
      fileNumberPattern: same ? saved.fileNumberPattern : "",
    },
  }
}

/**
 * Whether the order's office is not in the office profile: no saved office
 * has its name in the order's language. False while the name is empty.
 */
export function isNewOffice(
  form: IncrementOrderForm,
  profile: OfficeProfile | null
) {
  const name = form.office.name[form.language].trim()
  return (
    name !== "" &&
    !(profile?.offices ?? []).some(
      (office) => office.name[form.language].trim() === name
    )
  )
}

/** Whether the order's officer is not in the office profile, by name. */
export function isNewOfficer(
  form: IncrementOrderForm,
  profile: OfficeProfile | null
) {
  const name = form.officer.name[form.language].trim()
  return (
    name !== "" &&
    !(profile?.officers ?? []).some(
      (officer) => officer.name[form.language].trim() === name
    )
  )
}

/**
 * A new order after "Start over": blank, but with the office, the officer,
 * the language and the "Copy to" lines of `form`, which stay the same from
 * order to order.
 */
export function startOverOrder(
  form: IncrementOrderForm,
  today = todayIso()
): IncrementOrderForm {
  return {
    ...newIncrementOrder(null, form.language, today),
    officeId: form.officeId,
    office: form.office,
    officerId: form.officerId,
    officer: form.officer,
    copyTo: form.copyTo,
  }
}

/** The profile's office and officer `ids` point to (else its defaults). */
function profileOfficeAndOfficer(
  profile: OfficeProfile | null,
  ids: { officeId?: string; officerId?: string } = {}
) {
  const office = profile && findOffice(profile, ids.officeId)
  const officer = profile && findOfficer(profile, ids.officerId)
  return {
    ...(office
      ? pickedOffice(office)
      : { officeId: "", office: emptyOfficeForm() }),
    ...(officer
      ? pickedOfficer(officer)
      : { officerId: "", officer: emptyOfficerForm() }),
  }
}

export function newIncrementOrder(
  profile: OfficeProfile | null,
  language: DocumentLanguage = "en",
  today = todayIso()
): IncrementOrderForm {
  return {
    language,
    ...profileOfficeAndOfficer(profile),
    officeToProfile: false,
    officerToProfile: false,
    fileNo: "",
    fileYear: today.slice(0, 4),
    orderDate: today,
    subject: defaultSubject[language],
    references: defaultReferences(language),
    copyTo: profileCopyTo(profile, language),
    rows: [],
  }
}

const sameLines = (a: string[], b: string[]) =>
  a.length === b.length && a.every((line, index) => line === b[index])

/**
 * Switches the order's language. The subject, "Read" and "Copy to" lists
 * follow along while they are still the defaults; text the clerk changed
 * is kept.
 */
export function switchLanguage(
  form: IncrementOrderForm,
  profile: OfficeProfile | null,
  language: DocumentLanguage
): IncrementOrderForm {
  const from = form.language
  if (from === language) return form
  return {
    ...form,
    language,
    subject:
      form.subject === defaultSubject[from]
        ? defaultSubject[language]
        : form.subject,
    references: sameLines(form.references, defaultReferences(from))
      ? defaultReferences(language)
      : form.references,
    copyTo: sameLines(form.copyTo, profileCopyTo(profile, from))
      ? profileCopyTo(profile, language)
      : form.copyTo,
  }
}

/**
 * A saved order's form, with anything missing filled from the defaults.
 * Orders saved before they kept their own office and officer get them from
 * `profile`, by the ids they saved.
 */
export function toIncrementOrderForm(
  data: unknown,
  profile: OfficeProfile | null = null
): IncrementOrderForm {
  const saved = (data ?? {}) as Partial<IncrementOrderForm>
  const fromProfile = profileOfficeAndOfficer(profile, saved)
  return {
    ...newIncrementOrder(null, saved.language ?? "en"),
    ...saved,
    ...(!saved.office && {
      officeId: fromProfile.officeId,
      office: fromProfile.office,
    }),
    ...(!saved.officer && {
      officerId: fromProfile.officerId,
      officer: fromProfile.officer,
    }),
    rows: (saved.rows ?? []).map((row) => ({ ...emptyRow(), ...row })),
  }
}

// ---------------------------------------------------------------------------
// Rows.

export function emptyRow(): IncrementRowForm {
  return {
    key: crypto.randomUUID(),
    employeeId: "",
    pen: "",
    name: { en: "", ml: "" },
    designation: { en: "", ml: "" },
    gender: "",
    scaleCode: "",
    presentPay: "",
    countedFrom: "increment",
    lastIncrementDate: "",
    basisOrder: "",
    higherGradeDate: "",
    higherGradeOneYear: false,
    nonQualifyingDays: "",
    kind: "annual",
    serviceFrom: "",
    serviceYears: "",
    additionalAboveMax: "",
    leave: "none",
    bar: "none",
    barCleared: false,
    newPayOverride: "",
    effectiveFromOverride: "",
    nextDueOverride: "",
    addToList: false,
  }
}

export function rowFromEmployee(employee: Employee): IncrementRowForm {
  return {
    ...emptyRow(),
    employeeId: employee.id,
    pen: employee.pen,
    name: employee.name,
    designation: employee.designation,
    gender: employee.gender,
    scaleCode: employee.scaleCode,
    presentPay: employee.presentPay ? String(employee.presentPay) : "",
    lastIncrementDate: employee.lastIncrementDate,
  }
}

/**
 * Row `row` filled from a saved employee picked by PEN or name. It keeps its
 * place in the order; what was typed for the last employee is cleared.
 */
export function pickedEmployee(
  row: IncrementRowForm,
  employee: Employee
): IncrementRowForm {
  return { ...rowFromEmployee(employee), key: row.key }
}

/** The increment a row sanctions, after the clerk's overrides. */
export interface RowFigures {
  /** The engine's answer, or null while scale, pay or date is missing. */
  calculation: IncrementResult | IncrementError | null
  newPay: number | null
  /** Date the increment is drawn from; "" when not known. */
  effectiveFrom: string
  /** Date the next increment falls due; "" when there is none. */
  nextDueFrom: string
  /** True when the clerk changed any worked-out figure. */
  overridden: boolean
}

const wholeNumber = (text: string) => {
  const value = Number(text.trim())
  return text.trim() !== "" && Number.isInteger(value) ? value : null
}

/** Whether the row is a part-time additional increment. */
export function isAdditional(row: IncrementRowForm) {
  return row.kind === "additional" && Boolean(getScale(row.scaleCode)?.partTime)
}

/** Whether the row's scale is part-time and its pay above the maximum. */
export function isAbovePartTimeMax(row: IncrementRowForm) {
  const scale = getScale(row.scaleCode)
  const pay = wholeNumber(row.presentPay)
  return Boolean(scale?.partTime && pay !== null && pay > scale.max)
}

/**
 * Whether a higher grade row counts its year from the grade itself: the
 * fixation gave more than two increments.
 */
function oneYearAfterGrade(row: IncrementRowForm) {
  return (
    !isAdditional(row) &&
    row.countedFrom === "higherGrade" &&
    row.higherGradeOneYear
  )
}

/**
 * The date the year of service is counted from: the last increment (or
 * joining, promotion, re-fixation), the last increment in the lower scale
 * for a higher grade, or the grade itself when its fixation gave more than
 * two increments.
 */
export function countedFromDate(row: IncrementRowForm) {
  return oneYearAfterGrade(row) ? row.higherGradeDate : row.lastIncrementDate
}

/**
 * Worked-out increments by row. Rows are never changed in place (each edit
 * makes a new row), so one worked out stays right for as long as its row
 * lives. The order form asks for each row's figures several times on every
 * keystroke: the table, the checks, the preview.
 */
const calculations = new WeakMap<
  IncrementRowForm,
  IncrementResult | IncrementError | null
>()

function rowCalculation(row: IncrementRowForm) {
  if (calculations.has(row)) return calculations.get(row)!
  const calculation = workOutRow(row)
  calculations.set(row, calculation)
  return calculation
}

function workOutRow(row: IncrementRowForm) {
  const presentPay = wholeNumber(row.presentPay)
  const from = countedFromDate(row)
  if (!row.scaleCode || presentPay === null || !from) {
    return null
  }
  const shared = {
    scaleCode: row.scaleCode,
    presentPay,
    lastIncrementDate: from,
    nonQualifyingDays: wholeNumber(row.nonQualifyingDays || "0") ?? -1,
    additionalAboveMax: isAbovePartTimeMax(row)
      ? (wholeNumber(row.additionalAboveMax || "0") ?? -1)
      : 0,
    bar: row.bar,
  }
  if (!isAdditional(row)) return calculateIncrement(shared)
  if (!row.serviceFrom || !row.serviceYears) return null
  return calculateAdditionalIncrement({
    ...shared,
    serviceFrom: row.serviceFrom,
    years: Number(row.serviceYears),
  })
}

/**
 * The day each additional increment's years of service are complete, from
 * `serviceFrom`, for the picker: [8, "2026-03-15"], ….
 */
export function additionalIncrementDates(serviceFrom: string) {
  if (!isIsoDate(serviceFrom)) return []
  return additionalIncrementYears.map(
    (years) => [years, addYears(serviceFrom, years)] as const
  )
}

/** Whole years between two ISO dates that fall on the same day of the year. */
function yearsBetween(from: string, to: string) {
  return Number(to.slice(0, 4)) - Number(from.slice(0, 4))
}

export function rowFigures(row: IncrementRowForm): RowFigures {
  const calculation = rowCalculation(row)
  const worked = calculation?.ok ? calculation : null

  const newPay = wholeNumber(row.newPayOverride) ?? worked?.newPay ?? null
  const effectiveFrom = row.effectiveFromOverride || worked?.effectiveFrom || ""

  // A changed increment date moves the next one with it, by the same gap
  // the engine worked out (one year, or two before a fifth stagnation). An
  // additional increment leaves the annual increment date where it is.
  let nextDueFrom = row.nextDueOverride
  if (!nextDueFrom && worked?.nextDueFrom) {
    nextDueFrom =
      worked.kind !== "additional" &&
      row.effectiveFromOverride &&
      isIsoDate(row.effectiveFromOverride)
        ? addYears(
            row.effectiveFromOverride,
            yearsBetween(worked.effectiveFrom, worked.nextDueFrom)
          )
        : worked.nextDueFrom
  }

  return {
    calculation,
    newPay,
    effectiveFrom,
    nextDueFrom,
    overridden: Boolean(
      row.newPayOverride || row.effectiveFromOverride || row.nextDueOverride
    ),
  }
}

const countedFromDateName: Record<CountedFrom, string> = {
  increment: "date of the last increment",
  joining: "date of joining",
  promotion: "date of promotion",
  refixation: "date of re-fixation of pay",
  higherGrade: "date of the last increment in the lower scale",
}

/**
 * Notes on the row's case beyond the engine's: what was counted from, and
 * leave on the date of increment (Rules 28A, 33 and 93, Part I KSR).
 */
export function caseNotes(row: IncrementRowForm): string[] {
  const notes: string[] = []
  if (isAdditional(row)) {
    // The year of the annual increment is not what is counted.
  } else if (row.countedFrom === "joining") {
    notes.push(
      "First increment: due one year after joining, drawn from the first day of that month."
    )
  } else if (row.countedFrom === "promotion") {
    notes.push(
      "After promotion, the next increment falls due one year from the date the pay was fixed in the higher post (Rule 28A, Part I KSR). If the pay was re-fixed on the date of increment in the lower post, pick “Re-fixation of pay” and enter that date."
    )
  } else if (row.countedFrom === "refixation") {
    notes.push(
      "The increment falls due one year from the date the pay was re-fixed under Rule 28A, Part I KSR."
    )
  } else if (row.countedFrom === "higherGrade") {
    notes.push(
      row.higherGradeOneYear
        ? "Time Bound Higher Grade whose fixation gave more than two increments: the next increment is drawn on completing one year in the grade scale (Annexure VI para 14, 11th Pay Revision)."
        : "Time Bound Higher Grade: the pay is fixed under Rule 28A with one notional increment, and the next increment in the grade scale is drawn on the date it would have been drawn in the lower scale (Annexure VI para 14, 11th Pay Revision). Pick the grade scale and the pay fixed in it."
    )
  }
  if (row.leave === "leave") {
    notes.push(
      "Leave other than LWA counts for increment (Rule 33(b), Part I KSR), and leave salary is the pay admissible on duty (Rule 93), so the increment is drawn from its date in the leave salary."
    )
  } else if (row.leave === "lwa") {
    notes.push(
      "No pay is drawn during LWA, so the increased pay is drawn from the date of rejoining duty. LWA on medical certificate, for studies under Rule 91A, or continuing maternity leave counts for increment; any other LWA does not: enter its days as non-qualifying days."
    )
  }
  return notes
}

/**
 * What is wrong with a higher grade row's date of grade, or null. The grade
 * comes after the last increment in the lower scale and before the next one
 * would have fallen due: one due on or before the grade is drawn first, in
 * the lower scale.
 */
function higherGradeProblem(row: IncrementRowForm): string | null {
  const grade = row.higherGradeDate
  if (!grade) return "Enter the date of the higher grade."
  if (!isIsoDate(grade)) return "Not a valid date."
  if (row.higherGradeOneYear || !isIsoDate(row.lastIncrementDate)) return null
  if (grade < row.lastIncrementDate) {
    return "The higher grade comes after the last increment in the lower scale."
  }
  const calculation = rowCalculation(row)
  if (calculation?.ok && grade >= calculation.dueOn) {
    return `The increment due on ${formatDate(calculation.dueOn)} in the lower scale comes first: enter it as the last increment, with the pay fixed in the grade scale.`
  }
  return null
}

/** Which field an engine error belongs to. */
const calculationField: Record<IncrementErrorCode, RowField> = {
  "unknown-scale": "scaleCode",
  "bad-pay": "presentPay",
  "below-scale": "presentPay",
  "not-a-stage": "presentPay",
  "no-more-increments": "presentPay",
  "bad-date": "lastIncrementDate",
  "bad-days": "nonQualifyingDays",
  "not-part-time": "scaleCode",
  "bad-years": "serviceYears",
  "bad-service-date": "serviceFrom",
  "bad-additional": "additionalAboveMax",
}

const penPattern = /^\d{6,7}$/

const languageName: Record<DocumentLanguage, string> = {
  en: "English",
  ml: "Malayalam",
}

/**
 * Problems with one row of an order in `language`, by field. `others` are
 * the order's other rows, to catch an employee added twice.
 */
export function validateRow(
  row: IncrementRowForm,
  language: DocumentLanguage,
  others: IncrementRowForm[] = []
): RowErrors {
  const errors: RowErrors = {}
  const inLanguage = languageName[language]

  const pen = normalizePen(row.pen)
  if (!pen) errors.pen = "Enter the PEN."
  else if (!penPattern.test(pen)) errors.pen = "A PEN is 6 or 7 digits."
  else if (
    others.some(
      (other) => other.key !== row.key && normalizePen(other.pen) === pen
    )
  ) {
    errors.pen = "This PEN is already in the order."
  }

  if (!row.name[language].trim()) {
    errors.name = `Enter the name in ${inLanguage}.`
  }
  if (!row.designation[language].trim()) {
    errors.designation = `Enter the designation in ${inLanguage}.`
  }
  if (!row.gender) errors.gender = "Pick male or female (Sri or Smt)."

  if (!getScale(row.scaleCode)) errors.scaleCode = "Pick the scale of pay."
  const pay = payProblem(row.scaleCode, row.presentPay)
  if (pay) errors.presentPay = pay
  const additional = isAdditional(row)
  const higherGrade = !additional && row.countedFrom === "higherGrade"
  if (oneYearAfterGrade(row)) {
    // The last increment in the lower scale is not needed.
  } else if (!row.lastIncrementDate) {
    errors.lastIncrementDate = additional
      ? "Enter the date of the last annual increment."
      : `Enter the ${countedFromDateName[row.countedFrom]}.`
  } else if (!isIsoDate(row.lastIncrementDate)) {
    errors.lastIncrementDate = "Not a valid date."
  }
  if (higherGrade) {
    const problem = higherGradeProblem(row)
    if (problem) errors.higherGradeDate = problem
  }
  const days = wholeNumber(row.nonQualifyingDays || "0")
  if (days === null || days < 0) {
    errors.nonQualifyingDays = "Enter zero or a whole number of days."
  }
  if (additional) {
    if (!row.serviceFrom) {
      errors.serviceFrom = "Enter the date qualifying service began."
    } else if (!isIsoDate(row.serviceFrom)) {
      errors.serviceFrom = "Not a valid date."
    }
    if (!row.serviceYears) errors.serviceYears = "Pick the years of service."
  }
  if (isAbovePartTimeMax(row)) {
    const count = wholeNumber(row.additionalAboveMax || "0")
    if (
      count === null ||
      count < 0 ||
      count > additionalIncrementYears.length
    ) {
      errors.additionalAboveMax = `Enter 0 to ${additionalIncrementYears.length}.`
    }
  }

  const calculation = rowCalculation(row)
  if (calculation && !calculation.ok) {
    const field =
      calculation.code === "bad-date" && oneYearAfterGrade(row)
        ? "higherGradeDate"
        : calculationField[calculation.code]
    errors[field] ??= calculation.message
  }

  if (row.bar !== "none" && !row.barCleared) {
    errors.bar =
      "Decide first: tick “Increment allowed” to sanction it, or remove the employee from this order."
  }

  if (row.newPayOverride.trim()) {
    const newPay = wholeNumber(row.newPayOverride)
    const present = wholeNumber(row.presentPay) ?? 0
    if (newPay === null || newPay <= present) {
      errors.newPayOverride = "The new pay must be more than the present pay."
    } else if (getScale(row.scaleCode) && !isValidPay(row.scaleCode, newPay)) {
      errors.newPayOverride = `Not a stage of ${row.scaleCode}.`
    }
  }
  if (row.effectiveFromOverride && !isIsoDate(row.effectiveFromOverride)) {
    errors.effectiveFromOverride = "Not a valid date."
  }
  if (row.nextDueOverride) {
    const { effectiveFrom } = rowFigures(row)
    if (!isIsoDate(row.nextDueOverride)) {
      errors.nextDueOverride = "Not a valid date."
    } else if (effectiveFrom && row.nextDueOverride <= effectiveFrom) {
      errors.nextDueOverride =
        "The next increment must come after this increment."
    }
  }

  return errors
}

// ---------------------------------------------------------------------------
// The whole order.

/** Whether the file number has a year box: its pattern has `{year}`. */
export function usesFileYear(form: IncrementOrderForm) {
  return form.office.fileNumberPattern.includes("{year}")
}

export function validateOrder(form: IncrementOrderForm): OrderErrors {
  const order: OrderErrors["order"] = {}
  const inLanguage = languageName[form.language]
  const lang = form.language

  if (!form.office.name[lang].trim()) {
    order.officeName = `Enter the office name in ${inLanguage}.`
  }
  if (!form.office.place[lang].trim()) {
    order.officePlace = `Enter the place in ${inLanguage}.`
  }
  if (!form.officer.name[lang].trim()) {
    order.officerName = `Enter the officer's name in ${inLanguage}.`
  }
  if (!form.officer.designation[lang].trim()) {
    order.officerDesignation = `Enter the designation in ${inLanguage}.`
  }

  if (!form.fileNo.trim()) order.fileNo = "Enter the file number."
  if (usesFileYear(form) && !/^\d{4}$/.test(form.fileYear.trim())) {
    order.fileYear = "Enter the year, e.g. 2026."
  }
  if (!isIsoDate(form.orderDate)) order.orderDate = "Enter the date of order."
  if (!form.subject.trim()) order.subject = "Enter the subject."
  if (!form.copyTo.some((line) => line.trim())) {
    order.copyTo = "Add at least one line."
  }
  if (form.rows.length === 0) order.rows = "Add at least one employee."

  const rows: OrderErrors["rows"] = {}
  for (const row of form.rows) {
    const errors = validateRow(row, form.language, form.rows)
    if (Object.keys(errors).length > 0) rows[row.key] = errors
  }
  return { order, rows }
}

/** How many problems in all, order fields and rows together. */
export function countErrors(errors: OrderErrors) {
  return (
    Object.keys(errors.order).length +
    Object.values(errors.rows).reduce(
      (sum, row) => sum + Object.keys(row).length,
      0
    )
  )
}

/**
 * The order's file number, e.g. "A1-1234/2026/DMO": the office's pattern
 * filled in ("…" for a number not entered yet), or with no pattern the
 * number as typed.
 */
export function orderFileNumber(form: IncrementOrderForm) {
  const pattern = form.office.fileNumberPattern
  if (!pattern) return form.fileNo.trim()
  return formatFileNumber(pattern, {
    no: form.fileNo.trim() || "…",
    year: Number(form.fileYear) || new Date().getFullYear(),
  })
}

// ---------------------------------------------------------------------------
// Duplicating an order ("same as last time, change the employees").

/**
 * A row of an earlier order, moved on to the employee's next increment: the
 * pay after that increment becomes the present pay, and its date the last
 * increment date. The saved employee wins when its record is newer (another
 * order may have moved it on since). Days, bars and overrides start empty.
 */
export function rollRowForward(
  row: IncrementRowForm,
  employee?: Employee
): IncrementRowForm {
  const next: IncrementRowForm = {
    ...row,
    key: crypto.randomUUID(),
    // Next year's increment counts from this one, on duty unless told.
    countedFrom: "increment",
    basisOrder: "",
    higherGradeDate: "",
    higherGradeOneYear: false,
    nonQualifyingDays: "",
    kind: "annual",
    serviceYears: "",
    leave: "none",
    bar: "none",
    barCleared: false,
    newPayOverride: "",
    effectiveFromOverride: "",
    nextDueOverride: "",
  }

  const figures = rowFigures(row)
  if (figures.newPay !== null && figures.effectiveFrom) {
    next.presentPay = String(figures.newPay)
    // An additional increment leaves the annual increment date as it was.
    if (!isAdditional(row)) next.lastIncrementDate = figures.effectiveFrom
    next.additionalAboveMax = String(additionalAboveMaxAfter(row) || "")
  }

  if (employee) {
    const fill = (saved: BilingualText, entered: BilingualText) => ({
      en: saved.en || entered.en,
      ml: saved.ml || entered.ml,
    })
    next.employeeId = employee.id
    next.name = fill(employee.name, row.name)
    next.designation = fill(employee.designation, row.designation)
    next.gender = employee.gender || row.gender
    const newer =
      employee.scaleCode &&
      employee.presentPay &&
      employee.lastIncrementDate &&
      employee.lastIncrementDate >= next.lastIncrementDate
    if (newer) {
      next.scaleCode = employee.scaleCode
      next.presentPay = String(employee.presentPay)
      next.lastIncrementDate = employee.lastIncrementDate
    }
  }
  return next
}

/**
 * Additional increments in the pay above the maximum once the row's
 * increment is drawn: one more when an additional increment is drawn at or
 * above the maximum.
 */
function additionalAboveMaxAfter(row: IncrementRowForm) {
  const before = isAbovePartTimeMax(row)
    ? (wholeNumber(row.additionalAboveMax || "0") ?? 0)
    : 0
  const scale = getScale(row.scaleCode)
  const pay = wholeNumber(row.presentPay)
  const atMax = scale && pay !== null && pay >= scale.max
  return isAdditional(row) && atMax ? before + 1 : before
}

/**
 * A new order copied from `source`: same office, officer, subject, "Read"
 * and "Copy to"; the file number cleared, dated `today`, and every employee
 * moved on to the next increment.
 */
export function duplicateIncrementOrder(
  source: IncrementOrderForm,
  employees: Employee[],
  today = todayIso()
): IncrementOrderForm {
  const find = (row: IncrementRowForm) =>
    (row.employeeId &&
      employees.find((employee) => employee.id === row.employeeId)) ||
    employees.find(
      (employee) => row.pen && employee.pen === normalizePen(row.pen)
    )
  return {
    ...source,
    fileNo: "",
    fileYear: today.slice(0, 4),
    orderDate: today,
    rows: source.rows.map((row) => rollRowForward(row, find(row))),
  }
}

/**
 * The date a row's increment falls due when that is after the month of the
 * order (`orderDate`), or "" when it is due by then or not known. Such an
 * employee is usually left out of the order, as after a duplicate.
 */
export function notDueUntil(row: IncrementRowForm, orderDate: string) {
  const { effectiveFrom } = rowFigures(row)
  if (!effectiveFrom || !isIsoDate(orderDate)) return ""
  return effectiveFrom > lastOfMonth(orderDate) ? effectiveFrom : ""
}

/** "Due by" for the picker: next increment drawn by the end of `date`'s month. */
export function isDueBy(employee: Employee, date: string) {
  const next = nextIncrement(employee)
  return Boolean(next?.ok && next.effectiveFrom <= lastOfMonth(date))
}

// ---------------------------------------------------------------------------
// Saving.

const cleanLines = (lines: string[]) =>
  lines.map((line) => line.trim()).filter(Boolean)

const trimText = (text: BilingualText) => ({
  en: text.en.trim(),
  ml: text.ml.trim(),
})

function cleanRow(row: IncrementRowForm): IncrementRowForm {
  return {
    ...row,
    pen: normalizePen(row.pen),
    name: trimText(row.name),
    designation: trimText(row.designation),
    presentPay: row.presentPay.trim(),
    nonQualifyingDays: row.nonQualifyingDays.trim(),
    newPayOverride: row.newPayOverride.trim(),
  }
}

/**
 * The employee with what the order collected written back, or null when
 * nothing changes. Names, designations and gender are filled only where the
 * employee has none. Scale, pay and increment date move to the sanctioned
 * ones, unless the employee already has a later increment saved.
 */
export function employeeUpdate(
  employee: Employee,
  row: IncrementRowForm,
  now = Date.now()
): Employee | null {
  const fill = (saved: BilingualText, entered: BilingualText) => ({
    en: saved.en || entered.en,
    ml: saved.ml || entered.ml,
  })
  const next: Employee = {
    ...employee,
    name: fill(employee.name, row.name),
    designation: fill(employee.designation, row.designation),
    gender: employee.gender || row.gender,
  }

  const figures = rowFigures(row)
  if (
    figures.newPay !== null &&
    figures.effectiveFrom &&
    (!employee.lastIncrementDate ||
      employee.lastIncrementDate <= figures.effectiveFrom)
  ) {
    next.scaleCode = row.scaleCode
    next.presentPay = figures.newPay
    // An additional increment leaves the annual increment date as it was.
    next.lastIncrementDate = isAdditional(row)
      ? row.lastIncrementDate
      : figures.effectiveFrom
  }

  const changed = JSON.stringify(next) !== JSON.stringify(employee)
  return changed ? { ...next, updatedAt: now } : null
}

/**
 * A typed-in employee as a new entry of the employee list, with the
 * increment the order sanctions already drawn.
 */
function newEmployee(row: IncrementRowForm, now: number): Employee {
  const employee: Employee = {
    id: crypto.randomUUID(),
    pen: row.pen,
    name: row.name,
    designation: row.designation,
    gender: row.gender,
    dateOfBirth: "",
    scaleCode: row.scaleCode,
    presentPay: Number(row.presentPay) || 0,
    lastIncrementDate: row.lastIncrementDate,
    createdAt: now,
    updatedAt: now,
  }
  return employeeUpdate(employee, row, now) ?? employee
}

export type SaveOrderResult =
  | {
      ok: true
      document: SavedDocument
      /** Saved employees whose details the order changed. */
      updatedEmployees: number
      /** Typed-in employees added to the employee list. */
      addedEmployees: number
      /** Typed office and officer added to the office profile (0 to 2). */
      addedToProfile: number
    }
  | { ok: false; errors: OrderErrors }

/**
 * Saves a new order, or updates order `id`, and writes the employee details
 * it collected back to the employee list. A typed-in row whose PEN is saved
 * is linked to that employee; one that is not is added to the list only when
 * ticked, and so are a typed office and officer to the office profile.
 * Refuses an order with problems.
 */
export async function saveIncrementOrder(
  input: IncrementOrderForm,
  id?: string
): Promise<SaveOrderResult> {
  const tables = [db.employees, db.documents, db.officeProfile]
  return db.transaction("rw", tables, async () => {
    const errors = validateOrder(input)
    if (countErrors(errors) > 0) return { ok: false, errors }

    const now = Date.now()
    const rows: IncrementRowForm[] = []
    let updatedEmployees = 0
    let addedEmployees = 0
    for (const row of input.rows.map(cleanRow)) {
      const employee = row.employeeId
        ? await db.employees.get(row.employeeId)
        : await db.employees.where("pen").equals(row.pen).first()
      if (!employee && row.addToList) {
        const added = newEmployee(row, now)
        await db.employees.add(added)
        addedEmployees++
        rows.push({ ...row, employeeId: added.id, addToList: false })
        continue
      }
      rows.push({
        ...row,
        employeeId: employee?.id ?? "",
        addToList: false,
      })
      const update = employee && employeeUpdate(employee, row, now)
      if (update) {
        await db.employees.put(update)
        updatedEmployees++
      }
    }

    const office: OfficeForm = {
      name: trimText(input.office.name),
      address: trimText(input.office.address),
      place: trimText(input.office.place),
      fileNumberPattern: input.office.fileNumberPattern,
    }
    const officer: OfficerForm = {
      name: trimText(input.officer.name),
      designation: trimText(input.officer.designation),
    }
    const profile = await getOfficeProfile()
    let { officeId, officerId } = input
    let addedToProfile = 0
    if (input.officeToProfile && isNewOffice(input, profile)) {
      const saved = await saveOffice(office)
      if (saved.ok) {
        officeId = saved.value.id
        addedToProfile++
      }
    }
    if (input.officerToProfile && isNewOfficer(input, profile)) {
      const saved = await saveOfficer(officer)
      if (saved.ok) {
        officerId = saved.value.id
        addedToProfile++
      }
    }

    const form: IncrementOrderForm = {
      ...input,
      officeId,
      office,
      officerId,
      officer,
      officeToProfile: false,
      officerToProfile: false,
      fileNo: input.fileNo.trim(),
      fileYear: input.fileYear.trim(),
      subject: input.subject.trim(),
      references: cleanLines(input.references),
      copyTo: cleanLines(input.copyTo),
      rows,
    }
    const existing = id ? await db.documents.get(id) : undefined
    const count = rows.length
    const document: SavedDocument = {
      id: existing?.id ?? crypto.randomUUID(),
      type: incrementOrderType,
      title: `Annual increment ${orderFileNumber(form)} · ${count} employee${count === 1 ? "" : "s"}`,
      language: form.language,
      data: form,
      // Text edited by hand stays until it is rebuilt from the form.
      ...(existing?.edited && { edited: existing.edited }),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await db.documents.put(document)
    return {
      ok: true,
      document,
      updatedEmployees,
      addedEmployees,
      addedToProfile,
    }
  })
}
