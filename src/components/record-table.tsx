/**
 * Pieces for a list kept as a table, the way the Employees page works: a
 * search box, a new row at the top to add with, a details popup on row click,
 * an edit dialog and a delete dialog. Used by the office profile tabs.
 */
import type {
  ColumnDef,
  ColumnVisibilityState,
  PaginationState,
  RowPinningState,
  SortingState,
} from "@tanstack/react-table"
import { useTable } from "@tanstack/react-table"
import { Check, Pencil, Search, Star, Trash2, X } from "lucide-react"
import {
  createContext,
  use,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react"

import { Badge } from "@/components/reui/badge"
import { IconTile } from "@/components/reui/icon-tile"
import { SelectControl, type SelectOption } from "@/components/select-field"
import { TextField } from "@/components/text-field"
import {
  DataGrid,
  DataGridContainer,
  dataGridFeatures,
  type DataGridFeatures,
} from "@/components/reui/data-grid/data-grid"
import { DataGridPagination } from "@/components/reui/data-grid/data-grid-pagination"
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area"
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table"
import { Button } from "@/components/ui/button"
import {
  Frame,
  FrameDescription,
  FrameFooter,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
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
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { useIsMobile } from "@/hooks/use-mobile"
import { saveErrorText } from "@/lib/app-errors"
import type { BilingualText, DocumentLanguage } from "@/lib/db"
import type { FormErrors } from "@/lib/office-profile"
import { cn } from "@/lib/utils"

/** What a save returns: done, or the problems by field. */
export type SaveOutcome<F> = { ok: true } | { ok: false; errors: FormErrors<F> }

export type RecordColumns<T> = ColumnDef<DataGridFeatures, RecordRow<T>>[]

/** Row id of the record being added, before it is saved. */
const NEW_ROW = "new"

/** One row of the grid. The new row has no saved record yet. */
export interface RecordRow<T> {
  id: string
  record?: T
}

export function NotEntered() {
  return <span className="text-muted-foreground">—</span>
}

/**
 * The main text of a row, as a button: Tab reaches it and Enter opens the
 * row, as a click on the row does. Its click is the row's click.
 */
export function RowOpener({
  className,
  ...props
}: Omit<ComponentProps<"button">, "type">) {
  return (
    <button
      type="button"
      data-row-opener=""
      aria-haspopup="dialog"
      className={cn(
        "block w-full min-w-0 rounded-sm text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className
      )}
      {...props}
    />
  )
}

/** What a list shows before anything is in it. */
export interface EmptyContent {
  icon: ReactNode
  title: string
  description: ReactNode
}

/** A list with nothing in it yet: icon, title and what to do. */
export function EmptyList({ icon, title, description }: EmptyContent) {
  return (
    <Empty className="py-10">
      <EmptyHeader>
        <EmptyMedia>
          <IconTile variant="frame" aria-hidden="true">
            {icon}
          </IconTile>
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

/**
 * Columns hidden on phones, where the table shows only `phoneColumns`; the
 * row popup has the rest. Everything shows while a new row is typed in.
 */
export function phoneVisibility(
  columns: { id?: string }[],
  phoneColumns: string[] | undefined,
  phone: boolean
): ColumnVisibilityState {
  if (!phone || !phoneColumns) return {}
  return Object.fromEntries(
    columns
      .filter((column) => column.id)
      .map((column) => [column.id, phoneColumns.includes(column.id!)])
  )
}

/** English text with the Malayalam under it, small and muted. */
export function BilingualCell({
  text,
  badge,
}: {
  text: BilingualText
  badge?: ReactNode
}) {
  if (!text.en && !text.ml) return <NotEntered />
  // Spans, so the cell can sit inside a RowOpener button.
  return (
    <span className="block min-w-0">
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate">{text.en || text.ml}</span>
        {badge}
      </span>
      {text.en && text.ml && (
        <span
          lang="ml"
          className="block truncate text-xs text-muted-foreground"
        >
          {text.ml}
        </span>
      )}
    </span>
  )
}

/** Both languages, one under the other, for the details popup. */
export function BilingualValue({ text }: { text: BilingualText }) {
  if (!text.en && !text.ml) return <NotEntered />
  return (
    <>
      {text.en && <div>{text.en}</div>}
      {text.ml && <div lang="ml">{text.ml}</div>}
    </>
  )
}

export function DefaultBadge() {
  return (
    <Badge size="sm" variant="primary-light">
      Default
    </Badge>
  )
}

// ---------------------------------------------------------------------------
// The new row. Its cells read the draft from this context, so the columns
// never rebuild while the clerk types.

interface Draft<F> {
  form: F
  errors: FormErrors<F>
  /** Errors show only after the first save attempt. */
  tried: boolean
  saving: boolean
  /** Why the browser did not save it, if it did not. */
  failed?: string
}

interface DraftApi<F> {
  draft: Draft<F>
  set: <K extends keyof F>(key: K, value: F[K]) => void
  save: () => void
  cancel: () => void
}

const DraftContext = createContext<DraftApi<never> | null>(null)

function useDraft<F>() {
  const api = use(DraftContext)
  if (!api) throw new Error("useDraft must be used inside DraftContext")
  return api as unknown as DraftApi<F>
}

/** Why the browser did not save or delete, under a form. */
export function FailedText({ children }: { children: string }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  )
}

function CellError({ children }: { children?: string }) {
  if (!children) return null
  return (
    <p role="alert" className="text-xs leading-snug text-destructive">
      {children}
    </p>
  )
}

/**
 * An input in the new row. `field` names a text field of the form, or, with
 * `language`, one language of a bilingual field. Enter saves, Escape cancels.
 */
export function DraftInput({
  field,
  language,
  label,
  ...props
}: {
  field: string
  language?: DocumentLanguage
  label: string
} & Omit<ComponentProps<typeof Input>, "value" | "onChange">) {
  const { draft, set, save, cancel } = useDraft<Record<string, unknown>>()
  const raw = draft.form[field]
  const value = language ? (raw as BilingualText)[language] : (raw as string)
  const error = draft.errors[field]

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault()
      save()
    } else if (event.key === "Escape") {
      event.preventDefault()
      cancel()
    }
  }

  return (
    <div className="grid gap-1">
      <Input
        lang={language}
        aria-label={label}
        aria-invalid={!!error}
        className="h-8"
        value={value}
        onChange={(event) =>
          set(
            field,
            language
              ? { ...(raw as BilingualText), [language]: event.target.value }
              : event.target.value
          )
        }
        onKeyDown={onKeyDown}
        {...props}
      />
      <CellError>{error}</CellError>
    </div>
  )
}

/** A dropdown in the new row, for a text field of the form. */
export function DraftSelect({
  field,
  label,
  items,
  placeholder = "Pick",
}: {
  field: string
  label: string
  items: readonly SelectOption[]
  placeholder?: string
}) {
  const { draft, set } = useDraft<Record<string, unknown>>()
  const error = draft.errors[field]
  return (
    <div className="grid gap-1">
      <SelectControl
        size="sm"
        aria-label={label}
        items={items}
        placeholder={placeholder}
        value={(draft.form[field] as string) || ""}
        invalid={!!error}
        onValueChange={(value) => set(field, value)}
      />
      <CellError>{error}</CellError>
    </div>
  )
}

/** Save and cancel buttons of the new row. */
export function DraftActions({ label }: { label: string }) {
  const { draft, save, cancel } = useDraft<unknown>()
  return (
    <div className="flex justify-end gap-1">
      <Button
        size="icon-sm"
        aria-label={label}
        title={label}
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
// The table.

/** A position the popup is placed against, in place of an element. */
export interface VirtualElement {
  getBoundingClientRect: () => DOMRect
  /** Where focus goes back to when the popup closes. */
  focusTarget?: HTMLElement
}

/**
 * The spot a row was clicked: the row's top and bottom edges at the click's
 * x. Read live, so the popup follows the row while the page scrolls.
 */
function clickAnchor(row: Element, clientX: number): VirtualElement {
  const offsetX = clientX - row.getBoundingClientRect().left
  return {
    focusTarget:
      row.querySelector<HTMLElement>("[data-row-opener]") ?? undefined,
    getBoundingClientRect: () => {
      const rect = row.getBoundingClientRect()
      return new DOMRect(rect.left + offsetX, rect.top, 0, rect.height)
    },
  }
}

interface RecordTableProps<T extends { id: string }, F> {
  records: T[]
  /**
   * Frame title above the toolbar, e.g. "All employees". Without it the
   * toolbar is the whole header.
   */
  title?: string
  /** Names the records in the count under the title. */
  noun?: { one: string; many: string }
  columns: RecordColumns<T>
  search?: {
    label: string
    placeholder: string
    /** The record's text that the search looks in. */
    text: (record: T) => string
  }
  /**
   * Button that starts the new row, e.g. "New office". A list without one
   * (such as saved documents) has no new row.
   */
  addLabel?: string
  addIcon?: ReactNode
  emptyForm?: () => F
  validate?: (form: F) => FormErrors<F>
  save?: (form: F) => Promise<SaveOutcome<F>>
  /** Shown in place of the table while there are no records. */
  empty: EmptyContent
  noMatchMessage?: string
  /** Ids of the columns a phone shows; without it, all of them. */
  phoneColumns?: string[]
  onRowClick: (record: T, anchor?: VirtualElement) => void
  /** More buttons beside the add button. */
  actions?: ReactNode
  /**
   * Filters beside the search box. Keep `match` memoized: a new one sends
   * the table back to page 1.
   */
  /** Text the search box starts with. */
  initialQuery?: string
  filter?: {
    match: (record: T) => boolean
    /** True while any filter is set; shows "Clear filters". */
    active: boolean
    controls: ReactNode
    clear: () => void
  }
}

function startDraft<F>(form: F): Draft<F> {
  return { form, errors: {}, tried: false, saving: false }
}

export function RecordTable<T extends { id: string }, F>({
  records,
  title,
  noun,
  columns,
  search,
  addLabel,
  addIcon,
  emptyForm,
  validate,
  save,
  empty,
  noMatchMessage = "Nothing matches the search.",
  phoneColumns,
  onRowClick,
  actions,
  initialQuery = "",
  filter,
}: RecordTableProps<T, F>) {
  const [query, setQuery] = useState(initialQuery)
  const [sorting, setSorting] = useState<SortingState>([])
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 25,
  })
  // The row and spot of the last click, read by onRowClick, which gets
  // only the row's data.
  const clicked = useRef<VirtualElement | undefined>(undefined)
  // The record being added in the new row at the top, if any.
  const [draft, setDraft] = useState<Draft<F> | null>(null)
  const phone = useIsMobile()
  // Focus goes back to the add button once the new row is saved or
  // cancelled, ready to add another.
  const addButton = useRef<HTMLButtonElement>(null)
  const backToAdd = () =>
    requestAnimationFrame(() => addButton.current?.focus())

  // A changed filter starts again from page 1.
  const match = filter?.match
  const [shownMatch, setShownMatch] = useState(() => match)
  if (match !== shownMatch) {
    setShownMatch(() => match)
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }

  // `search` is a module constant in each table, so this stays memoized.
  const rows = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/)
    return records
      .filter((record) => {
        if (match && !match(record)) return false
        if (!search || !query.trim()) return true
        const text = search.text(record).toLowerCase()
        return words.every((word) => text.includes(word))
      })
      .map((record): RecordRow<T> => ({ id: record.id, record }))
  }, [records, query, search, match])

  const adding = draft !== null
  // The new row is pinned on top, whatever the sort, search or page.
  const data = useMemo(
    () => (adding ? [{ id: NEW_ROW }, ...rows] : rows),
    [adding, rows]
  )
  const rowPinning: RowPinningState = {
    top: adding ? [NEW_ROW] : [],
    bottom: [],
  }

  const draftApi: DraftApi<F> | null = draft && {
    draft,
    set: (key, value) =>
      setDraft((current) => {
        if (!current) return current
        const form = { ...current.form, [key]: value }
        return {
          ...current,
          form,
          errors: current.tried ? (validate?.(form) ?? {}) : current.errors,
        }
      }),
    save: async () => {
      if (draft.saving || !save) return
      setDraft({ ...draft, saving: true, tried: true, failed: undefined })
      try {
        const result = await save(draft.form)
        setDraft((current) =>
          result.ok || !current
            ? null
            : { ...current, saving: false, errors: result.errors }
        )
        if (result.ok) backToAdd()
      } catch (error) {
        console.error(error)
        setDraft((current) =>
          current
            ? { ...current, saving: false, failed: saveErrorText(error) }
            : current
        )
      }
    },
    cancel: () => {
      setDraft(null)
      backToAdd()
    },
  }

  const resetPage = () =>
    setPagination((current) => ({ ...current, pageIndex: 0 }))

  const narrowed = Boolean(filter?.active) || query.trim() !== ""
  const countText =
    noun &&
    (narrowed
      ? `${rows.length} of ${records.length} ${noun.many} shown`
      : `${records.length} ${records.length === 1 ? noun.one : noun.many}`)

  const buttons = (
    <div className="flex flex-wrap items-center gap-2.5">
      {actions}
      {addLabel && emptyForm && (
        <Button
          ref={addButton}
          onClick={() => setDraft(startDraft(emptyForm()))}
          disabled={adding}
        >
          {addIcon}
          {addLabel}
        </Button>
      )}
    </div>
  )

  const table = useTable({
    features: dataGridFeatures,
    columns,
    data,
    getRowId: (row: RecordRow<T>) => row.id,
    state: {
      pagination,
      sorting,
      rowPinning,
      columnVisibility: phoneVisibility(
        columns,
        phoneColumns,
        phone && !adding
      ),
    },
    // Saving replaces the data; without this the grid would jump to page 1.
    autoResetPageIndex: false,
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
  })

  return (
    <DraftContext value={draftApi as DraftApi<never> | null}>
      <DataGrid
        table={table}
        recordCount={rows.length}
        onRowClick={(row) => {
          if (row.record) onRowClick(row.record, clicked.current)
        }}
        getRowStatus={(row) => (row.id === NEW_ROW ? "new" : undefined)}
        emptyMessage={noMatchMessage}
        tableLayout={{ headerBackground: true, rowsPinnable: true }}
      >
        <Frame
          spacing="sm"
          className="w-full"
          onClickCapture={(event) => {
            const target = event.target as Element
            const row = target.closest("tbody tr")
            // A click from the keyboard (Enter on the row's button) has no
            // pointer position: place the popup at the button.
            const x =
              event.detail === 0
                ? target.getBoundingClientRect().left
                : event.clientX
            clicked.current = row ? clickAnchor(row, x) : undefined
          }}
        >
          <FrameHeader className="gap-2.5">
            {title && (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-col">
                  <FrameTitle role="heading" aria-level={2}>
                    {title}
                  </FrameTitle>
                  {countText && (
                    <FrameDescription>{countText}</FrameDescription>
                  )}
                </div>
                {buttons}
              </div>
            )}
            {/* With a title, the buttons sit beside it, so a table with no
                search or filter needs no toolbar row. */}
            {(!title || search || filter) && (records.length > 0 || !title) && (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  {search && (
                    <InputGroup className="w-64">
                      <InputGroupAddon>
                        <Search />
                      </InputGroupAddon>
                      <InputGroupInput
                        type="search"
                        aria-label={search.label}
                        placeholder={search.placeholder}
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
                  )}
                  {filter?.controls}
                  {narrowed && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setQuery("")
                        filter?.clear()
                        resetPage()
                      }}
                    >
                      Clear filters
                    </Button>
                  )}
                </div>
                {!title && buttons}
              </div>
            )}
            {draft?.failed && <FailedText>{draft.failed}</FailedText>}
          </FrameHeader>
          <FramePanel className="p-0">
            {records.length === 0 && !adding ? (
              <EmptyList {...empty} />
            ) : (
              <DataGridContainer className="rounded-none border-0">
                <DataGridScrollArea>
                  <DataGridTable />
                </DataGridScrollArea>
              </DataGridContainer>
            )}
          </FramePanel>
          {records.length > 0 && (
            <FrameFooter>
              <DataGridPagination />
            </FrameFooter>
          )}
        </Frame>
      </DataGrid>
    </DraftContext>
  )
}

