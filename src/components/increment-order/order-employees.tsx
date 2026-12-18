import type { ColumnDef } from "@tanstack/react-table"
import { useTable } from "@tanstack/react-table"
import { CalendarCheck, Trash2, UserPen, Users } from "lucide-react"
import { memo, useMemo, useState } from "react"

import {
  PickEmployeesDialog,
  type QuickPick,
} from "@/components/employee-picker/pick-employees-dialog"
import { RowFields } from "@/components/increment-order/row-fields"
import {
  EditDialog,
  EmptyList,
  NotEntered,
  openEdit,
  phoneVisibility,
  RowOpener,
  type EditState,
} from "@/components/record-table"
import { Badge } from "@/components/reui/badge"
import {
  DataGrid,
  DataGridContainer,
  dataGridFeatures,
  type DataGridFeatures,
} from "@/components/reui/data-grid/data-grid"
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area"
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table"
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
import { Button } from "@/components/ui/button"
import { useIsMobile } from "@/hooks/use-mobile"
import { formatDate } from "@/lib/dates"
import type { DocumentLanguage, Employee } from "@/lib/db"
import { nextIncrement } from "@/lib/employees"
import {
  emptyRow,
  isDueBy,
  notDueUntil,
  rowFigures,
  rowFromEmployee,
  validateRow,
  type IncrementRowForm,
  type RowErrors,
  type RowFigures,
} from "@/lib/increment-order"
import { formatRupees } from "@/lib/pay-scales"

interface GridRow {
  index: number
  row: IncrementRowForm
  figures: RowFigures
  errors: RowErrors
  /** Date the increment falls due, when after the order's month. */
  notDue: string
}

type Columns = ColumnDef<DataGridFeatures, GridRow>[]

const monthFormat = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

/** "Dec 2026" for an ISO date. */
function monthName(iso: string) {
  return monthFormat.format(new Date(`${iso}T00:00:00Z`))
}

/** When a saved employee's next increment is due, in the pick list. */
function DueBadge({ employee, dueBy }: { employee: Employee; dueBy: string }) {
  const next = nextIncrement(employee)
  if (next === null) {
    return <Badge variant="outline">Pay details missing</Badge>
  }
  if (!next.ok) return <Badge variant="outline">No increment</Badge>
  return (
    <Badge
      variant={isDueBy(employee, dueBy) ? "warning-light" : "outline"}
      className="tabular-nums"
    >
      Due {formatDate(next.effectiveFrom)}
    </Badge>
  )
}

/** Ticks those whose next increment is drawn by the end of the order's month. */
function dueQuickPick(dueBy: string): QuickPick {
  return {
    icon: <CalendarCheck />,
    label: (count) => `Pick ${count} due by ${monthName(dueBy)}`,
    includes: (employee) => isDueBy(employee, dueBy),
  }
}

const muted = "text-xs text-muted-foreground"

/** Columns a phone shows; the employee cell carries the status there. */
const phoneColumns = ["employee", "actions"]

/** "Ready", "Not due" or "2 to fix", with "Changed" when figures were. */
function StatusBadges({ row }: { row: GridRow }) {
  const problems = Object.keys(row.errors).length
  if (problems > 0) {
    return <Badge variant="warning-light">{problems} to fix</Badge>
  }
  return (
    <>
      {row.notDue ? (
        <Badge variant="info-light">Not due</Badge>
      ) : (
        <Badge variant="success-light">Ready</Badge>
      )}
      {row.figures.overridden && <Badge variant="warning-light">Changed</Badge>}
    </>
  )
}

