import {
  addDays,
  addYears,
  isIsoDate,
  lastOfMonth,
  todayIso,
} from "@/lib/dates"
import { db, type BilingualText, type Employee, type Gender } from "@/lib/db"
import { calculateIncrement, isValidPay } from "@/lib/increment"
import { formatRupees, getScale } from "@/lib/pay-scales"

/**
 * What the employee form collects. Numbers stay text until saved. Adding an
 * employee asks the general details; the Malayalam name and designation and
 * the pay details are optional.
 */
export interface EmployeeForm {
  pen: string
  name: BilingualText
  designation: BilingualText
  gender: Gender | ""
  dateOfBirth: string
  scaleCode: string
  presentPay: string
  lastIncrementDate: string
}

export type EmployeeField = keyof EmployeeForm

export type EmployeeErrors = Partial<Record<EmployeeField, string>>

export type SaveEmployeeResult =
  { ok: true; employee: Employee } | { ok: false; errors: EmployeeErrors }

/** PENs are 6 or 7 digits. */
const penPattern = /^\d{6,7}$/

/** The youngest age at which someone can be in government service. */
const minimumAge = 18

/** Age at which most Kerala State employees retire (KSR Part I, rule 60). */
export const retirementAge = 56

export const genders: { value: Gender; label: string; title: string }[] = [
  { value: "male", label: "Male", title: "Sri" },
  { value: "female", label: "Female", title: "Smt" },
]

export function emptyEmployeeForm(): EmployeeForm {
  return {
    pen: "",
    name: { en: "", ml: "" },
    designation: { en: "", ml: "" },
    gender: "",
    dateOfBirth: "",
    scaleCode: "",
    presentPay: "",
    lastIncrementDate: "",
  }
}

export function toEmployeeForm(employee: Employee): EmployeeForm {
  return {
    pen: employee.pen,
    name: employee.name,
    designation: employee.designation,
    gender: employee.gender,
    dateOfBirth: employee.dateOfBirth,
    scaleCode: employee.scaleCode,
    presentPay: employee.presentPay ? String(employee.presentPay) : "",
    lastIncrementDate: employee.lastIncrementDate,
  }
}

/** Removes spaces a PEN is often written with, e.g. "123 456". */
export function normalizePen(pen: string) {
  return pen.replace(/\s/g, "")
}

/** English text, or Malayalam when there is no English. */
export function displayText(text: BilingualText) {
  return text.en || text.ml
}

function trim(text: BilingualText): BilingualText {
  return { en: text.en.trim(), ml: text.ml.trim() }
}

function rs(amount: number) {
  return `Rs ${formatRupees(amount)}`
}

/** Why `payText` cannot be the basic pay on `scaleCode`, or undefined. */
export function payProblem(scaleCode: string, payText: string) {
  if (!payText.trim()) return "Enter the basic pay for this scale."
  const pay = Number(payText)
  if (!Number.isInteger(pay) || pay <= 0)
    return "Enter the pay in whole rupees."

  const scale = getScale(scaleCode)
  if (!scale || isValidPay(scaleCode, pay)) return undefined

  const below = scale.stages.filter((stage) => stage < pay).at(-1)
  const above = scale.stages.find((stage) => stage > pay)
  if (below === undefined) {
    return `${rs(pay)} is below the minimum of ${scale.name} (${rs(scale.min)}).`
  }
  if (above === undefined) {
    return `${rs(pay)} is above the maximum of ${scale.name} (${rs(scale.max)}) but is not the maximum plus whole stagnation increments.`
  }
  return `${rs(pay)} is not a stage of ${scale.name}. The nearest stages are ${rs(below)} and ${rs(above)}.`
}

