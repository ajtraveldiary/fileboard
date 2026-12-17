import { Building2 } from "lucide-react"
import { useMemo, useState } from "react"

import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header"
import {
  BilingualCell,
  BilingualFields,
  BilingualValue,
  DefaultBadge,
  DeleteDialog,
  DetailsPopover,
  DraftActions,
  DraftInput,
  EditDialog,
  type EditState,
  NotEntered,
  openEdit,
  type PopupState,
  type RecordColumns,
  RecordTable,
  RowOpener,
} from "@/components/record-table"
import { TextField } from "@/components/text-field"
import type { Office } from "@/lib/db"
import { displayText } from "@/lib/employees"
import {
  deleteOffice,
  emptyOfficeForm,
  fileNumberPatternProblem,
  formatFileNumber,
  saveOffice,
  setDefaultOffice,
  toOfficeForm,
  validateOffice,
} from "@/lib/office-profile"

const search = {
  label: "Search offices",
  placeholder: "Office name or place",
  text: (office: Office) =>
    [
      office.name.en,
      office.name.ml,
      office.place.en,
      office.place.ml,
      office.fileNumberPattern,
    ].join(" "),
}

const patternPlaceholder = "A1-{no}/{year}/DMO"

/** The pattern filled with a sample number and this year. */
function fileNumberExample(pattern: string) {
  return formatFileNumber(pattern, {
    no: 1234,
    year: new Date().getFullYear(),
  })
}

function columns(defaultId: string): RecordColumns<Office> {
  return [
    {
      id: "name",
      accessorFn: (row) => (row.record ? displayText(row.record.name) : ""),
      header: ({ column }) => (
        <DataGridColumnHeader title="Office name" column={column} />
      ),
      cell: ({ row }) => {
        const { record } = row.original
        if (record) {
          const place = displayText(record.place)
          return (
            <RowOpener>
              <BilingualCell
                text={record.name}
                badge={record.id === defaultId && <DefaultBadge />}
              />
              {/* Phones show this column alone: the place here. */}
              {place && (
                <span className="block truncate text-xs text-muted-foreground md:hidden">
                  {place}
                </span>
              )}
            </RowOpener>
          )
        }
        return (
          <DraftInput
            field="name"
            language="en"
            label="Office name"
            autoFocus
            placeholder="Office name in English"
          />
        )
      },
      sortFn: "text",
      size: 340,
    },
    {
      id: "place",
      accessorFn: (row) => (row.record ? displayText(row.record.place) : ""),
      header: ({ column }) => (
        <DataGridColumnHeader title="Place" column={column} />
      ),
      cell: ({ row }) => {
        const { record } = row.original
        if (record) return <BilingualCell text={record.place} />
        return (
          <DraftInput
            field="place"
            language="en"
            label="Place"
            placeholder="Place in English"
          />
        )
      },
      sortFn: "text",
      size: 180,
    },
    {
      id: "fileNumber",
      accessorFn: (row) => row.record?.fileNumberPattern ?? "",
      header: ({ column }) => (
        <DataGridColumnHeader title="File number" column={column} />
      ),
      cell: ({ row }) => {
        const { record } = row.original
        if (!record) {
          return (
            <DraftInput
              field="fileNumberPattern"
              label="File number pattern"
              autoComplete="off"
              className="h-8 font-mono"
              placeholder={patternPlaceholder}
            />
          )
        }
        if (!record.fileNumberPattern) return <NotEntered />
        return (
          <div className="min-w-0">
            <div className="truncate font-mono">{record.fileNumberPattern}</div>
            <div className="truncate text-xs text-muted-foreground">
              {fileNumberExample(record.fileNumberPattern)}
            </div>
          </div>
        )
      },
      sortFn: "text",
      size: 220,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) =>
        row.original.record ? null : <DraftActions label="Add office" />,
      enableSorting: false,
      size: 90,
    },
  ]
}

function details(office: Office): [string, React.ReactNode][] {
  return [
    ["Office name", <BilingualValue text={office.name} />],
    ["Address", <BilingualValue text={office.address} />],
    ["Place", <BilingualValue text={office.place} />],
    [
      "File number",
      office.fileNumberPattern ? (
        <>
          <div className="font-mono">{office.fileNumberPattern}</div>
          <div className="text-muted-foreground">
            Looks like {fileNumberExample(office.fileNumberPattern)}
          </div>
        </>
      ) : (
        <NotEntered />
      ),
    ],
  ]
}