function columns(
  language: DocumentLanguage,
  showErrors: boolean,
  onRemove: (key: string) => void
): Columns {
  const other: DocumentLanguage = language === "en" ? "ml" : "en"
  return [
    {
      id: "index",
      header: "No.",
      cell: ({ row }) => (
        <span className="text-muted-foreground tabular-nums">
          {row.original.index + 1}
        </span>
      ),
      size: 56,
    },
    {
      id: "employee",
      header: "Employee",
      cell: ({ row }) => {
        const { name, designation, pen } = row.original.row
        // In the order's language; the other one, muted, while it is missing.
        const shownName = name[language] || name[other]
        const shownDesignation = designation[language] || designation[other]
        const { figures } = row.original
        return (
          <RowOpener>
            <span
              lang={name[language] ? language : other}
              className={
                name[language]
                  ? "block truncate"
                  : "block truncate text-muted-foreground"
              }
            >
              {shownName || <NotEntered />}
            </span>
            <span className={`block truncate ${muted}`}>
              <span className="tabular-nums">{pen || "No PEN"}</span>
              {shownDesignation && ` · ${shownDesignation}`}
            </span>
            {/* Phones show this column alone: new pay and status here. */}
            <span className="mt-1 flex flex-wrap items-center gap-1 md:hidden">
              <StatusBadges row={row.original} />
              {figures.newPay !== null && (
                <span className={`${muted} tabular-nums`}>
                  New pay Rs {formatRupees(figures.newPay)}
                </span>
              )}
            </span>
          </RowOpener>
        )
      },
      size: 280,
    },
    {
      id: "present",
      header: "Scale & present pay",
      cell: ({ row }) => {
        const { scaleCode, presentPay, lastIncrementDate } = row.original.row
        if (!scaleCode && !presentPay) return <NotEntered />
        return (
          <div className="min-w-0">
            <div className="tabular-nums">
              {scaleCode || "—"} · Rs{" "}
              {presentPay ? formatRupees(Number(presentPay)) : "—"}
            </div>
            <div className={`${muted} tabular-nums`}>
              Last {lastIncrementDate ? formatDate(lastIncrementDate) : "—"}
            </div>
          </div>
        )
      },
      size: 180,
    },
    {
      id: "new",
      header: "New pay",
      cell: ({ row }) => {
        const { figures } = row.original
        if (figures.newPay === null) return <NotEntered />
        const present = Number(row.original.row.presentPay)
        return (
          <div>
            <div className="font-medium tabular-nums">
              Rs {formatRupees(figures.newPay)}
            </div>
            {present > 0 && (
              <div className={`${muted} tabular-nums`}>
                + {formatRupees(figures.newPay - present)}
              </div>
            )}
          </div>
        )
      },
      size: 130,
    },
    {
      id: "dates",
      header: "Increment from",
      cell: ({ row }) => {
        const { effectiveFrom, nextDueFrom } = row.original.figures
        if (!effectiveFrom) return <NotEntered />
        return (
          <div className="tabular-nums">
            <div>{formatDate(effectiveFrom)}</div>
            <div className={muted}>
              Next {nextDueFrom ? formatDate(nextDueFrom) : "none"}
            </div>
          </div>
        )
      },
      size: 140,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => {
        const { errors, notDue } = row.original
        const problems = Object.values(errors)
        const due = notDue && (
          <p className={muted}>Not due until {formatDate(notDue)}</p>
        )
        if (problems.length === 0) {
          return (
            <div className="grid gap-1">
              <div className="flex flex-wrap gap-1">
                <StatusBadges row={row.original} />
              </div>
              {due}
            </div>
          )
        }
        return (
          <div className="grid gap-1">
            <div>
              <StatusBadges row={row.original} />
            </div>
            {showErrors && (
              <p className="text-xs leading-snug text-destructive">
                {problems[0]}
              </p>
            )}
          </div>
        )
      },
      size: 200,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Remove from order"
            title="Remove from order"
            onClick={(event) => {
              event.stopPropagation()
              onRemove(row.original.row.key)
            }}
          >
            <Trash2 />
          </Button>
        </div>
      ),
      size: 64,
    },
  ]
}

/**
 * The employees of the order: picked from the list or typed in. Click a row
 * to fill in or change its details. Typing elsewhere in the order leaves the
 * table as it is, so it is not drawn again.
 */
