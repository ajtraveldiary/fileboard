import { useLiveQuery } from "dexie-react-hooks"
import { Copy, Ellipsis, FolderOpen, Languages, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router"

import { PageHeader } from "@/components/page-header"
import {
  DeleteDialog,
  NotEntered,
  type PopupState,
  type RecordColumns,
  RecordTable,
  RowOpener,
} from "@/components/record-table"
import { Badge } from "@/components/reui/badge"
import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header"
import { FileType } from "@/components/reui/file-type"
import {
  createFilterQuery,
  Filters,
  flattenFilterConditions,
  type FilterField,
  type FilterQuery,
} from "@/components/reui/filters/filters"
import { DocumentListSkeleton } from "@/components/skeletons"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useNavigationSearch } from "@/hooks/use-navigation-search"
import { formatDate } from "@/lib/dates"
import type { DocumentLanguage } from "@/lib/db"
import { getDocumentType } from "@/lib/document-types"
import { getOfficeProfile } from "@/lib/office-profile"
import { savedEntry, savedEntryText, type SavedEntry } from "@/lib/saved-orders"
import { deleteDocument, listDocuments } from "@/lib/storage"

const changedFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
})

const languageName: Record<DocumentLanguage, string> = {
  en: "English",
  ml: "Malayalam",
}

const search = {
  label: "Search saved documents",
  placeholder: "File number, name or PEN",
  text: savedEntryText,
}

/** Names of the first employees, then "+ n more". */
function employeeText(names: string[]) {
  const shown = names.slice(0, 2).join(", ")
  return names.length > 2 ? `${shown} + ${names.length - 2} more` : shown
}

interface RowActions {
  open: (entry: SavedEntry) => void
  duplicate: (entry: SavedEntry) => void
  remove: (entry: SavedEntry) => void
}

