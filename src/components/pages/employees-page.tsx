import type {
  ColumnDef,
  PaginationState,
  SortingState,
} from "@tanstack/react-table"
import { useTable } from "@tanstack/react-table"
import { useLiveQuery } from "dexie-react-hooks"
import { Pencil, Save, Search, Trash2, UserPlus, Users } from "lucide-react"
import { useCallback, useMemo, useState } from "react"

import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/reui/badge"
import {
  DataGrid,
  DataGridContainer,
  dataGridFeatures,
  type DataGridFeatures,
} from "@/components/reui/data-grid/data-grid"
import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header"
import { DataGridPagination } from "@/components/reui/data-grid/data-grid-pagination"
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area"
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { formatDate, todayIso } from "@/lib/dates"
import type { BilingualText, Employee } from "@/lib/db"
import {
  deleteEmployee,
  displayText,
  emptyEmployeeForm,
  listEmployees,
  nextIncrement,
  saveEmployee,
  toEmployeeForm,
  validateEmployee,
  type EmployeeErrors,
  type EmployeeForm,
} from "@/lib/employees"
import { calculateIncrement } from "@/lib/increment"
import { formatRupees, getScales } from "@/lib/pay-scales"

const scaleItems = getScales().map((scale) => ({
  value: scale.code,
  label: `${scale.code} · ${formatRupees(scale.min)} – ${formatRupees(scale.max)}`,
}))

/** One row of the grid: the employee and their next increment. */
interface EmployeeRow {
  employee: Employee
  /** ISO date the next increment is drawn from; "" when there is none. */
  nextDate: string
  nextNote?: string
}

function toRow(employee: Employee): EmployeeRow {
  const next = nextIncrement(employee)
  return next.ok
    ? { employee, nextDate: next.effectiveFrom }
    : { employee, nextDate: "", nextNote: next.message }
}

function matches(employee: Employee, query: string) {
  const text = [
    employee.pen,
    employee.name.en,
    employee.name.ml,
    employee.designation.en,
    employee.designation.ml,
    employee.scaleCode,
  ]
    .join(" ")
    .toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word))
}

function TwoLanguages({ text }: { text: BilingualText }) {
  return (
    <div className="min-w-0">
      <div className="truncate">{displayText(text)}</div>
      {text.en && text.ml && (
        <div lang="ml" className="truncate text-xs text-muted-foreground">
          {text.ml}
        </div>
      )}
    </div>
  )
}

interface BilingualFieldProps {
  id: string
  label: string
  placeholder: BilingualText
  value: BilingualText
  error?: string
  onChange: (value: BilingualText) => void
}

function BilingualField({
  id,
  label,
  placeholder,
  value,
  error,
  onChange,
}: BilingualFieldProps) {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={`${id}-en`}>{label}</FieldLabel>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          id={`${id}-en`}
          lang="en"
          aria-label={`${label}, English`}
          aria-invalid={!!error}
          placeholder={placeholder.en}
          value={value.en}
          onChange={(event) => onChange({ ...value, en: event.target.value })}
        />
        <Input
          id={`${id}-ml`}
          lang="ml"
          aria-label={`${label}, Malayalam`}
          aria-invalid={!!error}
          placeholder={placeholder.ml}
          value={value.ml}
          onChange={(event) => onChange({ ...value, ml: event.target.value })}
        />
      </div>
      {error ? (
        <FieldError>{error}</FieldError>
      ) : (
        <FieldDescription>
          English and Malayalam. Each order uses the one in its language.
        </FieldDescription>
      )}
    </Field>
  )
}

function NextIncrementPreview({ form }: { form: EmployeeForm }) {
  if (Object.keys(validateEmployee(form)).length > 0) return null
  const next = calculateIncrement({
    scaleCode: form.scaleCode,
    presentPay: Number(form.presentPay),
    lastIncrementDate: form.lastIncrementDate,
  })

  return (
    <p className="rounded-lg bg-muted px-3 py-2 text-sm" aria-live="polite">
      {next.ok
        ? `Next increment: Rs ${formatRupees(next.amount)}, pay Rs ${formatRupees(next.newPay)} from ${formatDate(next.effectiveFrom)}.`
        : next.message}
    </p>
  )
}