export const OrderEmployees = memo(function OrderEmployees({
  rows,
  onChange,
  language,
  employees,
  orderDate,
  showErrors,
  error,
}: {
  rows: IncrementRowForm[]
  onChange: (rows: IncrementRowForm[]) => void
  language: DocumentLanguage
  employees: Employee[]
  orderDate: string
  /** Show each row's first problem (after a save attempt). */
  showErrors: boolean
  error?: string
}) {
  const [picking, setPicking] = useState(false)
  const [editing, setEditing] = useState<EditState<IncrementRowForm>>({
    open: false,
    key: 0,
  })

  const data = useMemo(
    () =>
      rows.map((row, index): GridRow => ({
        index,
        row,
        figures: rowFigures(row),
        errors: validateRow(row, language, rows),
        notDue: notDueUntil(row, orderDate),
      })),
    [rows, language, orderDate]
  )

  const tableColumns = useMemo(
    () =>
      columns(language, showErrors, (key) =>
        onChange(rows.filter((row) => row.key !== key))
      ),
    [language, showErrors, onChange, rows]
  )

  const phone = useIsMobile()
  const table = useTable({
    features: dataGridFeatures,
    columns: tableColumns,
    data,
    getRowId: (row: GridRow) => row.row.key,
    state: {
      // An order shows all its employees on one page.
      pagination: { pageIndex: 0, pageSize: 1000 },
      columnVisibility: phoneVisibility(tableColumns, phoneColumns, phone),
    },
  })

  const inOrder = useMemo(
    () => new Set(rows.map((row) => row.employeeId).filter(Boolean)),
    [rows]
  )

  const editedRow = editing.value
  const isNew = editedRow
    ? !rows.some((row) => row.key === editedRow.key)
    : false
  // Employees in the order's other rows, not offered in the popup.
  const taken = useMemo(
    () =>
      new Set(
        rows
          .filter((row) => row.key !== editedRow?.key)
          .map((row) => row.employeeId)
          .filter(Boolean)
      ),
    [rows, editedRow?.key]
  )
  const ready = data.filter((row) => Object.keys(row.errors).length === 0)

  function saveRow(row: IncrementRowForm) {
    onChange(
      isNew
        ? [...rows, row]
        : rows.map((current) => (current.key === row.key ? row : current))
    )
  }

  return (
    <>
      <DataGrid
        table={table}
        recordCount={data.length}
        onRowClick={(row) => setEditing(openEdit(row.row))}
        tableLayout={{ headerBackground: true }}
      >
        <Frame spacing="sm" className="w-full">
          <FrameHeader className="gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-col">
                <FrameTitle role="heading" aria-level={2}>
                  Employees
                </FrameTitle>
                <FrameDescription>
                  {rows.length === 0
                    ? "Click a row to fill in or change its details."
                    : `${rows.length} in this order, ${ready.length} ready. Click a row to fill in or change its details.`}
                </FrameDescription>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Button
                  variant="outline"
                  onClick={() => setEditing(openEdit(emptyRow()))}
                >
                  <UserPen />
                  Type in
                </Button>
                <Button onClick={() => setPicking(true)}>
                  <Users />
                  Pick from list
                </Button>
              </div>
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </FrameHeader>
          <FramePanel className="p-0">
            {rows.length === 0 ? (
              <EmptyList
                icon={<Users />}
                title="No employees in this order yet"
                description="Pick them from the employee list, or type one in. Each one gets a row in the order."
              />
            ) : (
              <DataGridContainer className="rounded-none border-0">
                <DataGridScrollArea>
                  <DataGridTable />
                </DataGridScrollArea>
              </DataGridContainer>
            )}
          </FramePanel>
        </Frame>
      </DataGrid>

      <PickEmployeesDialog
        open={picking}
        onOpenChange={setPicking}
        employees={employees}
        taken={inOrder}
        description="Their saved details fill the order. Anything missing is asked for in the order and saved back to the list."
        status={(employee) => (
          <DueBadge employee={employee} dueBy={orderDate} />
        )}
        quickPick={dueQuickPick(orderDate)}
        onAdd={(picked) => onChange([...rows, ...picked.map(rowFromEmployee)])}
      />

      <EditDialog
        state={editing}
        onOpenChange={(open) => setEditing((state) => ({ ...state, open }))}
        toForm={(row: IncrementRowForm) => row}
        title={
          isNew
            ? "Type in an employee"
            : `${editedRow?.name[language] || editedRow?.name.en || "Employee"} in this order`
        }
        description={
          editedRow?.employeeId
            ? "From the employee list. What you fill in here is saved back to the list when you save the order."
            : employees.length > 0
              ? "Type the details, or type a PEN or name and pick a saved employee to fill them in."
              : "Type the details for this order."
        }
        validate={(form) => validateRow(form, language, rows)}
        save={async (form) => {
          const errors = validateRow(form, language, rows)
          if (Object.keys(errors).length > 0) return { ok: false, errors }
          saveRow(form)
          return { ok: true }
        }}
      >
        {(form, set, errors) => (
          <RowFields
            form={form}
            set={set}
            errors={errors}
            language={language}
            employees={employees}
            taken={taken}
          />
        )}
      </EditDialog>
    </>
  )
})
