import { useLiveQuery } from "dexie-react-hooks"
import {
  CircleAlert,
  CircleCheck,
  Copy,
  Eye,
  EyeOff,
  FilePen,
  RotateCcw,
  Save,
} from "lucide-react"
import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import {
  useBlocker,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router"

import { DocView } from "@/components/doc-view"
import { ExportMenu } from "@/components/export-menu"
import { OrderDetails } from "@/components/increment-order/order-details"
import { OrderEmployees } from "@/components/increment-order/order-employees"
import { OrderPreview } from "@/components/increment-order/order-preview"
import { NotFoundPage } from "@/components/pages/not-found-page"
import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import { OfficeProfileSkeleton } from "@/components/skeletons"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { saveErrorText } from "@/lib/app-errors"
import type { DocumentLanguage, Employee, OfficeProfile } from "@/lib/db"
import type { DocModel } from "@/lib/doc-blocks"
import { clearEditedText } from "@/lib/edited-text"
import { listEmployees } from "@/lib/employees"
import { exportFileName } from "@/lib/export-document"
import {
  countErrors,
  duplicateIncrementOrder,
  notDueUntil,
  incrementOrderType,
  newIncrementOrder,
  orderFileNumber,
  saveIncrementOrder,
  startOverOrder,
  switchLanguage,
  toIncrementOrderForm,
  validateOrder,
  type IncrementOrderForm,
  type IncrementRowForm,
  type SaveOrderResult,
} from "@/lib/increment-order"
import { incrementOrderDocument } from "@/lib/increment-order-document"
import { getOfficeProfile } from "@/lib/office-profile"
import { getDocument } from "@/lib/storage"
import { cn } from "@/lib/utils"

/**
 * Router state of the order page: a new order carries a notice after its
 * first save, and "Start over" from a saved order carries the new order.
 */
interface OrderRouteState {
  notice?: string
  startFrom?: IncrementOrderForm
}

const employeesText = (count: number) =>
  count === 1 ? "1 employee" : `${count} employees`

function savedNotice(result: Extract<SaveOrderResult, { ok: true }>) {
  const parts = ["Order saved."]
  if (result.updatedEmployees > 0) {
    parts.push(
      `Details of ${employeesText(result.updatedEmployees)} updated in the employee list.`
    )
  }
  if (result.addedEmployees > 0) {
    parts.push(
      `${employeesText(result.addedEmployees)} added to the employee list.`
    )
  }
  if (result.addedToProfile > 0) parts.push("Office profile updated.")
  return parts.join(" ")
}

/** "Annual increment order A1-12-2026-DMO", the name of the PDF and Word files. */
function orderExportName(form: IncrementOrderForm) {
  const number = form.fileNo.trim() ? orderFileNumber(form) : ""
  return exportFileName("Annual increment order", number)
}

/** "Anitha K. R. is" / "3 employees are". */
function notDueText(rows: IncrementRowForm[]) {
  if (rows.length === 1) {
    const { name, pen } = rows[0]
    return `${name.en || name.ml || pen || "1 employee"} is`
  }
  return `${rows.length} employees are`
}

/** What Download → PDF (or Ctrl+P) prints, drawn again only when it changes. */
const PrintCopy = memo(function PrintCopy({ model }: { model: DocModel }) {
  return (
    <div className="hidden print:block">
      <DocView model={model} />
    </div>
  )
})

function LeaveDialog({ blocker }: { blocker: ReturnType<typeof useBlocker> }) {
  return (
    <Dialog
      open={blocker.state === "blocked"}
      onOpenChange={(open) => !open && blocker.reset?.()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Leave without saving?</DialogTitle>
          <DialogDescription>
            The changes to this order will be lost.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => blocker.reset?.()}>
            Stay
          </Button>
          <Button variant="destructive" onClick={() => blocker.proceed?.()}>
            Leave
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function StartOverDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Start a new order?</DialogTitle>
          <DialogDescription>
            This order is not saved or downloaded, and its changes will be lost.
            The office, the officer and the Copy to lines stay.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Keep editing
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            Start over
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function OrderEditor({
  initial,
  documentId,
  copiedFrom,
  profile,
  employees,
  edited,
}: {
  initial: IncrementOrderForm
  documentId?: string
  /** The saved order's text as edited by hand, if it was. */
  edited?: DocModel
  /** File number of the order this new one was copied from. */
  copiedFrom?: string
  profile: OfficeProfile | null
  employees: Employee[]
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState(initial)
  // A copy is not saved yet, so it starts as unsaved changes.
  const [savedJson, setSavedJson] = useState(() =>
    copiedFrom === undefined ? JSON.stringify(initial) : ""
  )
  // Problems show only after the first save attempt.
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  // Why the last save failed in the browser's storage, if it did.
  const [saveError, setSaveError] = useState<string>()
  // Counts saves that were stopped, to bring the reason into view.
  const [stopped, setStopped] = useState(0)
  const [showPreview, setShowPreview] = useState(true)
  const [notice, setNotice] = useState(
    () => (location.state as OrderRouteState | null)?.notice
  )
  // The form as last downloaded (PDF or Word). Someone who downloads and
  // goes has what they came for, so leaving then is not stopped.
  const [downloadedJson, setDownloadedJson] = useState("")
  const [askStartOver, setAskStartOver] = useState(false)
  const [askRebuild, setAskRebuild] = useState(false)
  // Set while moving to the saved order's address, so that is not blocked.
  const leaving = useRef(false)

  const errors = validateOrder(form)
  const problems = countErrors(errors)
  const formJson = JSON.stringify(form)
  const dirty = formJson !== savedJson
  // Changes made since the last save and the last download.
  const unkept = dirty && formJson !== downloadedJson
  const fresh =
    !documentId && copiedFrom === undefined && !dirty && form.rows.length === 0
  // The page is drawn from a copy of the form that may lag a keystroke
  // behind: React draws it after the form, so typing in a long order does
  // not wait for the A4 page. Text edited by hand is what prints, until it
  // is rebuilt from the form.
  const pageForm = useDeferredValue(form)
  const model = useMemo(
    () => edited ?? incrementOrderDocument(pageForm),
    [edited, pageForm]
  )
  const notDue = form.rows.filter((row) => notDueUntil(row, form.orderDate))

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      unkept &&
      !leaving.current &&
      // A copy and a new order share a path, so the query counts too.
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search)
  )

  const set = useCallback(
    <K extends keyof IncrementOrderForm>(
      key: K,
      value: IncrementOrderForm[K]
    ) => {
      setForm((current) => ({ ...current, [key]: value }))
      setNotice(undefined)
    },
    []
  )
  const patch = useCallback((changes: Partial<IncrementOrderForm>) => {
    setForm((current) => ({ ...current, ...changes }))
    setNotice(undefined)
  }, [])
  const setRows = useCallback(
    (rows: IncrementOrderForm["rows"]) => set("rows", rows),
    [set]
  )

  function changeLanguage(language: DocumentLanguage) {
    setForm((current) => switchLanguage(current, profile, language))
    setNotice(undefined)
  }

  /** Saves the order; with `thenEdit`, then opens its text in the editor. */
  async function save(thenEdit = false) {
    if (saving) return
    setTried(true)
    if (problems > 0) {
      setStopped((count) => count + 1)
      return
    }
    setSaving(true)
    setSaveError(undefined)
    let result: SaveOrderResult
    try {
      result = await saveIncrementOrder(form, documentId)
    } catch (error) {
      console.error(error)
      setSaveError(saveErrorText(error))
      setStopped((count) => count + 1)
      return
    } finally {
      setSaving(false)
    }
    if (!result.ok) return

    const message = savedNotice(result)
    if (thenEdit) {
      leaving.current = true
      navigate(`/documents/${incrementOrderType}/${result.document.id}/edit`, {
        // A new order's address is replaced by its saved one's.
        replace: !documentId,
      })
      return
    }
    if (!documentId) {
      leaving.current = true
      navigate(`/documents/${incrementOrderType}/${result.document.id}`, {
        replace: true,
        state: { notice: message } satisfies OrderRouteState,
      })
      return
    }
    const saved = result.document.data as IncrementOrderForm
    setForm(saved)
    setSavedJson(JSON.stringify(saved))
    setNotice(message)
  }

  function editText() {
    if (documentId && !dirty) {
      navigate(`/documents/${incrementOrderType}/${documentId}/edit`)
    } else {
      void save(true)
    }
  }

  async function rebuild() {
    setAskRebuild(false)
    try {
      if (documentId) await clearEditedText(documentId)
    } catch (error) {
      console.error(error)
      setSaveError(saveErrorText(error))
    }
  }

  // A save stopped by problems or by the browser may be pressed far down
  // the page (or with Ctrl+S): scroll its alert into view.
  useEffect(() => {
    if (stopped === 0) return
    document
      .getElementById("order-save-alert")
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [stopped])

  // Ctrl+S saves, as in the text editor. Read through a ref, so the
  // listener is added once.
  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "s"
      ) {
        event.preventDefault()
        // Not while a popup is open: its own changes are not in the form yet.
        if (document.querySelector("[role=dialog][data-open]")) return
        void saveRef.current()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  // Closing the tab or reloading with changes not saved or downloaded asks
  // first, as leaving for another page in the app does.
  useEffect(() => {
    if (!unkept) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [unkept])

  function startOver() {
    setAskStartOver(false)
    const next = startOverOrder(form)
    // A saved order or a copy has its own address: go to a new order's.
    if (documentId || copiedFrom !== undefined) {
      leaving.current = true
      navigate(`/documents/${incrementOrderType}`, {
        state: { startFrom: next } satisfies OrderRouteState,
      })
      return
    }
    setForm(next)
    setSavedJson(JSON.stringify(next))
    setDownloadedJson("")
    setTried(false)
    setNotice(undefined)
    window.scrollTo({ top: 0 })
  }

  const shownErrors = tried ? errors : { order: {}, rows: {} }

  return (
    <div
      className={cn("mx-auto", showPreview ? "max-w-[1800px]" : "max-w-7xl")}
    >
      <PageHeader
        title={
          documentId ? "Annual increment order" : "New annual increment order"
        }
        description="Sanction of annual increment for one or many employees. New pay and dates are worked out under the 11th Pay Revision; you can change them."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {dirty && <Badge variant="warning-light">Unsaved changes</Badge>}
            {!fresh && (
              <Button
                variant="outline"
                onClick={() => (unkept ? setAskStartOver(true) : startOver())}
              >
                <RotateCcw data-icon="inline-start" />
                Start over
              </Button>
            )}
            <ExportMenu
              model={model}
              fileName={orderExportName(form)}
              onDownload={() => setDownloadedJson(formJson)}
            />
            <Button
              variant="outline"
              onClick={editText}
              disabled={saving}
              title={
                documentId && !dirty
                  ? undefined
                  : "Saves the order first, then opens its text"
              }
            >
              <FilePen data-icon="inline-start" />
              Edit text
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowPreview((shown) => !shown)}
              aria-pressed={showPreview}
            >
              {showPreview ? <EyeOff /> : <Eye />}
              {showPreview ? "Hide preview" : "Show preview"}
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <Save data-icon="inline-start" />
              )}
              {saving ? "Saving…" : "Save order"}
            </Button>
          </div>
        }
      />

      {/* minmax(0, …) keeps the wide employee table from widening the page:
          it scrolls inside its frame. On wide screens the preview sits beside
          the form and stays in view; otherwise it comes after the form. */}
      <div
        className={cn(
          "grid grid-cols-1 items-start gap-6 print:hidden",
          showPreview && "2xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
        )}
      >
        <div className="grid grid-cols-1 gap-6">
          {tried && problems > 0 && (
            <Alert id="order-save-alert" variant="destructive">
              <CircleAlert />
              <AlertTitle>
                {problems === 1
                  ? "1 thing to fix before saving"
                  : `${problems} things to fix before saving`}
              </AlertTitle>
              <AlertDescription>
                They are marked in the order details and in the Status column.
                Click an employee to fill in what is missing.
              </AlertDescription>
            </Alert>
          )}
          {saveError && !(tried && problems > 0) && (
            <Alert id="order-save-alert" variant="destructive">
              <CircleAlert />
              <AlertTitle>The order was not saved</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}
          {copiedFrom !== undefined && !documentId && (
            <Alert variant="info">
              <Copy />
              <AlertTitle>
                Copy of {copiedFrom || "a saved order"}, not saved yet
              </AlertTitle>
              <AlertDescription>
                The file number is cleared and the date is today. Each employee
                is moved on to the next increment: last time&apos;s new pay is
                now the present pay.{" "}
                {notDue.length > 0
                  ? `${notDueText(notDue)} not due this month (marked “Not due”); remove ${notDue.length === 1 ? "that employee" : "them"} if they should not be in this order, then save.`
                  : "Everyone is due by this month. Check, then save."}
              </AlertDescription>
            </Alert>
          )}
          {edited && (
            <Alert variant="info">
              <FilePen />
              <AlertTitle>The text of this order was edited by hand</AlertTitle>
              <AlertDescription>
                The preview, PDF and Word file use the edited text. Changes made
                in this form do not show in them until you rebuild the text from
                the form.
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={editText}>
                    Edit text
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAskRebuild(true)}
                  >
                    <RotateCcw data-icon="inline-start" />
                    Rebuild from form
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}
          {notice && (
            <Alert variant="success">
              <CircleCheck />
              <AlertTitle>{notice}</AlertTitle>
              <AlertDescription>
                Use Download for the PDF or the Word file.
              </AlertDescription>
            </Alert>
          )}

          <OrderDetails
            form={form}
            set={set}
            patch={patch}
            onLanguageChange={changeLanguage}
            profile={profile}
            errors={shownErrors.order}
          />
          <OrderEmployees
            rows={form.rows}
            onChange={setRows}
            language={form.language}
            employees={employees}
            orderDate={form.orderDate}
            showErrors={tried}
            error={shownErrors.order.rows}
          />
        </div>
        {showPreview && (
          <div className="mx-auto w-full max-w-[210mm] 2xl:sticky 2xl:top-6 2xl:max-w-none">
            <OrderPreview model={model} />
          </div>
        )}
      </div>

      {/* On phones the buttons at the top are far away once the form is
          filled: Save and Download stay at the bottom of the screen. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-6 -mb-4 flex items-center justify-end gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur md:hidden print:hidden">
        <ExportMenu
          model={model}
          fileName={orderExportName(form)}
          onDownload={() => setDownloadedJson(formJson)}
        />
        <Button onClick={() => void save()} disabled={saving}>
          {saving ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <Save data-icon="inline-start" />
          )}
          {saving ? "Saving…" : "Save order"}
        </Button>
      </div>

      {/* What "Download → PDF" (or Ctrl+P) prints: the order alone. */}
      <PrintCopy model={model} />

      <LeaveDialog blocker={blocker} />
      <StartOverDialog
        open={askStartOver}
        onOpenChange={setAskStartOver}
        onConfirm={startOver}
      />
      <Dialog open={askRebuild} onOpenChange={setAskRebuild}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rebuild the text from the form?</DialogTitle>
            <DialogDescription>
              The changes made in the text editor are thrown away, and the text
              is made again from this form. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAskRebuild(false)}>
              Keep the edited text
            </Button>
            <Button variant="destructive" onClick={() => void rebuild()}>
              Rebuild from form
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/**
 * The annual increment order form: a new order at
 * /documents/annual-increment, a saved one at /documents/annual-increment/:id.
 */
export function IncrementOrderPage() {
  const { documentId } = useParams()
  // ?copy=<id> starts a new order from saved order <id>.
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const startFrom = (location.state as OrderRouteState | null)?.startFrom
  const copyId = documentId
    ? undefined
    : (searchParams.get("copy") ?? undefined)
  const readId = documentId ?? copyId
  const profile = useLiveQuery(getOfficeProfile)
  const employees = useLiveQuery(listEmployees)
  // Tagged with the id it was read for: after the address changes, the last
  // result is still returned until the new one is read.
  const loaded = useLiveQuery(
    async () => ({
      readId,
      document: readId ? await getDocument(readId) : undefined,
    }),
    [readId]
  )

  if (
    profile === undefined ||
    employees === undefined ||
    loaded === undefined ||
    loaded.readId !== readId
  ) {
    return (
      <div className="mx-auto max-w-7xl">
        <OfficeProfileSkeleton />
      </div>
    )
  }
  const saved = loaded.document
  if (readId && saved?.type !== incrementOrderType) return <NotFoundPage />

  if (copyId && saved) {
    const source = toIncrementOrderForm(saved.data, profile)
    return (
      <OrderEditor
        key={`copy-${copyId}`}
        initial={duplicateIncrementOrder(source, employees)}
        copiedFrom={orderFileNumber(source)}
        profile={profile}
        employees={employees}
      />
    )
  }

  return (
    <OrderEditor
      key={documentId ?? "new"}
      initial={
        saved
          ? toIncrementOrderForm(saved.data, profile)
          : startFrom
            ? toIncrementOrderForm(startFrom, profile)
            : newIncrementOrder(profile)
      }
      documentId={documentId}
      profile={profile}
      employees={employees}
      edited={saved?.edited}
    />
  )
}
