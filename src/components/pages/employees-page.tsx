import { useLiveQuery } from "dexie-react-hooks"
import { Layers, User, UserPlus, Users } from "lucide-react"
import { useMemo, useState, type ReactNode } from "react"

import { NumberInput } from "@/components/number-input"
import { PageHeader } from "@/components/page-header"
import {
  DeleteDialog,
  DetailsPopover,
  DraftActions,
  DraftInput,
  DraftSelect,
  EditDialog,
  type EditState,
  NotEntered,
  openEdit,
  type PopupState,
  type RecordColumns,
  RecordTable,
  RowOpener,
} from "@/components/record-table"
import { SelectField } from "@/components/select-field"
import { EmployeeTableSkeleton } from "@/components/skeletons"
import {
  FieldHelp,
  FieldTitle,
  helpId,
  TextField,
} from "@/components/text-field"
import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header"
import {
  createFilterQuery,
  Filters,
  flattenFilterConditions,
  type FilterField,
  type FilterQuery,
} from "@/components/reui/filters/filters"
import type { FilterCondition } from "@/components/reui/filters/filters-query"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useNavigationSearch } from "@/hooks/use-navigation-search"
import { addYears, ageOn, formatDate, todayIso } from "@/lib/dates"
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
} from "@/lib/employees"
import { formatRupees, getScale, getScales, scaleLabel } from "@/lib/pay-scales"

const scaleItems = getScales().map((scale) => ({
  value: scale.code,
  label: scaleLabel(scale),
}))

const genderItems = genders.map((gender) => ({
  value: gender.value,
  label: `${gender.label} (${gender.title})`,
}))

const search = {
  label: "Search employees",
  placeholder: "PEN, name or designation",
  text: (employee: Employee) =>
    [
      employee.pen,
      employee.name.en,
      employee.name.ml,
      employee.designation.en,
      employee.designation.ml,
      employee.scaleCode,
    ].join(" "),
}

// ---------------------------------------------------------------------------
// Columns. Each cell shows the saved employee, or an input on the new row.

