import { ArrowDown, ArrowUp, ListPlus, Plus, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"

import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header"
import {
  BilingualFields,
  DeleteDialog,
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
import { Button } from "@/components/ui/button"
import type { CopyToEntry } from "@/lib/db"
import { displayText } from "@/lib/employees"
import {
  addSuggestedCopyTo,
  deleteCopyToLine,
  emptyCopyToForm,
  moveCopyToLine,
  saveCopyToLine,
  validateCopyTo,
} from "@/lib/office-profile"

function LineButtons({
  entry,
  index,
  count,
  onDelete,
}: {
  entry: CopyToEntry
  index: number
  count: number
  onDelete: (entry: CopyToEntry) => void
}) {
  const line = index + 1
  return (
    // The row opens the edit dialog on click; these buttons do their own thing.
    <div
      className="flex justify-end"
      onClick={(event) => event.stopPropagation()}
    >
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move line ${line} up`}
        title="Move up"
        disabled={index === 0}
        onClick={() => moveCopyToLine(entry.id, -1)}
      >
        <ArrowUp />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move line ${line} down`}
        title="Move down"
        disabled={index === count - 1}
        onClick={() => moveCopyToLine(entry.id, 1)}
      >
        <ArrowDown />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete line ${line}`}
        title="Delete"
        onClick={() => onDelete(entry)}
      >
        <Trash2 />
      </Button>
    </div>
  )
}

/** The lines keep their order: an order prints them as numbered. */
function columns(
  entries: CopyToEntry[],
  onDelete: (entry: CopyToEntry) => void
): RecordColumns<CopyToEntry> {
  const position = (entry?: CopyToEntry) =>
    entry ? entries.indexOf(entry) : -1

  return [
    {
      id: "no",
      accessorFn: (row) => position(row.record) + 1,
      header: ({ column }) => (
        <DataGridColumnHeader title="No." column={column} />
      ),
      cell: ({ row }) =>
        row.original.record ? (
          <span className="text-muted-foreground tabular-nums">
            {position(row.original.record) + 1}.
          </span>
        ) : null,
      enableSorting: false,
      size: 60,
    },
    {
      id: "en",
      accessorFn: (row) => row.record?.en ?? "",
      header: ({ column }) => (
        <DataGridColumnHeader title="English" column={column} />
      ),
      cell: ({ row }) => {
        const { record } = row.original
        if (!record) {
          return (
            <DraftInput
              field="en"
              label="Line in English"
              lang="en"
              autoFocus
              placeholder="The Sub Treasury Officer concerned"
            />
          )
        }
        return (
          <RowOpener className="truncate">
            {record.en || <NotEntered />}
          </RowOpener>
        )
      },
      enableSorting: false,
      // Fits a phone beside the buttons; wider screens stretch it.
      size: 200,
    },
    {
      id: "ml",
      accessorFn: (row) => row.record?.ml ?? "",
      header: ({ column }) => (
        <DataGridColumnHeader title="Malayalam" column={column} />
      ),
      cell: ({ row }) => {
        const { record } = row.original
        if (!record) {
          return (
            <DraftInput
              field="ml"
              label="Line in Malayalam"
              lang="ml"
              placeholder="ബന്ധപ്പെട്ട സബ് ട്രഷറി ഓഫീസർ"
            />
          )
        }
        return record.ml ? (
          <div lang="ml" className="truncate">
            {record.ml}
          </div>
        ) : (
          <NotEntered />
        )
      },
      enableSorting: false,
      size: 200,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const { record } = row.original
        if (!record) return <DraftActions label="Add line" />
        return (
          <LineButtons
            entry={record}
            index={position(record)}
            count={entries.length}
            onDelete={onDelete}
          />
        )
      },
      enableSorting: false,
      size: 120,
    },
  ]
}

export function CopyToTab({ entries }: { entries: CopyToEntry[] }) {
  const [editing, setEditing] = useState<EditState<CopyToEntry>>({
    open: false,
    key: 0,
  })
  const [deleting, setDeleting] = useState<PopupState<CopyToEntry>>({
    open: false,
  })
  const tableColumns = useMemo(
    () =>
      columns(entries, (entry) => setDeleting({ open: true, value: entry })),
    [entries]
  )

  return (
    <>
      <RecordTable
        records={entries}
        title="Copy to list"
        noun={{ one: "line", many: "lines" }}
        columns={tableColumns}
        addLabel="New line"
        addIcon={<Plus />}
        emptyForm={emptyCopyToForm}
        validate={validateCopyTo}
        save={(form) => saveCopyToLine(form)}
        empty={{
          icon: <ListPlus />,
          title: "No Copy to lines yet",
          description:
            "Add the usual lines (Treasury, the employees, PF, office copy), or click New line.",
        }}
        phoneColumns={["en", "actions"]}
        onRowClick={(entry) => setEditing(openEdit(entry))}
        actions={
          entries.length === 0 && (
            <Button variant="outline" onClick={() => addSuggestedCopyTo()}>
              <ListPlus />
              Add the usual lines
            </Button>
          )
        }
      />

      <EditDialog
        state={editing}
        onOpenChange={(open) => setEditing((state) => ({ ...state, open }))}
        toForm={(entry) => ({ en: entry.en, ml: entry.ml })}
        title="Edit line"
        description="Printed in the Copy to list of each order, in the order's language."
        validate={validateCopyTo}
        save={(form) => saveCopyToLine(form, editing.value?.id)}
      >
        {(form, set, errors) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <BilingualFields
              id="copy-to"
              label="Line"
              value={form}
              error={errors.en}
              onChange={(value) => {
                set("en", value.en)
                set("ml", value.ml)
              }}
            />
          </div>
        )}
      </EditDialog>

      <DeleteDialog
        open={deleting.open}
        onOpenChange={(open) => setDeleting((state) => ({ ...state, open }))}
        title="Delete this line?"
        description={
          deleting.value &&
          `"${displayText(deleting.value)}" will be removed from the Copy to list. Orders already made are not changed.`
        }
        onConfirm={async () => {
          if (deleting.value) await deleteCopyToLine(deleting.value.id)
        }}
      />
    </>
  )
}
