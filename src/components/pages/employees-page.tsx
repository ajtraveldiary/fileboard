import type {
  ColumnDef,
  PaginationState,
  RowPinningState,
  SortingState,
} from "@tanstack/react-table"
import { useTable } from "@tanstack/react-table"
import { useLiveQuery } from "dexie-react-hooks"
import {
  Check,
  Filter,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react"
import {
  createContext,
  use,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react"

import { PageHeader } from "@/components/page-header"
import { EmployeeTableSkeleton } from "@/components/skeletons"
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
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { calculateIncrement, type IncrementResult } from "@/lib/increment"
import { formatRupees, getScale, getScales } from "@/lib/pay-scales"

/** Row id of the employee being added, before it is saved. */
const NEW_ROW = "new"

const scaleItems = getScales().map((scale) => ({
  value: scale.code,
  label: `${scale.code} · ${formatRupees(scale.min)} – ${formatRupees(scale.max)}`,
}))

type IncrementStatus = "due" | "later" | "none"

const incrementStatuses: { value: IncrementStatus; label: string }[] = [
  { value: "due", label: "Due now" },
  { value: "later", label: "Due later" },
  { value: "none", label: "No increment" },
]

/** One row of the grid. The new row has no saved employee yet. */
interface EmployeeRow {
  id: string
  employee?: Employee
  /** ISO date the next increment is drawn from; "" when there is none. */
  nextDate: string
  nextNote?: string
  status: IncrementStatus
}

function toRow(employee: Employee, today: string): EmployeeRow {
  const next = nextIncrement(employee)
  if (!next.ok) {
    return {
      id: employee.id,
      employee,
      nextDate: "",
      nextNote: next.message,
      status: "none",
    }
  }
  return {
    id: employee.id,
    employee,
    nextDate: next.effectiveFrom,
    status: next.effectiveFrom <= today ? "due" : "later",
  }
}

const newRow: EmployeeRow = { id: NEW_ROW, nextDate: "", status: "none" }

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

/** The next increment worked out from a form, or null while it has problems. */
function previewIncrement(form: EmployeeForm): IncrementResult | null {
  if (Object.keys(validateEmployee(form)).length > 0) return null
  const next = calculateIncrement({
    scaleCode: form.scaleCode,
    presentPay: Number(form.presentPay),
    lastIncrementDate: form.lastIncrementDate,
  })
  return next.ok ? next : null
}

// ---------------------------------------------------------------------------
// Row editing. One row at a time is in edit mode; its cells read the draft
// from this context, so the columns never rebuild while the clerk types.

interface EditState {
  id: string
  form: EmployeeForm
  errors: EmployeeErrors
  /** Errors show only after the first save attempt. */
  tried: boolean
  saving: boolean
}

function startEdit(id: string, form: EmployeeForm): EditState {
  return { id, form, errors: {}, tried: false, saving: false }
}

interface EditApi {
  editing: EditState | null
  set: <K extends keyof EmployeeForm>(key: K, value: EmployeeForm[K]) => void
  save: () => void
  cancel: () => void
  edit: (employee: Employee) => void
  remove: (employee: Employee) => void
}

const EditContext = createContext<EditApi | null>(null)

function useEdit() {
  const api = use(EditContext)
  if (!api) throw new Error("useEdit must be used inside EditContext")
  return api
}

/** The edit API with row `id`'s draft, when that row is in edit mode. */
function useRowDraft(id: string) {
  const api = useEdit()
  return api.editing?.id === id ? { ...api, editing: api.editing } : null
}

/** Enter saves the row, Escape cancels it. */
function useRowKeys() {
  const { save, cancel } = useEdit()
  return (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault()
      save()
    } else if (event.key === "Escape") {
      event.preventDefault()
      cancel()
    }
  }
}

function CellError({ children }: { children?: string }) {
  if (!children) return null
  return (
    <p role="alert" className="text-xs leading-snug text-destructive">
      {children}
    </p>
  )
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

function PenCell({ row }: { row: EmployeeRow }) {
  const draft = useRowDraft(row.id)
  const onKeyDown = useRowKeys()
  if (!draft) {
    return <span className="tabular-nums">{row.employee?.pen}</span>
  }
  const error = draft.editing.errors.pen
  return (
    <div className="grid gap-1">
      <Input
        autoFocus
        inputMode="numeric"
        autoComplete="off"
        aria-label="PEN"
        aria-invalid={!!error}
        placeholder="123456"
        className="h-8"
        value={draft.editing.form.pen}
        onChange={(event) => draft.set("pen", event.target.value)}
        onKeyDown={onKeyDown}
      />
      <CellError>{error}</CellError>
    </div>
  )
}

function BilingualCell({
  row,
  field,
  label,
  placeholder,
}: {
  row: EmployeeRow
  field: "name" | "designation"
  label: string
  placeholder: BilingualText
}) {
  const draft = useRowDraft(row.id)
  const onKeyDown = useRowKeys()
  if (!draft) {
    return row.employee ? <TwoLanguages text={row.employee[field]} /> : null
  }
  const value = draft.editing.form[field]
  const error = draft.editing.errors[field]
  return (
    <div className="grid gap-1">
      <Input
        lang="en"
        aria-label={`${label}, English`}
        aria-invalid={!!error}
        placeholder={placeholder.en}
        className="h-8"
        value={value.en}
        onChange={(event) =>
          draft.set(field, { ...value, en: event.target.value })
        }
        onKeyDown={onKeyDown}
      />
      <Input
        lang="ml"
        aria-label={`${label}, Malayalam`}
        aria-invalid={!!error}
        placeholder={placeholder.ml}
        className="h-8"
        value={value.ml}
        onChange={(event) =>
          draft.set(field, { ...value, ml: event.target.value })
        }
        onKeyDown={onKeyDown}
      />
      <CellError>{error}</CellError>
    </div>
  )
}

function ScaleCell({ row }: { row: EmployeeRow }) {
  const draft = useRowDraft(row.id)
  if (!draft) {
    const scale = row.employee && getScale(row.employee.scaleCode)
    return scale ? (
      <div className="min-w-0">
        <div>{scale.code}</div>
        <div className="truncate text-xs text-muted-foreground tabular-nums">
          {formatRupees(scale.min)} – {formatRupees(scale.max)}
        </div>
      </div>
    ) : null
  }
  const error = draft.editing.errors.scaleCode
  return (
    <div className="grid gap-1">
      <Select
        items={scaleItems}
        value={draft.editing.form.scaleCode || null}
        onValueChange={(value) => value && draft.set("scaleCode", value)}
      >
        <SelectTrigger
          size="sm"
          className="w-full"
          aria-label="Scale of pay"
          aria-invalid={!!error}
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
      <CellError>{error}</CellError>
    </div>
  )
}

function PayCell({ row }: { row: EmployeeRow }) {
  const draft = useRowDraft(row.id)
  const onKeyDown = useRowKeys()
  if (!draft) {
    return row.employee ? (
      <span className="tabular-nums">
        {formatRupees(row.employee.presentPay)}
      </span>
    ) : null
  }
  const error = draft.editing.errors.presentPay
  return (
    <div className="grid gap-1">
      <Input
        type="number"
        inputMode="numeric"
        min={0}
        step={100}
        aria-label="Present basic pay"
        aria-invalid={!!error}
        placeholder="31100"
        className="h-8"
        value={draft.editing.form.presentPay}
        onChange={(event) => draft.set("presentPay", event.target.value)}
        onKeyDown={onKeyDown}
      />
      <CellError>{error}</CellError>
    </div>
  )
}

function LastIncrementCell({ row }: { row: EmployeeRow }) {
  const draft = useRowDraft(row.id)
  const onKeyDown = useRowKeys()
  if (!draft) {
    return row.employee ? (
      <span className="tabular-nums">
        {formatDate(row.employee.lastIncrementDate)}
      </span>
    ) : null
  }
  const error = draft.editing.errors.lastIncrementDate
  return (
    <div className="grid gap-1">
      <Input
        type="date"
        max={todayIso()}
        aria-label="Date of last increment, or of joining or promotion"
        title="Date of last increment, or of joining or promotion"
        aria-invalid={!!error}
        className="h-8"
        value={draft.editing.form.lastIncrementDate}
        onChange={(event) => draft.set("lastIncrementDate", event.target.value)}
        onKeyDown={onKeyDown}
      />
      <CellError>{error}</CellError>
    </div>
  )
}

function NextIncrementCell({ row }: { row: EmployeeRow }) {
  const draft = useRowDraft(row.id)
  if (draft) {
    const next = previewIncrement(draft.editing.form)
    return next ? (
      <span className="text-muted-foreground tabular-nums">
        {formatDate(next.effectiveFrom)}
      </span>
    ) : (
      <span className="text-muted-foreground">—</span>
    )
  }
  if (!row.nextDate) {
    return (
      <span className="text-muted-foreground" title={row.nextNote}>
        None
      </span>
    )
  }
  return (
    <span className="flex items-center gap-2 tabular-nums">
      {formatDate(row.nextDate)}
      {row.status === "due" && <Badge variant="warning-light">Due</Badge>}
    </span>
  )
}

function ActionsCell({ row }: { row: EmployeeRow }) {
  const api = useEdit()
  const draft = useRowDraft(row.id)

  if (draft) {
    const saveLabel = row.id === NEW_ROW ? "Add employee" : "Save changes"
    return (
      <div className="flex justify-end gap-1">
        <Button
          size="icon-sm"
          aria-label={saveLabel}
          title={saveLabel}
          disabled={draft.editing.saving}
          onClick={(event) => {
            event.stopPropagation()
            draft.save()
          }}
        >
          {draft.editing.saving ? <Spinner /> : <Check />}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Cancel"
          title="Cancel"
          onClick={(event) => {
            event.stopPropagation()
            draft.cancel()
          }}
        >
          <X />
        </Button>
      </div>
    )
  }

  const { employee } = row
  if (!employee) return null
  const name = displayText(employee.name)
  const busy = api.editing !== null
  return (
    <div className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Edit ${name}`}
        title="Edit"
        disabled={busy}
        onClick={(event) => {
          event.stopPropagation()
          api.edit(employee)
        }}
      >
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete ${name}`}
        title="Delete"
        disabled={busy}
        onClick={(event) => {
          event.stopPropagation()
          api.remove(employee)
        }}
      >
        <Trash2 />
      </Button>
    </div>
  )
}

const columns: ColumnDef<DataGridFeatures, EmployeeRow>[] = [
  {
    id: "pen",
    accessorFn: (row) => row.employee?.pen ?? "",
    header: ({ column }) => (
      <DataGridColumnHeader title="PEN" column={column} />
    ),
    cell: ({ row }) => <PenCell row={row.original} />,
    sortFn: "basic",
    size: 130,
  },
  {
    id: "name",
    accessorFn: (row) => (row.employee ? displayText(row.employee.name) : ""),
    header: ({ column }) => (
      <DataGridColumnHeader title="Name" column={column} />
    ),
    cell: ({ row }) => (
      <BilingualCell
        row={row.original}
        field="name"
        label="Name"
        placeholder={{ en: "Name in English", ml: "പേര് മലയാളത്തിൽ" }}
      />
    ),
    sortFn: "text",
    size: 220,
  },
  {
    id: "designation",
    accessorFn: (row) =>
      row.employee ? displayText(row.employee.designation) : "",
    header: ({ column }) => (
      <DataGridColumnHeader title="Designation" column={column} />
    ),
    cell: ({ row }) => (
      <BilingualCell
        row={row.original}
        field="designation"
        label="Designation"
        placeholder={{ en: "Designation in English", ml: "തസ്തിക മലയാളത്തിൽ" }}
      />
    ),
    sortFn: "text",
    size: 240,
  },
  {
    id: "scale",
    // By the scale's minimum, so S2 sorts before S10.
    accessorFn: (row) =>
      row.employee ? (getScale(row.employee.scaleCode)?.min ?? 0) : 0,
    header: ({ column }) => (
      <DataGridColumnHeader title="Scale" column={column} />
    ),
    cell: ({ row }) => <ScaleCell row={row.original} />,
    sortFn: "basic",
    size: 170,
  },
  {
    id: "pay",
    accessorFn: (row) => row.employee?.presentPay ?? 0,
    header: ({ column }) => (
      <DataGridColumnHeader title="Basic pay (Rs)" column={column} />
    ),
    cell: ({ row }) => <PayCell row={row.original} />,
    sortFn: "basic",
    size: 130,
  },
  {
    id: "lastIncrement",
    accessorFn: (row) => row.employee?.lastIncrementDate ?? "",
    header: ({ column }) => (
      <DataGridColumnHeader title="Last increment" column={column} />
    ),
    cell: ({ row }) => <LastIncrementCell row={row.original} />,
    sortFn: "basic",
    size: 150,
  },
  {
    id: "next",
    accessorFn: (row) => row.nextDate,
    header: ({ column }) => (
      <DataGridColumnHeader title="Next increment" column={column} />
    ),
    cell: ({ row }) => <NextIncrementCell row={row.original} />,
    sortFn: "basic",
    size: 150,
  },
  {
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => <ActionsCell row={row.original} />,
    enableSorting: false,
    size: 90,
  },
]

// ---------------------------------------------------------------------------
// Toolbar filters.

function CheckboxFilter<T extends string>({
  label,
  options,
  counts,
  selected,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  counts: Partial<Record<T, number>>
  selected: T[]
  onChange: (selected: T[]) => void
}) {
  const shown = options.filter((option) => counts[option.value])

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" />}>
        <Filter />
        {label}
        {selected.length > 0 && (
          <Badge size="sm" variant="info-outline">
            {selected.length}
          </Badge>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-60" align="start">
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        {/* Padding holds the checkboxes' enlarged hit area, which would
            otherwise overflow the list and show a scrollbar. */}
        <div className="-my-2 grid max-h-72 gap-3 overflow-y-auto py-2">
          {shown.map((option) => {
            const id = `filter-${label}-${option.value}`
            return (
              <div key={option.value} className="flex items-center gap-2.5">
                <Checkbox
                  id={id}
                  checked={selected.includes(option.value)}
                  onCheckedChange={(checked) =>
                    onChange(
                      checked
                        ? [...selected, option.value]
                        : selected.filter((value) => value !== option.value)
                    )
                  }
                />
                <Label
                  htmlFor={id}
                  className="flex grow items-center justify-between gap-1.5 font-normal"
                >
                  {option.label}
                  <span className="text-muted-foreground tabular-nums">
                    {counts[option.value]}
                  </span>
                </Label>
              </div>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}

// ---------------------------------------------------------------------------
// Dialogs.

function BilingualValue({ text }: { text: BilingualText }) {
  return (
    <>
      {text.en && <div>{text.en}</div>}
      {text.ml && <div lang="ml">{text.ml}</div>}
    </>
  )
}

/** A position the popup is placed against, in place of an element. */
interface VirtualElement {
  getBoundingClientRect: () => DOMRect
}

/**
 * The spot a row was clicked: the row's top and bottom edges at the click's
 * x. Read live, so the popup follows the row while the page scrolls.
 */
function clickAnchor(row: Element, clientX: number): VirtualElement {
  const offsetX = clientX - row.getBoundingClientRect().left
  return {
    getBoundingClientRect: () => {
      const rect = row.getBoundingClientRect()
      return new DOMRect(rect.left + offsetX, rect.top, 0, rect.height)
    },
  }
}

function DetailsPopover({
  employee,
  anchor,
  open,
  onOpenChange,
  onEdit,
}: {
  employee?: Employee
  anchor?: VirtualElement
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit: (employee: Employee) => void
}) {
  const scale = employee && getScale(employee.scaleCode)
  const next = employee && nextIncrement(employee)

  const details: [string, ReactNode][] = employee
    ? [
        ["PEN", employee.pen],
        ["Name", <BilingualValue text={employee.name} />],
        ["Designation", <BilingualValue text={employee.designation} />],
        [
          "Scale of pay",
          scale
            ? `${scale.code} · Rs ${formatRupees(scale.min)} – ${formatRupees(scale.max)}`
            : employee.scaleCode,
        ],
        ["Basic pay", `Rs ${formatRupees(employee.presentPay)}`],
        ["Last increment", formatDate(employee.lastIncrementDate)],
        [
          "Next increment",
          next?.ok
            ? `Rs ${formatRupees(next.amount)} from ${formatDate(next.effectiveFrom)}, pay Rs ${formatRupees(next.newPay)}`
            : (next?.message ?? "None"),
        ],
      ]
    : []

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverContent anchor={anchor} align="start" className="w-96 gap-3 p-4">
        <PopoverHeader>
          <PopoverTitle>{employee && displayText(employee.name)}</PopoverTitle>
          <PopoverDescription>
            {employee && displayText(employee.designation)}
          </PopoverDescription>
        </PopoverHeader>
        <dl className="grid gap-2">
          {details.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[7rem_1fr] gap-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            size="sm"
            onClick={() => {
              if (!employee) return
              onOpenChange(false)
              onEdit(employee)
            }}
          >
            <Pencil />
            Edit
          </Button>
        </div>
      </PopoverContent>
    </Popover>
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

// ---------------------------------------------------------------------------
// The page.

/** Closing keeps `value`, so a popup keeps its text while it fades out. */
interface DialogState<T> {
  open: boolean
  value?: T
}

function EmployeeTable({ employees }: { employees: Employee[] }) {
  const today = todayIso()
  const [query, setQuery] = useState("")
  const [scaleFilter, setScaleFilter] = useState<string[]>([])
  const [statusFilter, setStatusFilter] = useState<IncrementStatus[]>([])
  const [sorting, setSorting] = useState<SortingState>([])
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 25,
  })
  const [editing, setEditing] = useState<EditState | null>(null)
  const [details, setDetails] = useState<
    DialogState<Employee> & { anchor?: VirtualElement }
  >({ open: false })
  // The row and spot of the last click, read by onRowClick, which gets
  // only the row's data.
  const clicked = useRef<VirtualElement | undefined>(undefined)
  const [deleting, setDeleting] = useState<DialogState<Employee>>({
    open: false,
  })

  const allRows = useMemo(
    () => employees.map((employee) => toRow(employee, today)),
    [employees, today]
  )

  const rows = useMemo(
    () =>
      allRows.filter(
        (row) =>
          row.employee &&
          matches(row.employee, query.trim()) &&
          (scaleFilter.length === 0 ||
            scaleFilter.includes(row.employee.scaleCode)) &&
          (statusFilter.length === 0 || statusFilter.includes(row.status))
      ),
    [allRows, query, scaleFilter, statusFilter]
  )

  const scaleCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const employee of employees) {
      counts[employee.scaleCode] = (counts[employee.scaleCode] ?? 0) + 1
    }
    return counts
  }, [employees])

  const statusCounts = useMemo(() => {
    const counts: Partial<Record<IncrementStatus, number>> = {}
    for (const row of allRows) {
      counts[row.status] = (counts[row.status] ?? 0) + 1
    }
    return counts
  }, [allRows])

  const adding = editing?.id === NEW_ROW
  // The new row is pinned on top, whatever the sort, filters or page.
  const data = useMemo(
    () => (adding ? [newRow, ...rows] : rows),
    [adding, rows]
  )
  const rowPinning: RowPinningState = {
    top: adding ? [NEW_ROW] : [],
    bottom: [],
  }

  const resetPage = () =>
    setPagination((current) => ({ ...current, pageIndex: 0 }))

  const addEmployee = () => setEditing(startEdit(NEW_ROW, emptyEmployeeForm()))

  const api: EditApi = {
    editing,
    set: (key, value) =>
      setEditing((current) => {
        if (!current) return current
        const form = { ...current.form, [key]: value }
        return {
          ...current,
          form,
          errors: current.tried ? validateEmployee(form) : current.errors,
        }
      }),
    save: async () => {
      if (!editing || editing.saving) return
      setEditing({ ...editing, saving: true, tried: true })
      const id = editing.id === NEW_ROW ? undefined : editing.id
      const result = await saveEmployee(editing.form, id)
      setEditing((current) =>
        result.ok || !current
          ? null
          : { ...current, saving: false, errors: result.errors }
      )
    },
    cancel: () => setEditing(null),
    edit: (employee) =>
      setEditing(startEdit(employee.id, toEmployeeForm(employee))),
    remove: (employee) => setDeleting({ open: true, value: employee }),
  }

  const table = useTable({
    features: dataGridFeatures,
    columns,
    data,
    getRowId: (row: EmployeeRow) => row.id,
    state: { pagination, sorting, rowPinning },
    // Saving replaces `data`; without this the grid would jump to page 1.
    autoResetPageIndex: false,
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
  })

  if (employees.length === 0 && !editing) {
    return <EmptyState onAdd={addEmployee} />
  }

  const filtered =
    query.trim() !== "" || scaleFilter.length > 0 || statusFilter.length > 0

  return (
    <EditContext value={api}>
      <DataGrid
        table={table}
        recordCount={rows.length}
        onRowClick={(row) => {
          if (row.employee && editing?.id !== row.id) {
            setDetails({
              open: true,
              value: row.employee,
              anchor: clicked.current,
            })
          }
        }}
        getRowStatus={(row) =>
          row.id === NEW_ROW
            ? "new"
            : editing?.id === row.id
              ? "dirty"
              : undefined
        }
        emptyMessage="No employee matches the search or filters."
        tableLayout={{ headerBackground: true, rowsPinnable: true }}
      >
        <Card
          className="w-full gap-0 py-0"
          onClickCapture={(event) => {
            const row = (event.target as Element).closest("tbody tr")
            clicked.current = row ? clickAnchor(row, event.clientX) : undefined
          }}
        >
          <CardHeader className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <InputGroup className="w-64">
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
                <InputGroupInput
                  type="search"
                  aria-label="Search employees"
                  placeholder="PEN, name or designation"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    resetPage()
                  }}
                />
                {query && (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      aria-label="Clear search"
                      onClick={() => {
                        setQuery("")
                        resetPage()
                      }}
                    >
                      <X />
                    </InputGroupButton>
                  </InputGroupAddon>
                )}
              </InputGroup>
              <CheckboxFilter
                label="Scale"
                options={scaleItems}
                counts={scaleCounts}
                selected={scaleFilter}
                onChange={(value) => {
                  setScaleFilter(value)
                  resetPage()
                }}
              />
              <CheckboxFilter
                label="Increment"
                options={incrementStatuses}
                counts={statusCounts}
                selected={statusFilter}
                onChange={(value) => {
                  setStatusFilter(value)
                  resetPage()
                }}
              />
              {filtered && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setQuery("")
                    setScaleFilter([])
                    setStatusFilter([])
                    resetPage()
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
            <Button onClick={addEmployee} disabled={editing !== null}>
              <UserPlus />
              New employee
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <DataGridContainer className="rounded-none border-x-0">
              <DataGridScrollArea>
                <DataGridTable />
              </DataGridScrollArea>
            </DataGridContainer>
          </CardContent>
          <CardFooter className="border-none bg-transparent px-3.5 py-2">
            <DataGridPagination />
          </CardFooter>
        </Card>
      </DataGrid>

      <DetailsPopover
        employee={details.value}
        anchor={details.anchor}
        open={details.open}
        onOpenChange={(open) => setDetails((state) => ({ ...state, open }))}
        onEdit={api.edit}
      />
      <DeleteDialog
        employee={deleting.value}
        open={deleting.open}
        onOpenChange={(open) => setDeleting((state) => ({ ...state, open }))}
      />
    </EditContext>
  )
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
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
      <EmptyContent>
        <Button onClick={onAdd}>
          <UserPlus />
          New employee
        </Button>
      </EmptyContent>
    </Empty>
  )
}

export function EmployeesPage() {
  const employees = useLiveQuery(listEmployees)

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Employees"
        description="Save employees once and pick them in increment orders. Click a row for details; use the pencil to edit it in place. Kept in this browser on this device."
      />
      {employees === undefined ? (
        <EmployeeTableSkeleton />
      ) : (
        <EmployeeTable employees={employees} />
      )}
    </div>
  )
}