/** Problems with the form, by field. Empty when it can be saved. */
export function validateEmployee(
  form: EmployeeForm,
  today = todayIso()
): EmployeeErrors {
  const errors: EmployeeErrors = {}

  const pen = normalizePen(form.pen)
  if (!pen) errors.pen = "Enter the PEN."
  else if (!penPattern.test(pen)) errors.pen = "A PEN is 6 or 7 digits."

  if (!form.name.en.trim()) errors.name = "Enter the name in English."
  if (!form.designation.en.trim()) {
    errors.designation = "Enter the designation in English."
  }

  if (!form.gender) errors.gender = "Pick male or female."

  const birth = form.dateOfBirth
  if (!birth) errors.dateOfBirth = "Enter the date of birth."
  else if (!isIsoDate(birth)) errors.dateOfBirth = "Not a valid date."
  else if (addYears(birth, minimumAge) > today) {
    errors.dateOfBirth = `The employee would be under ${minimumAge}.`
  }

  // Scale and pay go together; both may be left for the increment module.
  if (form.scaleCode || form.presentPay.trim()) {
    if (!getScale(form.scaleCode)) errors.scaleCode = "Pick the scale of pay."
    const pay = payProblem(form.scaleCode, form.presentPay)
    if (pay) errors.presentPay = pay
  }

  // An increment order can sanction an increment that starts in a coming
  // month, so the date may be ahead, but not by more than a year.
  const date = form.lastIncrementDate
  if (date && !isIsoDate(date)) errors.lastIncrementDate = "Not a valid date."
  else if (date > addYears(today, 1)) {
    errors.lastIncrementDate =
      "The last increment cannot be more than a year ahead."
  }

  return errors
}

/**
 * Saves a new employee, or updates employee `id`. Refuses a form with
 * problems, and a PEN already saved for someone else.
 */
export async function saveEmployee(
  form: EmployeeForm,
  id?: string
): Promise<SaveEmployeeResult> {
  const errors = validateEmployee(form)
  if (Object.keys(errors).length > 0) return { ok: false, errors }

  const pen = normalizePen(form.pen)
  const sharing = await db.employees.where("pen").equals(pen).first()
  if (sharing && sharing.id !== id) {
    return {
      ok: false,
      errors: {
        pen: `${displayText(sharing.name)} already has PEN ${pen}.`,
      },
    }
  }

  const existing = id ? await db.employees.get(id) : undefined
  const now = Date.now()
  const employee: Employee = {
    id: existing?.id ?? crypto.randomUUID(),
    pen,
    name: trim(form.name),
    designation: trim(form.designation),
    gender: form.gender,
    dateOfBirth: form.dateOfBirth,
    scaleCode: form.scaleCode,
    presentPay: form.presentPay.trim() ? Number(form.presentPay) : 0,
    lastIncrementDate: form.lastIncrementDate,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }
  await db.employees.put(employee)
  return { ok: true, employee }
}

const collator = new Intl.Collator("en-IN", { sensitivity: "base" })

/** Saved employees in name order. */
export async function listEmployees() {
  const employees = await db.employees.toArray()
  return employees.sort((a, b) =>
    collator.compare(displayText(a.name), displayText(b.name))
  )
}

export function deleteEmployee(id: string) {
  return db.employees.delete(id)
}

/**
 * The day the employee retires: the last day of the month in which they
 * reach the retirement age. A person reaches an age the day before the
 * birthday, so someone born on the 1st retires at the end of the month before.
 */
export function retirementDate(dateOfBirth: string, age = retirementAge) {
  return lastOfMonth(addDays(addYears(dateOfBirth, age), -1))
}

/** True when scale, pay and last increment are all entered. */
export function hasPayDetails(employee: Employee) {
  return (
    !!employee.scaleCode &&
    employee.presentPay > 0 &&
    !!employee.lastIncrementDate
  )
}

/**
 * The employee's next increment, if the coming year counts in full, or null
 * while the pay details are not all entered.
 */
export function nextIncrement(employee: Employee) {
  if (!hasPayDetails(employee)) return null
  return calculateIncrement({
    scaleCode: employee.scaleCode,
    presentPay: employee.presentPay,
    lastIncrementDate: employee.lastIncrementDate,
  })
}