// ---------------------------------------------------------------------------
// Details popup, edit dialog and delete dialog.

/** Closing keeps `value`, so a popup keeps its text while it fades out. */
export interface PopupState<T> {
  open: boolean
  value?: T
  anchor?: VirtualElement
}

export function DetailsPopover({
  state,
  onOpenChange,
  title,
  description,
  details,
  isDefault,
  onMakeDefault,
  onEdit,
  onDelete,
}: {
  state: PopupState<unknown>
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  details: [string, ReactNode][]
  isDefault?: boolean
  /** Shown when given, as "Make default". */
  onMakeDefault?: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const close = (then: () => void) => () => {
    onOpenChange(false)
    then()
  }
  return (
    <Popover open={state.open} onOpenChange={onOpenChange}>
      <PopoverContent
        anchor={state.anchor}
        finalFocus={
          state.anchor?.focusTarget
            ? { current: state.anchor.focusTarget }
            : true
        }
        align="start"
        className="max-h-(--available-height) w-96 max-w-[calc(100vw-2rem)] gap-3 overflow-y-auto p-4"
      >
        <PopoverHeader>
          <PopoverTitle className="flex items-center gap-2">
            {title}
            {isDefault && <DefaultBadge />}
          </PopoverTitle>
          {description && (
            <PopoverDescription>{description}</PopoverDescription>
          )}
        </PopoverHeader>
        <dl className="grid gap-2">
          {details.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[7rem_1fr] gap-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={close(onDelete)}
          >
            <Trash2 />
            Delete
          </Button>
          <div className="flex flex-wrap gap-2">
            {onMakeDefault && !isDefault && (
              <Button
                variant="outline"
                size="sm"
                onClick={close(onMakeDefault)}
              >
                <Star />
                Make default
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
            <Button size="sm" onClick={close(onEdit)}>
              <Pencil />
              Edit
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** What the edit dialog shows. A new `key` starts a fresh form. */
export interface EditState<T> {
  open: boolean
  /** The record being edited; kept while the dialog closes. */
  value?: T
  key: number
}

export function openEdit<T>(value: T) {
  return (current: EditState<T>): EditState<T> => ({
    open: true,
    value,
    key: current.key + 1,
  })
}

/** The form body of the edit dialog; holds the form while it is open. */
function EditForm<F>({
  title,
  description,
  initial,
  validate,
  save,
  onSaved,
  children,
}: {
  title: string
  description?: string
  initial: F
  validate: (form: F) => FormErrors<F>
  save: (form: F) => Promise<SaveOutcome<F>>
  onSaved: () => void
  children: (
    form: F,
    set: <K extends keyof F>(key: K, value: F[K]) => void,
    errors: FormErrors<F>
  ) => ReactNode
}) {
  const [form, setForm] = useState(initial)
  // Errors show only after the first save attempt.
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  // Problems only saving finds (such as a PEN already saved), shown until
  // the next change.
  const [saveErrors, setSaveErrors] = useState<FormErrors<F>>()
  // Why the browser did not save it, if it did not.
  const [failed, setFailed] = useState<string>()
  const errors = saveErrors ?? (tried ? validate(form) : {})

  function set<K extends keyof F>(key: K, value: F[K]) {
    setForm((current) => ({ ...current, [key]: value }))
    setSaveErrors(undefined)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setTried(true)
    setSaving(true)
    setFailed(undefined)
    try {
      const result = await save(form)
      if (result.ok) onSaved()
      else setSaveErrors(result.errors)
    } catch (error) {
      console.error(error)
      setFailed(saveErrorText(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
      </DialogHeader>
      {children(form, set, errors)}
      {failed && <FailedText>{failed}</FailedText>}
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={saving}>
          {saving ? (
            <>
              <Spinner data-icon="inline-start" />
              Saving…
            </>
          ) : (
            "Save changes"
          )}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function EditDialog<T, F>({
  state,
  onOpenChange,
  toForm,
  ...props
}: {
  state: EditState<T>
  onOpenChange: (open: boolean) => void
  toForm: (value: T) => F
} & Omit<ComponentProps<typeof EditForm<F>>, "initial" | "onSaved">) {
  return (
    <Dialog open={state.open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        {state.value !== undefined && (
          <EditForm
            key={state.key}
            initial={toForm(state.value)}
            onSaved={() => onOpenChange(false)}
            {...props}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

export function DeleteDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  onConfirm: () => Promise<void>
}) {
  const [deleting, setDeleting] = useState(false)
  const [failed, setFailed] = useState<string>()

  async function confirm() {
    if (deleting) return
    setDeleting(true)
    setFailed(undefined)
    try {
      await onConfirm()
      onOpenChange(false)
    } catch (error) {
      console.error(error)
      setFailed(saveErrorText(error, "deleted"))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setFailed(undefined)
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {failed && <FailedText>{failed}</FailedText>}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Keep</DialogClose>
          <Button
            variant="destructive"
            disabled={deleting}
            onClick={() => void confirm()}
          >
            {deleting ? <Spinner /> : <Trash2 />}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * English and Malayalam inputs of one bilingual field, side by side in the
 * edit form.
 */
export function BilingualFields({
  id,
  label,
  value,
  error,
  placeholder,
  multiline,
  onChange,
}: {
  id: string
  label: string
  value: BilingualText
  error?: string
  placeholder?: BilingualText
  multiline?: boolean
  onChange: (value: BilingualText) => void
}) {
  return (
    <>
      <TextField
        id={`${id}-en`}
        label={`${label} in English`}
        lang="en"
        multiline={multiline}
        placeholder={placeholder?.en}
        value={value.en}
        error={error}
        onChange={(event) => onChange({ ...value, en: event.target.value })}
        className="sm:col-start-1"
      />
      <TextField
        id={`${id}-ml`}
        label={`${label} in Malayalam`}
        lang="ml"
        multiline={multiline}
        placeholder={placeholder?.ml}
        value={value.ml}
        onChange={(event) => onChange({ ...value, ml: event.target.value })}
      />
    </>
  )
}