export function OfficesTab({
  offices,
  defaultId,
}: {
  offices: Office[]
  defaultId: string
}) {
  const [popup, setPopup] = useState<PopupState<Office>>({ open: false })
  const [editing, setEditing] = useState<EditState<Office>>({
    open: false,
    key: 0,
  })
  const [deleting, setDeleting] = useState<PopupState<Office>>({ open: false })
  const tableColumns = useMemo(() => columns(defaultId), [defaultId])

  // The popup shows the saved record, so an edit shows up in it at once.
  const shown =
    popup.value &&
    (offices.find((office) => office.id === popup.value?.id) ?? popup.value)

  return (
    <>
      <RecordTable
        records={offices}
        title="All offices"
        noun={{ one: "office", many: "offices" }}
        columns={tableColumns}
        search={search}
        addLabel="New office"
        addIcon={<Building2 />}
        emptyForm={emptyOfficeForm}
        validate={validateOffice}
        save={(form) => saveOffice(form)}
        empty={{
          icon: <Building2 />,
          title: "No offices yet",
          description:
            "Click New office to add the office orders are issued from.",
        }}
        phoneColumns={["name"]}
        noMatchMessage="No office matches the search."
        onRowClick={(office, anchor) =>
          setPopup({ open: true, value: office, anchor })
        }
      />

      <DetailsPopover
        state={popup}
        onOpenChange={(open) => setPopup((state) => ({ ...state, open }))}
        title={shown && displayText(shown.name)}
        description={shown && displayText(shown.place)}
        details={shown ? details(shown) : []}
        isDefault={shown?.id === defaultId}
        onMakeDefault={() => shown && setDefaultOffice(shown.id)}
        onEdit={() => shown && setEditing(openEdit(shown))}
        onDelete={() => setDeleting({ open: true, value: shown })}
      />

      <EditDialog
        state={editing}
        onOpenChange={(open) => setEditing((state) => ({ ...state, open }))}
        toForm={toOfficeForm}
        title="Edit office"
        description="Used in the heading of every order. Fill the Malayalam fields to make orders in Malayalam."
        validate={validateOffice}
        save={(form) => saveOffice(form, editing.value?.id)}
      >
        {(form, set, errors) => {
          const problem = fileNumberPatternProblem(form.fileNumberPattern)
          return (
            <div className="grid gap-4 sm:grid-cols-2">
              <BilingualFields
                id="office-name"
                label="Office name"
                value={form.name}
                error={errors.name}
                placeholder={{
                  en: "Office of the District Medical Officer (Health)",
                  ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസ് (ആരോഗ്യം)",
                }}
                onChange={(value) => set("name", value)}
              />
              <BilingualFields
                id="office-address"
                label="Address"
                multiline
                value={form.address}
                placeholder={{
                  en: "Civil Station, Palakkad - 678001",
                  ml: "സിവിൽ സ്റ്റേഷൻ, പാലക്കാട് - 678001",
                }}
                onChange={(value) => set("address", value)}
              />
              <BilingualFields
                id="office-place"
                label="Place"
                value={form.place}
                placeholder={{ en: "Palakkad", ml: "പാലക്കാട്" }}
                onChange={(value) => set("place", value)}
              />
              <TextField
                id="office-file-number"
                label="File number pattern"
                autoComplete="off"
                className="sm:col-span-2"
                placeholder={patternPlaceholder}
                value={form.fileNumberPattern}
                error={errors.fileNumberPattern ?? problem}
                description={
                  form.fileNumberPattern.trim() ? (
                    <>
                      Looks like:{" "}
                      <span className="font-mono text-foreground">
                        {fileNumberExample(form.fileNumberPattern.trim())}
                      </span>
                    </>
                  ) : (
                    <>
                      Write <code>{"{no}"}</code> where the file number goes and{" "}
                      <code>{"{year}"}</code> for the year. The number itself is
                      typed on each order.
                    </>
                  )
                }
                onChange={(event) =>
                  set("fileNumberPattern", event.target.value)
                }
              />
            </div>
          )
        }}
      </EditDialog>

      <DeleteDialog
        open={deleting.open}
        onOpenChange={(open) => setDeleting((state) => ({ ...state, open }))}
        title="Delete this office?"
        description={
          deleting.value &&
          `${displayText(deleting.value.name)} will be removed from the list. Orders already made are not changed.`
        }
        onConfirm={async () => {
          if (deleting.value) await deleteOffice(deleting.value.id)
        }}
      />
    </>
  )
}
