import { useLiveQuery } from "dexie-react-hooks"
import { Copy } from "lucide-react"
import { useCallback } from "react"

import { OrderEmployees } from "@/components/increment-order/order-employees"
import { NotFoundPage } from "@/components/pages/not-found-page"
import {
  ProceedingsEditor,
  type ProceedingsSaveResult,
} from "@/components/proceedings/proceedings-editor"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { OfficeProfileSkeleton } from "@/components/skeletons"
import { useProceedingsSource } from "@/hooks/use-proceedings-source"
import type { Employee } from "@/lib/db"
import { incrementOrderFileName } from "@/lib/documents/annual-increment"
import { listEmployees } from "@/lib/employees"
import {
  countErrors,
  duplicateIncrementOrder,
  followSubject,
  incrementOrderType,
  newIncrementOrder,
  notDueUntil,
  saveIncrementOrder,
  startOverOrder,
  switchOrderLanguage,
  toIncrementOrderForm,
  validateOrder,
  type IncrementOrderForm,
  type IncrementRowForm,
  type OrderErrors,
  type SaveOrderResult,
} from "@/lib/increment-order"
import { incrementOrderDocument } from "@/lib/increment-order-document"
import { orderFileNumber } from "@/lib/proceedings"

const employeesText = (count: number) =>
  count === 1 ? "1 employee" : `${count} employees`

function savedNotice(result: Extract<SaveOrderResult, { ok: true }>) {
  const parts = ["Order saved."]
  if (result.updatedEmployees > 0) {
    parts.push(
      `Details of ${employeesText(result.updatedEmployees)} updated in the employee list.`
    )
  }
  if (result.addedEmployees > 0) {
    parts.push(
      `${employeesText(result.addedEmployees)} added to the employee list.`
    )
  }
  if (result.addedToProfile > 0) parts.push("Office profile updated.")
  return parts.join(" ")
}

async function saveOrder(
  form: IncrementOrderForm,
  id: string | undefined
): Promise<ProceedingsSaveResult> {
  const result = await saveIncrementOrder(form, id)
  return result.ok
    ? { ok: true, document: result.document, notice: savedNotice(result) }
    : { ok: false }
}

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
  employees,
}: {
  form: IncrementOrderForm
  patch: (changes: Partial<IncrementOrderForm>) => void
  errors: OrderErrors | undefined
  employees: Employee[]
}) {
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

/**
 * The annual increment order form: a new order at
 * /documents/annual-increment, a saved one at /documents/annual-increment/:id.
 */
export function IncrementOrderPage() {
  const source = useProceedingsSource(incrementOrderType)
  const employees = useLiveQuery(listEmployees)

  if (source.status === "loading" || employees === undefined) {
    return (
      <div className="mx-auto max-w-7xl">
        <OfficeProfileSkeleton />
      </div>
    )
  }
  if (source.status === "not-found") return <NotFoundPage />

  const { profile, documentId, saved, copy, startFrom } = source
  const copySource = copy && toIncrementOrderForm(copy.document.data, profile)
  const copiedFrom = copySource && orderFileNumber(copySource)

  return (
    <ProceedingsEditor<IncrementOrderForm, OrderErrors>
      key={copy ? `copy-${copy.id}` : (documentId ?? "new")}
      typeId={incrementOrderType}
      title="Annual increment order"
      description="Sanction of annual increment for one or many employees. New pay and dates are worked out under the 11th Pay Revision; you can change them."
      initial={
        copySource
          ? duplicateIncrementOrder(copySource, employees)
          : saved
            ? toIncrementOrderForm(saved.data, profile)
            : startFrom
              ? toIncrementOrderForm(startFrom, profile)
              : newIncrementOrder(profile)
      }
      documentId={documentId}
      edited={saved?.edited}
      isCopy={copySource !== undefined}
      profile={profile}
      validate={validateOrder}
      countErrors={countErrors}
      problemsHint="They are marked in the order details and in the Status column. Click an employee to fill in what is missing."
      save={saveOrder}
      startOver={startOverOrder}
      switchLanguage={switchOrderLanguage}
      toText={incrementOrderDocument}
      fileName={incrementOrderFileName}
      follow={followSubject}
      notes={
        copiedFrom !== undefined
          ? (form) => <CopyNote form={form} copiedFrom={copiedFrom} />
          : undefined
      }
    >
      {({ form, patch, errors }) => (
        <EmployeesSection
          form={form}
          patch={patch}
          errors={errors}
          employees={employees}
        />
      )}
    </ProceedingsEditor>
  )
}
