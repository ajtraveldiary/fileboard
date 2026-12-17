import { UserPlus } from "lucide-react"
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
  openEdit,
  type PopupState,
  type RecordColumns,
  RecordTable,
  RowOpener,
} from "@/components/record-table"
import type { Officer } from "@/lib/db"
import { displayText } from "@/lib/employees"
import {
  deleteOfficer,
  emptyOfficerForm,
  saveOfficer,
  setDefaultOfficer,
  toOfficerForm,
  validateOfficer,
} from "@/lib/office-profile"

const search = {
  label: "Search officers",
  placeholder: "Name or designation",
  text: (officer: Officer) =>
    [
      officer.name.en,
      officer.name.ml,
      officer.designation.en,
      officer.designation.ml,
    ].join(" "),
}

function columns(defaultId: string): RecordColumns<Officer> {
  return [
    {
      id: "name",
      accessorFn: (row) => (row.record ? displayText(row.record.name) : ""),
      header: ({ column }) => (
        <DataGridColumnHeader title="Name" column={column} />
      ),
      cell: ({ row }) => {
        const { record } = row.original
        if (record) {
          const designation = displayText(record.designation)
          return (
            <RowOpener>
              <BilingualCell
                text={record.name}
                badge={record.id === defaultId && <DefaultBadge />}
              />
              {/* Phones show this column alone: the designation here. */}
              {designation && (
                <span className="block truncate text-xs text-muted-foreground md:hidden">
                  {designation}
                </span>
              )}
            </RowOpener>
          )
        }
        return (
          <DraftInput
            field="name"
            language="en"
            label="Name"
            autoFocus
            placeholder="Name in English"
          />
        )
      },
      sortFn: "text",
      size: 280,
    },
    {
      id: "designation",
      accessorFn: (row) =>
        row.record ? displayText(row.record.designation) : "",
      header: ({ column }) => (
        <DataGridColumnHeader title="Designation" column={column} />
      ),
      cell: ({ row }) => {
        const { record } = row.original
        if (record) return <BilingualCell text={record.designation} />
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
      size: 320,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) =>
        row.original.record ? null : <DraftActions label="Add officer" />,
      enableSorting: false,
      size: 90,
    },
  ]
}

export function OfficersTab({
  officers,
  defaultId,
}: {
  officers: Officer[]
  defaultId: string
}) {
  const [popup, setPopup] = useState<PopupState<Officer>>({ open: false })
  const [editing, setEditing] = useState<EditState<Officer>>({
    open: false,
    key: 0,
  })
  const [deleting, setDeleting] = useState<PopupState<Officer>>({
    open: false,
  })
  const tableColumns = useMemo(() => columns(defaultId), [defaultId])

  // The popup shows the saved record, so an edit shows up in it at once.
  const shown =
    popup.value &&
    (officers.find((officer) => officer.id === popup.value?.id) ?? popup.value)

  return (
    <>
      <RecordTable
        records={officers}
        title="All issuing officers"
        noun={{ one: "officer", many: "officers" }}
        columns={tableColumns}
        search={search}
        addLabel="New officer"
        addIcon={<UserPlus />}
        emptyForm={emptyOfficerForm}
        validate={validateOfficer}
        save={(form) => saveOfficer(form)}
        empty={{
          icon: <UserPlus />,
          title: "No issuing officers yet",
          description: "Click New officer to add an officer who signs orders.",
        }}
        phoneColumns={["name"]}
        noMatchMessage="No officer matches the search."
        onRowClick={(officer, anchor) =>
          setPopup({ open: true, value: officer, anchor })
        }
      />

      <DetailsPopover
        state={popup}
        onOpenChange={(open) => setPopup((state) => ({ ...state, open }))}
        title={shown && displayText(shown.name)}
        description={shown && displayText(shown.designation)}
        details={
          shown
            ? [
                ["Name", <BilingualValue text={shown.name} />],
                ["Designation", <BilingualValue text={shown.designation} />],
              ]
            : []
        }
        isDefault={shown?.id === defaultId}
        onMakeDefault={() => shown && setDefaultOfficer(shown.id)}
        onEdit={() => shown && setEditing(openEdit(shown))}
        onDelete={() => setDeleting({ open: true, value: shown })}
      />

      <EditDialog
        state={editing}
        onOpenChange={(open) => setEditing((state) => ({ ...state, open }))}
        toForm={toOfficerForm}
        title="Edit officer"
        description="Printed in the signature block. Fill the Malayalam fields to sign orders in Malayalam."
        validate={validateOfficer}
        save={(form) => saveOfficer(form, editing.value?.id)}
      >
        {(form, set, errors) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <BilingualFields
              id="officer-name"
              label="Name"
              value={form.name}
              error={errors.name}
              placeholder={{ en: "Dr. A. B. Kumar", ml: "ഡോ. എ. ബി. കുമാർ" }}
              onChange={(value) => set("name", value)}
            />
            <BilingualFields
              id="officer-designation"
              label="Designation"
              value={form.designation}
              error={errors.designation}
              placeholder={{
                en: "District Medical Officer (Health)",
                ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസർ (ആരോഗ്യം)",
              }}
              onChange={(value) => set("designation", value)}
            />
          </div>
        )}
      </EditDialog>

      <DeleteDialog
        open={deleting.open}
        onOpenChange={(open) => setDeleting((state) => ({ ...state, open }))}
        title="Delete this officer?"
        description={
          deleting.value &&
          `${displayText(deleting.value.name)} will be removed from the list. Orders already made are not changed.`
        }
        onConfirm={async () => {
          if (deleting.value) await deleteOfficer(deleting.value.id)
        }}
      />
    </>
  )
}
