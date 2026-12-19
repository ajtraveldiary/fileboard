import { useLiveQuery } from "dexie-react-hooks"
import { Copy } from "lucide-react"
import { useCallback } from "react"

import { OrderEmployees } from "@/components/increment-order/order-employees"
import type { PresetScreen } from "@/components/proceedings/proceedings-builder"
import type { ProceedingsParts } from "@/components/proceedings/proceedings-editor"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import type { Employee } from "@/lib/db"
import { listEmployees } from "@/lib/employees"
import {
  notDueUntil,
  type IncrementOrderForm,
  type IncrementRowForm,
  type OrderErrors,
} from "@/lib/increment-order"
import { annualIncrement } from "@/lib/presets/annual-increment"

const noEmployees: Employee[] = []

/** "Anitha K. R. is" / "3 employees are". */
function notDueText(rows: IncrementRowForm[]) {
  if (rows.length === 1) {
    const { name, pen } = rows[0]
    return `${name.en || name.ml || pen || "1 employee"} is`
  }
  return `${rows.length} employees are`
}

/** What a copy of a saved order changed, and who is not due yet. */
function CopyNote({
  form,
  copiedFrom,
}: {
  form: IncrementOrderForm
  copiedFrom: string
}) {
  const notDue = form.rows.filter((row) => notDueUntil(row, form.orderDate))
  return (
    <Alert variant="info">
      <Copy />
      <AlertTitle>
        Copy of {copiedFrom || "a saved order"}, not saved yet
      </AlertTitle>
      <AlertDescription>
        The file number is cleared and the date is today. Each employee is moved
        on to the next increment: last time&apos;s new pay is now the present
        pay.{" "}
        {notDue.length > 0
          ? `${notDueText(notDue)} not due this month (marked “Not due”); remove ${notDue.length === 1 ? "that employee" : "them"} if they should not be in this order, then save.`
          : "Everyone is due by this month. Check, then save."}
      </AlertDescription>
    </Alert>
  )
}

/** The Employees section; its rows change without redrawing the table. */
function EmployeesSection({
  form,
  patch,
  errors,
}: ProceedingsParts<IncrementOrderForm, OrderErrors>) {
  const employees = useLiveQuery(listEmployees) ?? noEmployees
  const setRows = useCallback(
    (rows: IncrementRowForm[]) => patch({ rows }),
    [patch]
  )
  return (
    <OrderEmployees
      rows={form.rows}
      onChange={setRows}
      language={form.language}
      employees={employees}
      orderDate={form.orderDate}
      showErrors={errors !== undefined}
      error={errors?.order.rows}
    />
  )
}

/** The annual increment preset on the builder's screen. */
export const incrementScreen: PresetScreen<IncrementOrderForm, OrderErrors> = {
  preset: annualIncrement,
  description:
    "Sanction of annual increment for one or many employees. New pay and dates are worked out under the 11th Pay Revision; you can change them.",
  problemsHint:
    "They are marked in the order details and in the Status column. Click an employee to fill in what is missing.",
  subjectHint:
    "Filled in from the office and the employees until you change it.",
  CopyNote,
  Sections: EmployeesSection,
}