function EmployeeDialog({
  employee,
  open,
  onOpenChange,
}: {
  /** The employee to edit; undefined to add a new one. */
  employee?: Employee
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [form, setForm] = useState(() =>
    employee ? toEmployeeForm(employee) : emptyEmployeeForm()
  )
  const [errors, setErrors] = useState<EmployeeErrors>({})
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)

  function set<K extends keyof EmployeeForm>(key: K, value: EmployeeForm[K]) {
    const next = { ...form, [key]: value }
    setForm(next)
    if (tried) setErrors(validateEmployee(next))
  }

  async function save() {
    setTried(true)
    setSaving(true)
    try {
      const result = await saveEmployee(form, employee?.id)
      if (result.ok) onOpenChange(false)
      else setErrors(result.errors)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <form
          className="grid gap-5"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            save()
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {employee ? "Edit employee" : "Add employee"}
            </DialogTitle>
            <DialogDescription>
              Saved in this browser, to pick in increment orders.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field data-invalid={!!errors.pen}>
              <FieldLabel htmlFor="employee-pen">PEN</FieldLabel>
              <Input
                id="employee-pen"
                className="sm:max-w-48"
                inputMode="numeric"
                autoComplete="off"
                placeholder="123456"
                aria-invalid={!!errors.pen}
                value={form.pen}
                onChange={(event) => set("pen", event.target.value)}
              />
              <FieldError>{errors.pen}</FieldError>
            </Field>

            <BilingualField
              id="employee-name"
              label="Name"
              placeholder={{ en: "Anitha K. R.", ml: "അനിത കെ. ആർ." }}
              value={form.name}
              error={errors.name}
              onChange={(value) => set("name", value)}
            />
            <BilingualField
              id="employee-designation"
              label="Designation"
              placeholder={{
                en: "Junior Health Inspector Gr. I",
                ml: "ജൂനിയർ ഹെൽത്ത് ഇൻസ്പെക്ടർ ഗ്രേഡ് I",
              }}
              value={form.designation}
              error={errors.designation}
              onChange={(value) => set("designation", value)}
            />

            <div className="grid gap-4 sm:grid-cols-3">
              <Field data-invalid={!!errors.scaleCode}>
                <FieldLabel htmlFor="employee-scale">Scale of pay</FieldLabel>
                <Select
                  items={scaleItems}
                  value={form.scaleCode || null}
                  onValueChange={(value) => value && set("scaleCode", value)}
                >
                  <SelectTrigger
                    id="employee-scale"
                    className="w-full"
                    aria-invalid={!!errors.scaleCode}
                  >
                    <SelectValue placeholder="Pick a scale" />
                  </SelectTrigger>
                  <SelectContent>
                    {scaleItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError>{errors.scaleCode}</FieldError>
              </Field>

              <Field data-invalid={!!errors.presentPay}>
                <FieldLabel htmlFor="employee-pay">
                  Present basic pay
                </FieldLabel>
                <Input
                  id="employee-pay"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={100}
                  placeholder="31100"
                  aria-invalid={!!errors.presentPay}
                  value={form.presentPay}
                  onChange={(event) => set("presentPay", event.target.value)}
                />
                <FieldError>{errors.presentPay}</FieldError>
              </Field>

              <Field data-invalid={!!errors.lastIncrementDate}>
                <FieldLabel htmlFor="employee-last-increment">
                  Last increment
                </FieldLabel>
                <Input
                  id="employee-last-increment"
                  type="date"
                  max={todayIso()}
                  aria-invalid={!!errors.lastIncrementDate}
                  value={form.lastIncrementDate}
                  onChange={(event) =>
                    set("lastIncrementDate", event.target.value)
                  }
                />
                {errors.lastIncrementDate ? (
                  <FieldError>{errors.lastIncrementDate}</FieldError>
                ) : (
                  <FieldDescription>
                    Or the date of joining or promotion.
                  </FieldDescription>
                )}
              </Field>
            </div>
          </FieldGroup>

          <NextIncrementPreview form={form} />

          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={saving}>
              {saving ? <Spinner /> : <Save />}
              {employee ? "Save changes" : "Add employee"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function DeleteDialog({
  employee,
  open,
  onOpenChange,
}: {
  employee?: Employee
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this employee?</DialogTitle>
          <DialogDescription>
            {employee &&
              `${displayText(employee.name)} (PEN ${employee.pen}) will be removed from the list. Orders already made are not changed.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Keep</DialogClose>
          <Button
            variant="destructive"
            onClick={async () => {
              if (employee) await deleteEmployee(employee.id)
              onOpenChange(false)
            }}
          >
            <Trash2 />
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EmployeeGrid({
  rows,
  onEdit,
  onDelete,
}: {
  rows: EmployeeRow[]
  onEdit: (employee: Employee) => void
  onDelete: (employee: Employee) => void
}) {
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 25,
  })
  const [sorting, setSorting] = useState<SortingState>([])
  const today = todayIso()

  const columns = useMemo<ColumnDef<DataGridFeatures, EmployeeRow>[]>(
    () => [
      {
        id: "pen",
        accessorFn: (row) => row.employee.pen,
        header: ({ column }) => (
          <DataGridColumnHeader title="PEN" column={column} />
        ),
        cell: (info) => (
          <span className="tabular-nums">{info.getValue() as string}</span>
        ),
        sortFn: "basic",
        size: 100,
      },
      {
        id: "name",
        accessorFn: (row) => displayText(row.employee.name),
        header: ({ column }) => (
          <DataGridColumnHeader title="Name" column={column} />
        ),
        cell: ({ row }) => <TwoLanguages text={row.original.employee.name} />,
        sortFn: "text",
        size: 200,
      },
      {
        id: "designation",
        accessorFn: (row) => displayText(row.employee.designation),
        header: ({ column }) => (
          <DataGridColumnHeader title="Designation" column={column} />
        ),
        cell: ({ row }) => (
          <TwoLanguages text={row.original.employee.designation} />
        ),
        sortFn: "text",
        size: 220,
      },
      {
        id: "pay",
        accessorFn: (row) => row.employee.presentPay,
        header: ({ column }) => (
          <DataGridColumnHeader title="Scale and pay" column={column} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.employee.scaleCode} · Rs{" "}
            {formatRupees(row.original.employee.presentPay)}
          </span>
        ),
        sortFn: "basic",
        size: 150,
      },
      {
        id: "next",
        accessorFn: (row) => row.nextDate,
        header: ({ column }) => (
          <DataGridColumnHeader title="Next increment" column={column} />
        ),
        cell: ({ row }) => {
          const { nextDate, nextNote } = row.original
          if (!nextDate) {
            return (
              <span className="text-muted-foreground" title={nextNote}>
                None
              </span>
            )
          }
          return (
            <span className="flex items-center gap-2 tabular-nums">
              {formatDate(nextDate)}
              {nextDate <= today && <Badge variant="warning-light">Due</Badge>}
            </span>
          )
        },
        sortFn: "basic",
        size: 150,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const { employee } = row.original
          const name = displayText(employee.name)
          return (
            <div className="flex justify-end gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${name}`}
                onClick={(event) => {
                  event.stopPropagation()
                  onEdit(employee)
                }}
              >
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${name}`}
                onClick={(event) => {
                  event.stopPropagation()
                  onDelete(employee)
                }}
              >
                <Trash2 />
              </Button>
            </div>
          )
        },
        enableSorting: false,
        size: 90,
      },
    ],
    [onEdit, onDelete, today]
  )

  const table = useTable({
    features: dataGridFeatures,
    columns,
    data: rows,
    getRowId: (row: EmployeeRow) => row.employee.id,
    state: { pagination, sorting },
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
  })

  return (
    <DataGrid
      table={table}
      recordCount={rows.length}
      onRowClick={(row) => onEdit(row.employee)}
      emptyMessage="No employee matches the search."
      tableLayout={{ headerBackground: true }}
    >
      <div className="w-full space-y-2.5">
        <DataGridContainer>
          <DataGridScrollArea>
            <DataGridTable />
          </DataGridScrollArea>
        </DataGridContainer>
        {rows.length > pagination.pageSize && <DataGridPagination />}
      </div>
    </DataGrid>
  )
}

/**
 * Which dialog shows, for whom. Closing only clears `open`, so the dialog
 * keeps its text while it fades out.
 */
interface DialogState {
  open: boolean
  /** The employee edited or deleted; undefined when adding. */
  employee?: Employee
  /** New on every opening, so the form starts afresh each time. */
  key: number
}

const closedDialog: DialogState = { open: false, key: 0 }

export function EmployeesPage() {
  const employees = useLiveQuery(listEmployees)
  const [query, setQuery] = useState("")
  const [editing, setEditing] = useState(closedDialog)
  const [deleting, setDeleting] = useState(closedDialog)

  const rows = useMemo(
    () =>
      (employees ?? [])
        .filter((employee) => matches(employee, query.trim()))
        .map(toRow),
    [employees, query]
  )

  const openAdd = () =>
    setEditing(({ key }) => ({ open: true, employee: undefined, key: key + 1 }))
  const openEdit = useCallback(
    (employee: Employee) =>
      setEditing(({ key }) => ({ open: true, employee, key: key + 1 })),
    []
  )
  const openDelete = useCallback(
    (employee: Employee) =>
      setDeleting(({ key }) => ({ open: true, employee, key: key + 1 })),
    []
  )

  const addButton = (
    <Button onClick={openAdd}>
      <UserPlus />
      Add employee
    </Button>
  )

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Employees"
        description="Save employees once and pick them in increment orders. Kept in this browser on this device."
        actions={employees && employees.length > 0 ? addButton : undefined}
      />

      {employees === undefined ? (
        <Skeleton className="h-64" />
      ) : employees.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users />
            </EmptyMedia>
            <EmptyTitle>No employees yet</EmptyTitle>
            <EmptyDescription>
              Add the employees of your office with their scale, pay and last
              increment. The next increment date is worked out for you.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>{addButton}</EmptyContent>
        </Empty>
      ) : (
        <div className="space-y-4">
          <InputGroup className="max-w-sm">
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Search employees"
              placeholder="Search by PEN, name or designation"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </InputGroup>
          <EmployeeGrid rows={rows} onEdit={openEdit} onDelete={openDelete} />
        </div>
      )}

      <EmployeeDialog
        key={editing.key}
        employee={editing.employee}
        open={editing.open}
        onOpenChange={(open) => setEditing((state) => ({ ...state, open }))}
      />
      <DeleteDialog
        employee={deleting.employee}
        open={deleting.open}
        onOpenChange={(open) => setDeleting((state) => ({ ...state, open }))}
      />
    </div>
  )
}