const columns: RecordColumns<Employee> = [
  {
    id: "pen",
    accessorFn: (row) => row.record?.pen ?? "",
    header: ({ column }) => (
      <DataGridColumnHeader title="PEN" column={column} />
    ),
    cell: ({ row }) => {
      const { record: employee } = row.original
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
    accessorFn: (row) => (row.record ? displayText(row.record.name) : ""),
    header: ({ column }) => (
      <DataGridColumnHeader title="Name" column={column} />
    ),
    cell: ({ row }) => {
      const { record: employee } = row.original
      if (employee) {
        const designation = displayText(employee.designation)
        return (
          <RowOpener>
            <span className="block truncate">{displayText(employee.name)}</span>
            {/* Phones show this column alone: PEN and designation here. */}
            <span className="block truncate text-xs text-muted-foreground tabular-nums md:hidden">
              {employee.pen}
              {designation && ` · ${designation}`}
            </span>
          </RowOpener>
        )
      }
      return (
        <DraftInput
          field="name"
          language="en"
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
      row.record ? displayText(row.record.designation) : "",
    header: ({ column }) => (
      <DataGridColumnHeader title="Designation" column={column} />
    ),
    cell: ({ row }) => {
      const { record: employee } = row.original
      if (employee) {
        return (
          <div className="truncate">{displayText(employee.designation)}</div>
        )
      }
      return (
        <DraftInput
          field="designation"
          language="en"
          label="Designation"
          placeholder="Designation in English"
        />
      )
    },
    sortFn: "text",
    size: 240,
  },
  {
    // Name with the designation under it. Optional: the new row leaves it to
    // the edit dialog and to Malayalam orders, which fill it in.
    id: "malayalam",
    accessorFn: (row) => row.record?.name.ml ?? "",
    header: ({ column }) => (
      <DataGridColumnHeader title="Malayalam" column={column} />
    ),
    cell: ({ row }) => {
      const { record: employee } = row.original
      if (!employee) return null
      const { name, designation } = employee
      if (!name.ml && !designation.ml) return <NotEntered />
      return (
        <div lang="ml" className="min-w-0">
          <div className="truncate">{name.ml || <NotEntered />}</div>
          {designation.ml && (
            <div className="truncate text-xs text-muted-foreground">
              {designation.ml}
            </div>
          )}
        </div>
      )
    },
    sortFn: "text",
    size: 240,
  },
  {
    id: "gender",
    accessorFn: (row) => row.record?.gender ?? "",
    header: ({ column }) => (
      <DataGridColumnHeader title="Gender" column={column} />
    ),
    cell: ({ row }) => {
      const { record: employee } = row.original
      if (!employee) {
        return <DraftSelect field="gender" label="Gender" items={genderItems} />
      }
      const gender = genders.find((item) => item.value === employee.gender)
      return gender ? gender.label : <NotEntered />
    },
    sortFn: "basic",
    size: 140,
  },
  {
    id: "dateOfBirth",
    accessorFn: (row) => row.record?.dateOfBirth ?? "",
    header: ({ column }) => (
      <DataGridColumnHeader title="Date of birth" column={column} />
    ),
    cell: ({ row }) => {
      const { record: employee } = row.original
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
      row.record ? (getScale(row.record.scaleCode)?.min ?? 0) : 0,
    header: ({ column }) => (
      <DataGridColumnHeader title="Scale of pay" column={column} />
    ),
    cell: ({ row }) => {
      const { record: employee } = row.original
      if (!employee) return null
      const scale = getScale(employee.scaleCode)
      if (!scale) return <NotEntered />
      return (
        <div className="min-w-0">
          <div>{scale.name}</div>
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
    accessorFn: (row) => row.record?.presentPay ?? 0,
    header: ({ column }) => (
      <DataGridColumnHeader title="Basic pay (Rs)" column={column} />
    ),
    cell: ({ row }) => {
      const { record: employee } = row.original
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
    cell: ({ row }) =>
      row.original.record ? null : <DraftActions label="Add employee" />,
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
// Edit form, details popup and the page.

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
      <FieldLabel id="employee-gender-label">
        <FieldTitle required>Gender</FieldTitle>
      </FieldLabel>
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

function BilingualValue({ text }: { text: BilingualText }) {
  if (!text.en && !text.ml) return <NotEntered />
  return (
    <>
      {text.en && <div>{text.en}</div>}
      {text.ml && <div lang="ml">{text.ml}</div>}
    </>
  )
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
        `${scale.name} · Rs ${formatRupees(scale.min)} – ${formatRupees(scale.max)}`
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

function EmployeeTable({ employees }: { employees: Employee[] }) {
  const [filterQuery, setFilterQuery] = useState<FilterQuery>(() =>
    createFilterQuery()
  )
  const [popup, setPopup] = useState<PopupState<Employee>>({ open: false })
  const [editing, setEditing] = useState<EditState<Employee>>({
    open: false,
    key: 0,
  })
  const [deleting, setDeleting] = useState<PopupState<Employee>>({
    open: false,
  })

  const match = useMemo(() => {
    const conditions = flattenFilterConditions(filterQuery)
    return (employee: Employee) =>
      conditions.every((condition) => matchesCondition(employee, condition))
  }, [filterQuery])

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
    popup.value &&
    (employees.find((employee) => employee.id === popup.value?.id) ??
      popup.value)

  const opened = useNavigationSearch()

  return (
    <>
      <RecordTable
        key={opened.key}
        initialQuery={opened.initialQuery}
        records={employees}
        title="All employees"
        noun={{ one: "employee", many: "employees" }}
        columns={columns}
        search={search}
        filter={{
          match,
          active: filterQuery.rules.length > 0,
          controls: (
            <Filters
              fields={fields}
              query={filterQuery}
              onQueryChange={setFilterQuery}
            />
          ),
          clear: () => setFilterQuery(createFilterQuery()),
        }}
        addLabel="New employee"
        addIcon={<UserPlus />}
        emptyForm={emptyEmployeeForm}
        validate={validateEmployee}
        save={(form) => saveEmployee(form)}
        empty={{
          icon: <Users />,
          title: "No employees yet",
          description:
            "Click New employee to add the first one, or type employees straight into an order.",
        }}
        phoneColumns={["name"]}
        noMatchMessage="No employee matches the search or filter."
        onRowClick={(employee, anchor) =>
          setPopup({ open: true, value: employee, anchor })
        }
      />

      <DetailsPopover
        state={popup}
        onOpenChange={(open) => setPopup((state) => ({ ...state, open }))}
        title={shown && displayText(shown.name)}
        description={shown && displayText(shown.designation)}
        details={shown ? employeeDetails(shown) : []}
        onEdit={() => shown && setEditing(openEdit(shown))}
        onDelete={() => setDeleting({ open: true, value: shown })}
      />

      <EditDialog
        state={editing}
        onOpenChange={(open) => setEditing((state) => ({ ...state, open }))}
        toForm={toEmployeeForm}
        title="Edit employee"
        description="Malayalam and pay details are optional. Orders you make also update them."
        validate={validateEmployee}
        save={(form) => saveEmployee(form, editing.value?.id)}
      >
        {(form, set, errors) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                id="employee-pen"
                label="PEN"
                required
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
                required
                lang="en"
                placeholder="Name in English"
                value={form.name.en}
                error={errors.name}
                onChange={(event) =>
                  set("name", { ...form.name, en: event.target.value })
                }
                className="sm:col-start-1"
              />
              <TextField
                id="employee-name-ml"
                label="Name in Malayalam"
                lang="ml"
                placeholder="പേര് മലയാളത്തിൽ"
                value={form.name.ml}
                onChange={(event) =>
                  set("name", { ...form.name, ml: event.target.value })
                }
              />
              <TextField
                id="employee-designation-en"
                label="Designation in English"
                required
                lang="en"
                placeholder="Designation in English"
                value={form.designation.en}
                error={errors.designation}
                onChange={(event) =>
                  set("designation", {
                    ...form.designation,
                    en: event.target.value,
                  })
                }
              />
              <TextField
                id="employee-designation-ml"
                label="Designation in Malayalam"
                lang="ml"
                placeholder="തസ്തിക മലയാളത്തിൽ"
                value={form.designation.ml}
                onChange={(event) =>
                  set("designation", {
                    ...form.designation,
                    ml: event.target.value,
                  })
                }
              />
              <GenderField
                value={form.gender}
                error={errors.gender}
                onChange={(value) => set("gender", value)}
              />
              <TextField
                id="employee-dob"
                label="Date of birth"
                required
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
                <SelectField
                  id="employee-scale"
                  label="Scale of pay"
                  items={scaleItems}
                  placeholder="Not entered"
                  value={form.scaleCode}
                  error={errors.scaleCode}
                  onValueChange={(value) => set("scaleCode", value)}
                />
                <Field data-invalid={errors.presentPay ? true : undefined}>
                  <FieldLabel htmlFor="employee-pay">Basic pay (Rs)</FieldLabel>
                  <NumberInput
                    id="employee-pay"
                    step={100}
                    placeholder="31,100"
                    value={form.presentPay}
                    invalid={!!errors.presentPay}
                    aria-describedby={
                      errors.presentPay ? helpId("employee-pay") : undefined
                    }
                    onValueChange={(value) => set("presentPay", value)}
                  />
                  <FieldHelp id="employee-pay" error={errors.presentPay} />
                </Field>
                <TextField
                  id="employee-last-increment"
                  label="Last increment"
                  title="Date of last increment, or of joining or promotion"
                  type="date"
                  max={addYears(todayIso(), 1)}
                  value={form.lastIncrementDate}
                  error={errors.lastIncrementDate}
                  onChange={(event) =>
                    set("lastIncrementDate", event.target.value)
                  }
                />
              </div>
            </FieldSet>
          </>
        )}
      </EditDialog>

      <DeleteDialog
        open={deleting.open}
        onOpenChange={(open) => setDeleting((state) => ({ ...state, open }))}
        title="Delete this employee?"
        description={
          deleting.value &&
          `${displayText(deleting.value.name)} (PEN ${deleting.value.pen}) will be removed from the list. Orders already made are not changed.`
        }
        onConfirm={async () => {
          if (deleting.value) await deleteEmployee(deleting.value.id)
        }}
      />
    </>
  )
}

export function EmployeesPage() {
  const employees = useLiveQuery(listEmployees)

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Employees"
        description="Save employees once and pick them in orders. Click a row to see all details and edit them. Kept in this browser on this device."
      />
      {employees === undefined ? (
        <EmployeeTableSkeleton />
      ) : (
        <EmployeeTable employees={employees} />
      )}
    </div>
  )
}