function ActionsMenu({
  entry,
  actions,
}: {
  entry: SavedEntry
  actions: RowActions
}) {
  return (
    // Clicks in the menu (a portal, but inside the row in React) must not
    // also open the document.
    <div
      className="flex justify-end"
      onClick={(event) => event.stopPropagation()}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${entry.fileNumber}`}
            />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={() => actions.open(entry)}>
            <FolderOpen />
            Open
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => actions.duplicate(entry)}>
            <Copy />
            Duplicate
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={() => actions.remove(entry)}
          >
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function savedColumns(actions: RowActions): RecordColumns<SavedEntry> {
  return [
    {
      id: "order",
      accessorFn: (row) => row.record?.fileNumber ?? "",
      header: ({ column }) => (
        <DataGridColumnHeader title="Order" column={column} />
      ),
      cell: ({ row }) => {
        const entry = row.original.record
        if (!entry) return null
        return (
          <div className="flex min-w-0 items-center gap-3">
            <FileType type="document" size="sm" aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <RowOpener className="w-auto truncate font-medium tabular-nums">
                  {entry.fileNumber}
                </RowOpener>
                {entry.gaps > 0 && (
                  <Badge size="sm" variant="warning-light">
                    {entry.gaps === 1 ? "1 gap" : `${entry.gaps} gaps`}
                  </Badge>
                )}
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {getDocumentType(entry.document.type)?.title ??
                  entry.document.type}
              </div>
              {/* Phones show this column alone: the date here. */}
              {entry.orderDate && (
                <div className="truncate text-xs text-muted-foreground tabular-nums md:hidden">
                  Dated {formatDate(entry.orderDate)}
                </div>
              )}
            </div>
          </div>
        )
      },
      sortFn: "basic",
      // With the menu, fits a phone, where these two show alone.
      size: 260,
    },
    {
      id: "orderDate",
      accessorFn: (row) => row.record?.orderDate ?? "",
      header: ({ column }) => (
        <DataGridColumnHeader title="Date of order" column={column} />
      ),
      cell: ({ row }) => {
        const date = row.original.record?.orderDate
        return date ? (
          <span className="tabular-nums">{formatDate(date)}</span>
        ) : (
          <NotEntered />
        )
      },
      sortFn: "basic",
      size: 140,
    },
    {
      id: "employees",
      accessorFn: (row) => row.record?.employees.length ?? 0,
      header: ({ column }) => (
        <DataGridColumnHeader title="Employees" column={column} />
      ),
      cell: ({ row }) => {
        const entry = row.original.record
        if (!entry || entry.employees.length === 0) return <NotEntered />
        return (
          <div className="min-w-0">
            <div className="tabular-nums">{entry.employees.length}</div>
            <div
              lang={entry.document.language}
              className="truncate text-xs text-muted-foreground"
            >
              {employeeText(entry.employees)}
            </div>
          </div>
        )
      },
      sortFn: "basic",
      size: 260,
    },
    {
      id: "language",
      accessorFn: (row) => row.record?.document.language ?? "",
      header: ({ column }) => (
        <DataGridColumnHeader title="Language" column={column} />
      ),
      cell: ({ row }) => {
        const entry = row.original.record
        return entry ? languageName[entry.document.language] : null
      },
      sortFn: "basic",
      size: 120,
    },
    {
      id: "changed",
      accessorFn: (row) => row.record?.document.updatedAt ?? 0,
      header: ({ column }) => (
        <DataGridColumnHeader title="Last changed" column={column} />
      ),
      cell: ({ row }) => {
        const entry = row.original.record
        return entry ? (
          <span className="text-muted-foreground tabular-nums">
            {changedFormat.format(entry.document.updatedAt)}
          </span>
        ) : null
      },
      sortFn: "basic",
      size: 180,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const entry = row.original.record
        return entry ? <ActionsMenu entry={entry} actions={actions} /> : null
      },
      enableSorting: false,
      size: 60,
    },
  ]
}

function languageField(counts: Record<string, number>): FilterField {
  return {
    id: "language",
    label: "Language",
    icon: <Languages />,
    type: "select",
    defaultOperator: "is",
    searchable: false,
    options: (["en", "ml"] as const).map((value) => ({
      value,
      label: languageName[value],
      description: `${counts[value] ?? 0} document${counts[value] === 1 ? "" : "s"}`,
    })),
  }
}

function SavedTable({ entries }: { entries: SavedEntry[] }) {
  const navigate = useNavigate()
  const [filterQuery, setFilterQuery] = useState<FilterQuery>(() =>
    createFilterQuery()
  )
  const [deleting, setDeleting] = useState<PopupState<SavedEntry>>({
    open: false,
  })

  const columns = useMemo(
    () =>
      savedColumns({
        open: (entry) =>
          navigate(`/documents/${entry.document.type}/${entry.id}`),
        duplicate: (entry) =>
          navigate(`/documents/${entry.document.type}?copy=${entry.id}`),
        remove: (entry) => setDeleting({ open: true, value: entry }),
      }),
    [navigate]
  )

  const match = useMemo(() => {
    const conditions = flattenFilterConditions(filterQuery)
    return (entry: SavedEntry) =>
      conditions.every((condition) => {
        if (condition.field !== "language") return true
        const picked = condition.values as string[]
        const value = entry.document.language
        const result =
          condition.operator === "is_not" || condition.operator === "is_none_of"
            ? !picked.includes(value)
            : picked.length === 0 || picked.includes(value)
        return condition.negated ? !result : result
      })
  }, [filterQuery])

  const fields = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const entry of entries) {
      const language = entry.document.language
      counts[language] = (counts[language] ?? 0) + 1
    }
    return [languageField(counts)]
  }, [entries])

  const target = deleting.value

  const opened = useNavigationSearch()

  return (
    <>
      <RecordTable<SavedEntry, never>
        key={opened.key}
        initialQuery={opened.initialQuery}
        records={entries}
        title="All documents"
        noun={{ one: "document", many: "documents" }}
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
        empty={{
          icon: <FolderOpen />,
          title: "No saved documents yet",
          description:
            "Orders you save are kept here, to open, change, duplicate or download again.",
        }}
        phoneColumns={["order", "actions"]}
        noMatchMessage="No document matches the search or filter."
        onRowClick={(entry) =>
          navigate(`/documents/${entry.document.type}/${entry.id}`)
        }
      />

      <DeleteDialog
        open={deleting.open}
        onOpenChange={(open) => setDeleting((state) => ({ ...state, open }))}
        title={`Delete ${target?.fileNumber ?? "this document"}?`}
        description="It is removed from this browser and cannot be brought back. Employee details it updated stay as they are."
        onConfirm={async () => {
          if (target) await deleteDocument(target.id)
        }}
      />
    </>
  )
}

export function SavedDocumentsPage() {
  const documents = useLiveQuery(listDocuments)
  const profile = useLiveQuery(getOfficeProfile)

  const entries = useMemo(
    () =>
      documents && profile !== undefined
        ? documents.map((document) => savedEntry(document, profile))
        : undefined,
    [documents, profile]
  )

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Saved documents"
        description="Documents you save are kept in this browser on this device. Click one to open it, or use ⋯ to duplicate or delete it."
      />
      {entries === undefined ? (
        <DocumentListSkeleton />
      ) : (
        <SavedTable entries={entries} />
      )}
    </div>
  )
}
