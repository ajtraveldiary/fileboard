import type {
  ColumnDef,
  PaginationState,
  SortingState,
} from "@tanstack/react-table"
import { useTable } from "@tanstack/react-table"
import { useLiveQuery } from "dexie-react-hooks"
import {
  Filter,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react"
import {
  useMemo,
  useRef,
  useState,
  type FormEvent,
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { ageOn, formatDate, todayIso } from "@/lib/dates"
import type { BilingualText, Employee, Gender } from "@/lib/db"
import {
  deleteEmployee,
  displayText,
  emptyEmployeeForm,
  genders,
  listEmployees,
  nextIncrement,
  retirementAge,
  retirementDate,
  saveEmployee,
  toEmployeeForm,
  validateEmployee,
  type EmployeeErrors,
  type EmployeeForm,
} from "@/lib/employees"
import { formatRupees, getScale, getScales } from "@/lib/pay-scales"

const scaleItems = getScales().map((scale) => ({
  value: scale.code,
  label: `${scale.code} · ${formatRupees(scale.min)} – ${formatRupees(scale.max)}`,
}))

/** Scale choices in the form, with a way back to "not entered". */
const scaleFormItems = [{ value: "", label: "Not entered" }, ...scaleItems]

/** Scale filter choices; "" finds employees whose scale is not entered. */
const scaleFilterItems = [...scaleItems, { value: "", label: "Not entered" }]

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

function NotEntered() {
  return <span className="text-muted-foreground">—</span>
}

const columns: ColumnDef<DataGridFeatures, Employee>[] = [
  {
    id: "pen",
    accessorKey: "pen",
    header: ({ column }) => (
      <DataGridColumnHeader title="PEN" column={column} />
    ),
    cell: ({ row }) => <span className="tabular-nums">{row.original.pen}</span>,
    sortFn: "basic",
    size: 120,
  },
  {
    id: "name",
    accessorFn: (employee) => displayText(employee.name),
    header: ({ column }) => (
      <DataGridColumnHeader title="Name" column={column} />
    ),
    cell: ({ row }) => (
      <div className="truncate">{displayText(row.original.name)}</div>
    ),
    sortFn: "text",
    size: 240,
  },
  {
    id: "designation",
    accessorFn: (employee) => displayText(employee.designation),
    header: ({ column }) => (
      <DataGridColumnHeader title="Designation" column={column} />
    ),
    cell: ({ row }) => (
      <div className="truncate">{displayText(row.original.designation)}</div>
    ),
    sortFn: "text",
    size: 260,
  },
  {
    id: "scale",
    // By the scale's minimum, so S2 sorts before S10.
    accessorFn: (employee) => getScale(employee.scaleCode)?.min ?? 0,
    header: ({ column }) => (
      <DataGridColumnHeader title="Scale of pay" column={column} />
    ),
    cell: ({ row }) => {
      const scale = getScale(row.original.scaleCode)
      if (!scale) return <NotEntered />
      return (
        <div className="min-w-0">
          <div>{scale.code}</div>
          <div className="truncate text-xs text-muted-foreground tabular-nums">
            {formatRupees(scale.min)} – {formatRupees(scale.max)}
          </div>
        </div>
      )
    },
    sortFn: "basic",
    size: 170,
  },
  {
    id: "pay",
    accessorKey: "presentPay",
    header: ({ column }) => (
      <DataGridColumnHeader title="Basic pay (Rs)" column={column} />
    ),
    cell: ({ row }) =>
      row.original.presentPay ? (
        <span className="tabular-nums">
          {formatRupees(row.original.presentPay)}
        </span>
      ) : (
        <NotEntered />
      ),
    sortFn: "basic",
    size: 140,
  },
]

// ---------------------------------------------------------------------------
// Toolbar filter.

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
            const id = `filter-${label}-${option.value || "none"}`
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
// Add / edit form.

function TextField({
  id,
  label,
  error,
  className,
  ...props
}: {
  id: string
  label: string
  error?: string
} & React.ComponentProps<typeof Input>) {
  return (
    <Field data-invalid={error ? true : undefined} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} aria-invalid={!!error} {...props} />
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}

function GenderField({
  value,
  error,
  onChange,
}: {
  value: Gender | ""
  error?: string
  onChange: (value: Gender) => void
}) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel id="employee-gender-label">Gender</FieldLabel>
      <RadioGroup
        aria-labelledby="employee-gender-label"
        value={value}
        onValueChange={(next) => onChange(next as Gender)}
        className="flex h-8 items-center gap-6"
      >
        {genders.map((gender) => {
          const id = `employee-gender-${gender.value}`
          return (
            <div key={gender.value} className="flex items-center gap-2">
              <RadioGroupItem
                id={id}
                value={gender.value}
                aria-invalid={!!error}
              />
              <Label htmlFor={id} className="font-normal">
                {gender.label}
                <span className="text-muted-foreground">({gender.title})</span>
              </Label>
            </div>
          )
        })}
      </RadioGroup>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}

/**
 * The form inside the add / edit dialog. Adding asks only the general
 * details; editing shows every detail, Malayalam and pay included.
 */
function EmployeeFormBody({
  employee,
  onSaved,
}: {
  employee?: Employee
  onSaved: () => void
}) {
  const adding = !employee
  const [form, setForm] = useState<EmployeeForm>(() =>
    employee ? toEmployeeForm(employee) : emptyEmployeeForm()
  )
  const [errors, setErrors] = useState<EmployeeErrors>({})
  // Errors show only after the first save attempt.
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)

  function set<K extends keyof EmployeeForm>(key: K, value: EmployeeForm[K]) {
    const next = { ...form, [key]: value }
    setForm(next)
    if (tried) setErrors(validateEmployee(next))
  }

  function setText(
    key: "name" | "designation",
    language: keyof BilingualText,
    value: string
  ) {
    set(key, { ...form[key], [language]: value })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setTried(true)
    setSaving(true)
    const result = await saveEmployee(form, employee?.id)
    setSaving(false)
    if (result.ok) onSaved()
    else setErrors(result.errors)
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <DialogHeader>
        <DialogTitle>{adding ? "New employee" : "Edit employee"}</DialogTitle>
        <DialogDescription>
          {adding
            ? "General details only. The Malayalam name and the pay details can be added later from the employee's details, and the orders you make fill them in too."
            : "Malayalam and pay details are optional. Orders you make also update them."}
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="employee-pen"
          label="PEN"
          autoFocus
          inputMode="numeric"
          autoComplete="off"
          placeholder="123456"
          value={form.pen}
          error={errors.pen}
          onChange={(event) => set("pen", event.target.value)}
        />
        <TextField
          id="employee-name-en"
          label={adding ? "Name" : "Name in English"}
          lang="en"
          placeholder="Name in English"
          value={form.name.en}
          error={errors.name}
          onChange={(event) => setText("name", "en", event.target.value)}
          className={adding ? "sm:col-span-2" : "sm:col-start-1"}
        />
        {!adding && (
          <TextField
            id="employee-name-ml"
            label="Name in Malayalam"
            lang="ml"
            placeholder="പേര് മലയാളത്തിൽ"
            value={form.name.ml}
            onChange={(event) => setText("name", "ml", event.target.value)}
          />
        )}
        <TextField
          id="employee-designation-en"
          label={adding ? "Designation" : "Designation in English"}
          lang="en"
          placeholder="Designation in English"
          value={form.designation.en}
          error={errors.designation}
          onChange={(event) => setText("designation", "en", event.target.value)}
          className={adding ? "sm:col-span-2" : undefined}
        />
        {!adding && (
          <TextField
            id="employee-designation-ml"
            label="Designation in Malayalam"
            lang="ml"
            placeholder="തസ്തിക മലയാളത്തിൽ"
            value={form.designation.ml}
            onChange={(event) =>
              setText("designation", "ml", event.target.value)
            }
          />
        )}
        <GenderField
          value={form.gender}
          error={errors.gender}
          onChange={(value) => set("gender", value)}
        />
        <TextField
          id="employee-dob"
          label="Date of birth"
          type="date"
          max={todayIso()}
          value={form.dateOfBirth}
          error={errors.dateOfBirth}
          onChange={(event) => set("dateOfBirth", event.target.value)}
        />
      </div>

      {!adding && (
        <FieldSet className="gap-3">
          <FieldLegend variant="label">Pay</FieldLegend>
          <FieldDescription className="-mt-2">
            Optional. Needed for increment orders, which fill them in too.
          </FieldDescription>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field data-invalid={errors.scaleCode ? true : undefined}>
              <FieldLabel htmlFor="employee-scale">Scale of pay</FieldLabel>
              <Select
                items={scaleFormItems}
                value={form.scaleCode}
                onValueChange={(value) => set("scaleCode", value ?? "")}
              >
                <SelectTrigger
                  id="employee-scale"
                  className="w-full"
                  aria-invalid={!!errors.scaleCode}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {scaleFormItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.scaleCode && <FieldError>{errors.scaleCode}</FieldError>}
            </Field>
            <TextField
              id="employee-pay"
              label="Basic pay (Rs)"
              type="number"
              inputMode="numeric"
              min={0}
              step={100}
              placeholder="31100"
              value={form.presentPay}
              error={errors.presentPay}
              onChange={(event) => set("presentPay", event.target.value)}
            />
            <TextField
              id="employee-last-increment"
              label="Last increment"
              title="Date of last increment, or of joining or promotion"
              type="date"
              max={todayIso()}
              value={form.lastIncrementDate}
              error={errors.lastIncrementDate}
              onChange={(event) => set("lastIncrementDate", event.target.value)}
            />
          </div>
        </FieldSet>
      )}

      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={saving}>
          {saving ? <Spinner /> : adding ? <UserPlus /> : null}
          {adding ? "Add employee" : "Save changes"}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** What the add / edit dialog shows. A new `key` starts a fresh form. */
interface FormDialogState {
  open: boolean
  /** The employee being edited; none when adding. */
  employee?: Employee
  key: number
}

function EmployeeDialog({
  state,
  onOpenChange,
}: {
  state: FormDialogState
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={state.open} onOpenChange={onOpenChange}>
      <DialogContent
        className={
          state.employee
            ? "max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl"
            : "max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
        }
      >
        <EmployeeFormBody
          key={state.key}
          employee={state.employee}
          onSaved={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Details popup and delete dialog.

function BilingualValue({ text }: { text: BilingualText }) {
  if (!text.en && !text.ml) return <NotEntered />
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

function employeeDetails(employee: Employee): [string, ReactNode][] {
  const today = todayIso()
  const gender = genders.find((item) => item.value === employee.gender)
  const scale = getScale(employee.scaleCode)
  const next = nextIncrement(employee)
  const birth = employee.dateOfBirth

  return [
    ["PEN", employee.pen],
    ["Name", <BilingualValue text={employee.name} />],
    ["Designation", <BilingualValue text={employee.designation} />],
    ["Gender", gender ? `${gender.label} (${gender.title})` : <NotEntered />],
    [
      "Date of birth",
      birth ? (
        `${formatDate(birth)} (age ${ageOn(birth, today)})`
      ) : (
        <NotEntered />
      ),
    ],
    [
      "Retirement",
      birth ? (
        `${formatDate(retirementDate(birth))} (at ${retirementAge})`
      ) : (
        <NotEntered />
      ),
    ],
    [
      "Scale of pay",
      scale ? (
        `${scale.code} · Rs ${formatRupees(scale.min)} – ${formatRupees(scale.max)}`
      ) : (
        <NotEntered />
      ),
    ],
    [
      "Basic pay",
      employee.presentPay ? (
        `Rs ${formatRupees(employee.presentPay)}`
      ) : (
        <NotEntered />
      ),
    ],
    [
      "Last increment",
      employee.lastIncrementDate ? (
        formatDate(employee.lastIncrementDate)
      ) : (
        <NotEntered />
      ),
    ],
    [
      "Next increment",
      next === null ? (
        <span className="text-muted-foreground">
          Needs scale, basic pay and last increment
        </span>
      ) : next.ok ? (
        `Rs ${formatRupees(next.amount)} from ${formatDate(next.effectiveFrom)}, pay Rs ${formatRupees(next.newPay)}`
      ) : (
        next.message
      ),
    ],
  ]
}

function DetailsPopover({
  employee,
  anchor,
  open,
  onOpenChange,
  onEdit,
  onDelete,
}: {
  employee?: Employee
  anchor?: VirtualElement
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit: (employee: Employee) => void
  onDelete: (employee: Employee) => void
}) {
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
          {employee &&
            employeeDetails(employee).map(([label, value]) => (
              <div key={label} className="grid grid-cols-[7rem_1fr] gap-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="tabular-nums">{value}</dd>
              </div>
            ))}
        </dl>
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => {
              if (!employee) return
              onOpenChange(false)
              onDelete(employee)
            }}
          >
            <Trash2 />
            Delete
          </Button>
          <div className="flex gap-2">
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

function EmployeeTable({
  employees,
  onAdd,
  onEdit,
}: {
  employees: Employee[]
  onAdd: () => void
  onEdit: (employee: Employee) => void
}) {
  const [query, setQuery] = useState("")
  const [scaleFilter, setScaleFilter] = useState<string[]>([])
  const [sorting, setSorting] = useState<SortingState>([])
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 25,
  })
  const [details, setDetails] = useState<
    DialogState<Employee> & { anchor?: VirtualElement }
  >({ open: false })
  // The row and spot of the last click, read by onRowClick, which gets
  // only the row's data.
  const clicked = useRef<VirtualElement | undefined>(undefined)
  const [deleting, setDeleting] = useState<DialogState<Employee>>({
    open: false,
  })

  const rows = useMemo(
    () =>
      employees.filter(
        (employee) =>
          matches(employee, query.trim()) &&
          (scaleFilter.length === 0 || scaleFilter.includes(employee.scaleCode))
      ),
    [employees, query, scaleFilter]
  )

  const scaleCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const employee of employees) {
      counts[employee.scaleCode] = (counts[employee.scaleCode] ?? 0) + 1
    }
    return counts
  }, [employees])

  // The popup shows the saved record, so an edit shows up in it at once.
  const shown =
    details.value &&
    (employees.find((employee) => employee.id === details.value?.id) ??
      details.value)

  const resetPage = () =>
    setPagination((current) => ({ ...current, pageIndex: 0 }))

  const table = useTable({
    features: dataGridFeatures,
    columns,
    data: rows,
    getRowId: (employee: Employee) => employee.id,
    state: { pagination, sorting },
    // Saving replaces the data; without this the grid would jump to page 1.
    autoResetPageIndex: false,
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
  })

  const filtered = query.trim() !== "" || scaleFilter.length > 0

  return (
    <>
      <DataGrid
        table={table}
        recordCount={rows.length}
        onRowClick={(employee) =>
          setDetails({ open: true, value: employee, anchor: clicked.current })
        }
        emptyMessage="No employee matches the search or filter."
        tableLayout={{ headerBackground: true }}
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
                options={scaleFilterItems}
                counts={scaleCounts}
                selected={scaleFilter}
                onChange={(value) => {
                  setScaleFilter(value)
                  resetPage()
                }}
              />
              {filtered && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setQuery("")
                    setScaleFilter([])
                    resetPage()
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
            <Button onClick={onAdd}>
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
        employee={shown}
        anchor={details.anchor}
        open={details.open}
        onOpenChange={(open) => setDetails((state) => ({ ...state, open }))}
        onEdit={onEdit}
        onDelete={(employee) => setDeleting({ open: true, value: employee })}
      />
      <DeleteDialog
        employee={deleting.value}
        open={deleting.open}
        onOpenChange={(open) => setDeleting((state) => ({ ...state, open }))}
      />
    </>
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
          Add the employees of your office with their PEN, name, designation,
          gender and date of birth. Pay details can be added later.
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
  const [form, setForm] = useState<FormDialogState>({ open: false, key: 0 })

  const openForm = (employee?: Employee) =>
    setForm((current) => ({ open: true, employee, key: current.key + 1 }))

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Employees"
        description="Save employees once and pick them in orders. Click a row to see all details and edit them. Kept in this browser on this device."
      />
      {employees === undefined ? (
        <EmployeeTableSkeleton />
      ) : employees.length === 0 ? (
        <EmptyState onAdd={() => openForm()} />
      ) : (
        <EmployeeTable
          employees={employees}
          onAdd={() => openForm()}
          onEdit={openForm}
        />
      )}
      <EmployeeDialog
        state={form}
        onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
      />
    </div>
  )
}
