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
  Layers,
  Pencil,
  Search,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react"
import {
  createContext,
  use,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react"

import { NumberInput } from "@/components/number-input"
import { PageHeader } from "@/components/page-header"
import { EmployeeTableSkeleton } from "@/components/skeletons"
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
import {
  createFilterQuery,
  Filters,
  flattenFilterConditions,
  type FilterField,
  type FilterQuery,
} from "@/components/reui/filters/filters"
import type { FilterCondition } from "@/components/reui/filters/filters-query"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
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

/** Row id of the employee being added, before it is saved. */
const NEW_ROW = "new"

/** One row of the grid. The new row has no saved employee yet. */
interface EmployeeRow {
  id: string
  employee?: Employee
}

const newRow: EmployeeRow = { id: NEW_ROW }

const genderItems = genders.map((gender) => ({
  value: gender.value,
  label: `${gender.label} (${gender.title})`,
}))

// ---------------------------------------------------------------------------
// The new row. Its cells read the draft from this context, so the columns
// never rebuild while the clerk types.

interface Draft {
  form: EmployeeForm
  errors: EmployeeErrors
  /** Errors show only after the first save attempt. */
  tried: boolean
  saving: boolean
}

interface DraftApi {
  draft: Draft
  set: <K extends keyof EmployeeForm>(key: K, value: EmployeeForm[K]) => void
  save: () => void
  cancel: () => void
}

const DraftContext = createContext<DraftApi | null>(null)

function useDraft() {
  const api = use(DraftContext)
  if (!api) throw new Error("useDraft must be used inside DraftContext")
  return api
}

/** Enter saves the new row, Escape cancels it. */
function useDraftKeys() {
  const { save, cancel } = useDraft()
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

function DraftInput({
  field,
  label,
  ...props
}: {
  field: "pen" | "dateOfBirth"
  label: string
} & React.ComponentProps<typeof Input>) {
  const { draft, set } = useDraft()
  const onKeyDown = useDraftKeys()
  const error = draft.errors[field]
  return (
    <div className="grid gap-1">
      <Input
        aria-label={label}
        aria-invalid={!!error}
        className="h-8"
        value={draft.form[field]}
        onChange={(event) => set(field, event.target.value)}
        onKeyDown={onKeyDown}
        {...props}
      />
      <CellError>{error}</CellError>
    </div>
  )
}

function DraftEnglishInput({
  field,
  label,
  placeholder,
}: {
  field: "name" | "designation"
  label: string
  placeholder: string
}) {
  const { draft, set } = useDraft()
  const onKeyDown = useDraftKeys()
  const value = draft.form[field]
  const error = draft.errors[field]
  return (
    <div className="grid gap-1">
      <Input
        lang="en"
        aria-label={label}
        aria-invalid={!!error}
        placeholder={placeholder}
        className="h-8"
        value={value.en}
        onChange={(event) => set(field, { ...value, en: event.target.value })}
        onKeyDown={onKeyDown}
      />
      <CellError>{error}</CellError>
    </div>
  )
}

function DraftGenderSelect() {
  const { draft, set } = useDraft()
  const error = draft.errors.gender
  return (
    <div className="grid gap-1">
      <Select
        items={genderItems}
        value={draft.form.gender || null}
        onValueChange={(value) => value && set("gender", value)}
      >
        <SelectTrigger
          size="sm"
          className="w-full"
          aria-label="Gender"
          aria-invalid={!!error}
        >
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          {genderItems.map((item) => (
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

function DraftActions() {
  const { draft, save, cancel } = useDraft()
  return (
    <div className="flex justify-end gap-1">
      <Button
        size="icon-sm"
        aria-label="Add employee"
        title="Add employee"
        disabled={draft.saving}
        onClick={(event) => {
          event.stopPropagation()
          save()
        }}
      >
        {draft.saving ? <Spinner /> : <Check />}
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Cancel"
        title="Cancel"
        onClick={(event) => {
          event.stopPropagation()
          cancel()
        }}
      >
        <X />
      </Button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Columns. Each cell shows the saved employee, or an input on the new row.

const columns: ColumnDef<DataGridFeatures, EmployeeRow>[] = [
  {
    id: "pen",
    accessorFn: (row) => row.employee?.pen ?? "",
    header: ({ column }) => (
      <DataGridColumnHeader title="PEN" column={column} />
    ),
    cell: ({ row }) => {
      const { employee } = row.original
      if (employee) return <span className="tabular-nums">{employee.pen}</span>
      return (
        <DraftInput
          field="pen"
          label="PEN"
          autoFocus
          inputMode="numeric"
          autoComplete="off"
          placeholder="123456"
        />
      )
    },
    sortFn: "basic",
    size: 120,
  },
  {
    id: "name",
    accessorFn: (row) => (row.employee ? displayText(row.employee.name) : ""),
    header: ({ column }) => (
      <DataGridColumnHeader title="Name" column={column} />
    ),
    cell: ({ row }) => {
      const { employee } = row.original
      if (employee) {
        return <div className="truncate">{displayText(employee.name)}</div>
      }
      return (
        <DraftEnglishInput
          field="name"
          label="Name"
          placeholder="Name in English"
        />
      )
    },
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
    cell: ({ row }) => {
      const { employee } = row.original
      if (employee) {
        return (
          <div className="truncate">{displayText(employee.designation)}</div>
        )
      }
      return (
        <DraftEnglishInput
          field="designation"
          label="Designation"
          placeholder="Designation in English"
        />
      )
    },
    sortFn: "text",
    size: 240,
  },
  {
    id: "gender",
    accessorFn: (row) => row.employee?.gender ?? "",
    header: ({ column }) => (
      <DataGridColumnHeader title="Gender" column={column} />
    ),
    cell: ({ row }) => {
      const { employee } = row.original
      if (!employee) return <DraftGenderSelect />
      const gender = genders.find((item) => item.value === employee.gender)
      return gender ? gender.label : <NotEntered />
    },
    sortFn: "basic",
    size: 140,
  },
  {
    id: "dateOfBirth",
    accessorFn: (row) => row.employee?.dateOfBirth ?? "",
    header: ({ column }) => (
      <DataGridColumnHeader title="Date of birth" column={column} />
    ),
    cell: ({ row }) => {
      const { employee } = row.original
      if (!employee) {
        return (
          <DraftInput
            field="dateOfBirth"
            label="Date of birth"
            type="date"
            max={todayIso()}
          />
        )
      }
      return employee.dateOfBirth ? (
        <span className="tabular-nums">{formatDate(employee.dateOfBirth)}</span>
      ) : (
        <NotEntered />
      )
    },
    sortFn: "basic",
    size: 150,
  },
  {
    id: "scale",
    // By the scale's minimum, so S2 sorts before S10.
    accessorFn: (row) =>
      row.employee ? (getScale(row.employee.scaleCode)?.min ?? 0) : 0,
    header: ({ column }) => (
      <DataGridColumnHeader title="Scale of pay" column={column} />
    ),
    cell: ({ row }) => {
      const { employee } = row.original
      if (!employee) return null
      const scale = getScale(employee.scaleCode)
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
    size: 160,
  },
  {
    id: "pay",
    accessorFn: (row) => row.employee?.presentPay ?? 0,
    header: ({ column }) => (
      <DataGridColumnHeader title="Basic pay (Rs)" column={column} />
    ),
    cell: ({ row }) => {
      const { employee } = row.original
      if (!employee) return null
      return employee.presentPay ? (
        <span className="tabular-nums">
          {formatRupees(employee.presentPay)}
        </span>
      ) : (
        <NotEntered />
      )
    },
    sortFn: "basic",
    size: 130,
  },
  {
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => (row.original.employee ? null : <DraftActions />),
    enableSorting: false,
    size: 90,
  },
]

// ---------------------------------------------------------------------------
// Toolbar filters (ReUI Filters). "Not entered" is the "is empty" condition.

/** Filter fields, offering only the values some employee has. */
function filterFields(
  scaleCounts: Record<string, number>,
  genderCounts: Record<string, number>
): FilterField[] {
  const countText = (count = 0) => `${count} employee${count === 1 ? "" : "s"}`

  return [
    {
      id: "scale",
      label: "Scale",
      icon: <Layers />,
      type: "select",
      defaultOperator: "is_any_of",
      options: scaleItems
        .filter((item) => scaleCounts[item.value])
        .map((item) => ({
          ...item,
          description: countText(scaleCounts[item.value]),
        })),
    },
    {
      id: "gender",
      label: "Gender",
      icon: <User />,
      type: "select",
      defaultOperator: "is",
      searchable: false,
      options: genderItems.map((item) => ({
        ...item,
        description: countText(genderCounts[item.value]),
      })),
    },
  ]
}

const filterValue: Record<string, (employee: Employee) => string> = {
  scale: (employee) => employee.scaleCode,
  gender: (employee) => employee.gender,
}

function matchesCondition(employee: Employee, condition: FilterCondition) {
  const value = filterValue[condition.field]?.(employee) ?? ""
  const picked = condition.values as string[]
  let result: boolean
  switch (condition.operator) {
    case "is":
    case "is_any_of":
      // A condition with nothing picked yet filters nothing.
      result = picked.length === 0 || picked.includes(value)
      break
    case "is_not":
    case "is_none_of":
      result = !picked.includes(value)
      break
    case "empty":
      result = value === ""
      break
    case "not_empty":
      result = value !== ""
      break
    default:
      result = true
  }
  return condition.negated ? !result : result
}

// ---------------------------------------------------------------------------
// Edit form.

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

/** The form inside the edit dialog: every detail, Malayalam and pay included. */
function EmployeeFormBody({
  employee,
  onSaved,
}: {
  employee: Employee
  onSaved: () => void
}) {
  const [form, setForm] = useState<EmployeeForm>(() => toEmployeeForm(employee))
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
    const result = await saveEmployee(form, employee.id)
    setSaving(false)
    if (result.ok) onSaved()
    else setErrors(result.errors)
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <DialogHeader>
        <DialogTitle>Edit employee</DialogTitle>
        <DialogDescription>
          Malayalam and pay details are optional. Orders you make also update
          them.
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
          label="Name in English"
          lang="en"
          placeholder="Name in English"
          value={form.name.en}
          error={errors.name}
          onChange={(event) => setText("name", "en", event.target.value)}
          className="sm:col-start-1"
        />
        <TextField
          id="employee-name-ml"
          label="Name in Malayalam"
          lang="ml"
          placeholder="പേര് മലയാളത്തിൽ"
          value={form.name.ml}
          onChange={(event) => setText("name", "ml", event.target.value)}
        />
        <TextField
          id="employee-designation-en"
          label="Designation in English"
          lang="en"
          placeholder="Designation in English"
          value={form.designation.en}
          error={errors.designation}
          onChange={(event) => setText("designation", "en", event.target.value)}
        />
        <TextField
          id="employee-designation-ml"
          label="Designation in Malayalam"
          lang="ml"
          placeholder="തസ്തിക മലയാളത്തിൽ"
          value={form.designation.ml}
          onChange={(event) => setText("designation", "ml", event.target.value)}
        />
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
          <Field data-invalid={errors.presentPay ? true : undefined}>
            <FieldLabel htmlFor="employee-pay">Basic pay (Rs)</FieldLabel>
            <NumberInput
              id="employee-pay"
              step={100}
              placeholder="31,100"
              value={form.presentPay}
              invalid={!!errors.presentPay}
              onValueChange={(value) => set("presentPay", value)}
            />
            {errors.presentPay && <FieldError>{errors.presentPay}</FieldError>}
          </Field>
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

      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={saving}>
          {saving && <Spinner />}
          Save changes
        </Button>
      </DialogFooter>
    </form>
  )
}

/** What the edit dialog shows. A new `key` starts a fresh form. */
interface FormDialogState {
  open: boolean
  /** The employee being edited; kept while the dialog closes. */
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
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        {state.employee && (
          <EmployeeFormBody
            key={state.key}
            employee={state.employee}
            onSaved={() => onOpenChange(false)}
          />
        )}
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

function startDraft(): Draft {
  return { form: emptyEmployeeForm(), errors: {}, tried: false, saving: false }
}

function EmployeeTable({
  employees,
  onEdit,
}: {
  employees: Employee[]
  onEdit: (employee: Employee) => void
}) {
  const [query, setQuery] = useState("")
  const [filterQuery, setFilterQuery] = useState<FilterQuery>(() =>
    createFilterQuery()
  )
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
  // The employee being added in the new row at the top, if any.
  const [draft, setDraft] = useState<Draft | null>(null)

  const conditions = useMemo(
    () => flattenFilterConditions(filterQuery),
    [filterQuery]
  )

  const rows = useMemo(
    () =>
      employees
        .filter(
          (employee) =>
            matches(employee, query.trim()) &&
            conditions.every((condition) =>
              matchesCondition(employee, condition)
            )
        )
        .map((employee): EmployeeRow => ({ id: employee.id, employee })),
    [employees, query, conditions]
  )

  const adding = draft !== null
  // The new row is pinned on top, whatever the sort, filter or page.
  const data = useMemo(
    () => (adding ? [newRow, ...rows] : rows),
    [adding, rows]
  )
  const rowPinning: RowPinningState = {
    top: adding ? [NEW_ROW] : [],
    bottom: [],
  }

  const draftApi: DraftApi | null = draft && {
    draft,
    set: (key, value) =>
      setDraft((current) => {
        if (!current) return current
        const form = { ...current.form, [key]: value }
        return {
          ...current,
          form,
          errors: current.tried ? validateEmployee(form) : current.errors,
        }
      }),
    save: async () => {
      if (draft.saving) return
      setDraft({ ...draft, saving: true, tried: true })
      const result = await saveEmployee(draft.form)
      setDraft((current) =>
        result.ok || !current
          ? null
          : { ...current, saving: false, errors: result.errors }
      )
    },
    cancel: () => setDraft(null),
  }

  const fields = useMemo(() => {
    const scaleCounts: Record<string, number> = {}
    const genderCounts: Record<string, number> = {}
    for (const employee of employees) {
      scaleCounts[employee.scaleCode] =
        (scaleCounts[employee.scaleCode] ?? 0) + 1
      genderCounts[employee.gender] = (genderCounts[employee.gender] ?? 0) + 1
    }
    return filterFields(scaleCounts, genderCounts)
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
    data,
    getRowId: (row: EmployeeRow) => row.id,
    state: { pagination, sorting, rowPinning },
    // Saving replaces the data; without this the grid would jump to page 1.
    autoResetPageIndex: false,
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
  })

  const filtered = query.trim() !== "" || filterQuery.rules.length > 0

  return (
    <DraftContext value={draftApi}>
      <DataGrid
        table={table}
        recordCount={rows.length}
        onRowClick={(row) => {
          if (row.employee) {
            setDetails({
              open: true,
              value: row.employee,
              anchor: clicked.current,
            })
          }
        }}
        getRowStatus={(row) => (row.id === NEW_ROW ? "new" : undefined)}
        emptyMessage={
          employees.length === 0
            ? "No employees yet. Click New employee to add the first one."
            : "No employee matches the search or filter."
        }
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
              <Filters
                fields={fields}
                query={filterQuery}
                onQueryChange={(next) => {
                  setFilterQuery(next)
                  resetPage()
                }}
              />
              {filtered && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setQuery("")
                    setFilterQuery(createFilterQuery())
                    resetPage()
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
            <Button onClick={() => setDraft(startDraft())} disabled={adding}>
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
    </DraftContext>
  )
}

export function EmployeesPage() {
  const employees = useLiveQuery(listEmployees)
  const [form, setForm] = useState<FormDialogState>({ open: false, key: 0 })

  const openForm = (employee: Employee) =>
    setForm((current) => ({ open: true, employee, key: current.key + 1 }))

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Employees"
        description="Save employees once and pick them in orders. Click a row to see all details and edit them. Kept in this browser on this device."
      />
      {employees === undefined ? (
        <EmployeeTableSkeleton />
      ) : (
        <EmployeeTable employees={employees} onEdit={openForm} />
      )}
      <EmployeeDialog
        state={form}
        onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
      />
    </div>
  )
}
