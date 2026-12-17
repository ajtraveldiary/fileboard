import { isIsoDate, todayIso } from "@/lib/dates"
import { db, type BilingualText, type Employee } from "@/lib/db"
import { calculateIncrement, isValidPay } from "@/lib/increment"
import { formatRupees, getScale } from "@/lib/pay-scales"

/** What the employee form collects. Numbers stay text until saved. */
export interface EmployeeForm {
  pen: string
  name: BilingualText
  designation: BilingualText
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

export function emptyEmployeeForm(): EmployeeForm {
  return {
    pen: "",
    name: { en: "", ml: "" },
    designation: { en: "", ml: "" },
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

function payProblem(scaleCode: string, payText: string) {
  if (!payText.trim()) return "Enter the present basic pay."
  const pay = Number(payText)
  if (!Number.isInteger(pay) || pay <= 0)
    return "Enter the pay in whole rupees."

  const scale = getScale(scaleCode)
  if (!scale || isValidPay(scaleCode, pay)) return undefined

  const below = scale.stages.filter((stage) => stage < pay).at(-1)
  const above = scale.stages.find((stage) => stage > pay)
  if (below === undefined) {
    return `${rs(pay)} is below the minimum of ${scale.code} (${rs(scale.min)}).`
  }
  if (above === undefined) {
    return `${rs(pay)} is above the maximum of ${scale.code} (${rs(scale.max)}) but is not the maximum plus whole stagnation increments.`
  }
  return `${rs(pay)} is not a stage of ${scale.code}. The nearest stages are ${rs(below)} and ${rs(above)}.`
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

  if (!displayText(trim(form.name))) {
    errors.name = "Enter the name in English, Malayalam or both."
  }
  if (!displayText(trim(form.designation))) {
    errors.designation = "Enter the designation in English, Malayalam or both."
  }

  if (!getScale(form.scaleCode)) errors.scaleCode = "Pick the scale of pay."

  const pay = payProblem(form.scaleCode, form.presentPay)
  if (pay) errors.presentPay = pay

  const date = form.lastIncrementDate
  if (!date) errors.lastIncrementDate = "Enter the date of the last increment."
  else if (!isIsoDate(date)) errors.lastIncrementDate = "Not a valid date."
  else if (date > today) {
    errors.lastIncrementDate = "The last increment cannot be in the future."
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
    scaleCode: form.scaleCode,
    presentPay: Number(form.presentPay),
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

/** The employee's next increment, if the coming year counts in full. */
export function nextIncrement(employee: Employee) {
  return calculateIncrement({
    scaleCode: employee.scaleCode,
    presentPay: employee.presentPay,
    lastIncrementDate: employee.lastIncrementDate,
  })
}
