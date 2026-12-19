import {
  CircleAlert,
  CircleCheck,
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
  type ReactNode,
} from "react"
import { useBlocker, useLocation, useNavigate } from "react-router"

import { DocView } from "@/components/doc-view"
import { ExportMenu } from "@/components/export-menu"
import { PageHeader } from "@/components/page-header"
import { OrderPreview } from "@/components/proceedings/order-preview"
import { PresetField } from "@/components/proceedings/preset-field"
import { ProceedingsDetails } from "@/components/proceedings/proceedings-details"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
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
import type { ProceedingsRouteState } from "@/hooks/use-proceedings-source"
import { saveErrorText } from "@/lib/app-errors"
import type { DocumentLanguage, OfficeProfile, SavedDocument } from "@/lib/db"
import type { DocModel } from "@/lib/doc-blocks"
import { getDocumentType } from "@/lib/document-types"
import { clearEditedText } from "@/lib/edited-text"
import type { ProceedingsForm } from "@/lib/proceedings"
import type { Preset, PresetErrors } from "@/lib/proceedings-preset"
import { cn } from "@/lib/utils"

/** How a save went: refused for problems, or saved with a notice to show. */
export type ProceedingsSaveResult =
  { ok: true; document: SavedDocument; notice: string } | { ok: false }

/** What the proceeding's own sections are drawn with. */
export interface ProceedingsParts<Form, Errors> {
  form: Form
  patch: (changes: Partial<Form>) => void
  /** The problems to mark, once a save was tried; else undefined. */
  errors: Errors | undefined
}

export interface ProceedingsEditorProps<
  Form extends ProceedingsForm,
  Errors extends PresetErrors,
> {
  /** The preset the order is made with. */
  preset: Preset<Form, Errors>
  description: string
  initial: Form
  /** The saved order's id; undefined for a new order or a copy. */
  documentId?: string
  /** The saved order's text as edited by hand, if it was. */
  edited?: DocModel
  /** Whether the order is a copy of a saved one, not saved yet. */
  isCopy?: boolean
  profile: OfficeProfile | null
  /** Where the problems are marked, under "N things to fix before saving". */
  problemsHint: string
  /** Under the subject: how the preset fills it in, if it does. */
  subjectHint?: string
  /** Alerts of this proceeding, above the form (e.g. what a copy changed). */
  notes?: (form: Form) => ReactNode
  /** The preset's own sections, after the Order section. */
  children: (parts: ProceedingsParts<Form, Errors>) => ReactNode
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

function RebuildDialog({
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
          <DialogTitle>Rebuild the text from the form?</DialogTitle>
          <DialogDescription>
            The changes made in the text editor are thrown away, and the text is
            made again from this form. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Keep the edited text
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            Rebuild from form
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PresetDialog({
  target,
  current,
  saved,
  onCancel,
  onConfirm,
}: {
  /** The preset picked, or undefined while the dialog is closed. */
  target: string | undefined
  current: string
  /** Whether the order is saved (it then stays as it is). */
  saved: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const title = (id: string | undefined) => getDocumentType(id)?.title ?? ""
  return (
    <Dialog
      open={target !== undefined}
      onOpenChange={(open) => !open && onCancel()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change the preset to {title(target)}?</DialogTitle>
          <DialogDescription>
            {saved
              ? `A new ${title(target)} order starts. This saved order stays as it is.`
              : `What you filled in for ${title(current)}, the subject and the Read list are cleared.`}{" "}
            The office, officer, language, To and Copy to stay
            {saved ? "." : ", and so do the file number and date."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Keep {title(current)}
          </Button>
          <Button onClick={onConfirm}>Change preset</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function SaveButton({
  saving,
  onSave,
}: {
  saving: boolean
  onSave: () => void
}) {
  return (
    <Button onClick={onSave} disabled={saving}>
      {saving ? (
        <Spinner data-icon="inline-start" />
      ) : (
        <Save data-icon="inline-start" />
      )}
      {saving ? "Saving…" : "Save order"}
    </Button>
  )
}

/**
 * The proceedings builder's screen, the same for every preset: the buttons
 * (Start over, Download, Edit text, preview, Save), Ctrl+S, the warning
 * before leaving with changes, the alerts, the Order section with the Preset
 * picker, the A4 preview and what prints. The preset adds its own sections.
 */
export function ProceedingsEditor<
  Form extends ProceedingsForm,
  Errors extends PresetErrors,
>({
  preset,
  description,
  initial,
  documentId,
  edited,
  isCopy = false,
  profile,
  problemsHint,
  subjectHint,
  notes,
  children,
}: ProceedingsEditorProps<Form, Errors>) {
  const {
    typeId,
    orderTitle: title,
    validate,
    countErrors,
    startOver: startOverForm,
    switchLanguage,
    toText,
    fileName,
    follow,
  } = preset
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState(initial)
  // A copy is not saved yet, so it starts as unsaved changes.
  const [savedJson, setSavedJson] = useState(() =>
    isCopy ? "" : JSON.stringify(initial)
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
    () => (location.state as ProceedingsRouteState | null)?.notice
  )
  // The form as last downloaded (PDF or Word). Someone who downloads and
  // goes has what they came for, so leaving then is not stopped.
  const [downloadedJson, setDownloadedJson] = useState("")
  const [askStartOver, setAskStartOver] = useState(false)
  const [askRebuild, setAskRebuild] = useState(false)
  // The preset picked, while asking before moving to it.
  const [askPreset, setAskPreset] = useState<string>()
  // Set while moving to the saved order's address, so that is not blocked.
  const leaving = useRef(false)

  const errors = validate(form)
  const problems = countErrors(errors)
  const formJson = JSON.stringify(form)
  const dirty = formJson !== savedJson
  // Changes made since the last save and the last download.
  const unkept = dirty && formJson !== downloadedJson
  // A new order as it started (or after Start over): nothing to start over.
  const fresh = !documentId && !isCopy && !dirty
  // The page is drawn from a copy of the form that may lag a keystroke
  // behind: React draws it after the form, so typing in a long order does
  // not wait for the A4 page. Text edited by hand is what prints, until it
  // is rebuilt from the form.
  const pageForm = useDeferredValue(form)
  const model = useMemo(
    () => edited ?? toText(pageForm),
    [edited, pageForm, toText]
  )

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      unkept &&
      !leaving.current &&
      // A copy and a new order share a path, so the query counts too.
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search)
  )

  const patch = useCallback(
    (changes: Partial<Form>) => {
      setForm((current) => {
        const next = { ...current, ...changes }
        return follow ? follow(current, next) : next
      })
      setNotice(undefined)
    },
    [follow]
  )
  const patchDetails = useCallback(
    (changes: Partial<ProceedingsForm>) => patch(changes as Partial<Form>),
    [patch]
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
    let result: ProceedingsSaveResult
    try {
      result = await preset.save(form, documentId)
    } catch (error) {
      console.error(error)
      setSaveError(saveErrorText(error))
      setStopped((count) => count + 1)
      return
    } finally {
      setSaving(false)
    }
    if (!result.ok) return

    if (thenEdit) {
      leaving.current = true
      navigate(`/documents/${typeId}/${result.document.id}/edit`, {
        // A new order's address is replaced by its saved one's.
        replace: !documentId,
      })
      return
    }
    if (!documentId) {
      leaving.current = true
      navigate(`/documents/${typeId}/${result.document.id}`, {
        replace: true,
        state: { notice: result.notice } satisfies ProceedingsRouteState,
      })
      return
    }
    const saved = result.document.data as Form
    setForm(saved)
    setSavedJson(JSON.stringify(saved))
    setNotice(result.notice)
  }

  function editText() {
    if (documentId && !dirty) {
      navigate(`/documents/${typeId}/${documentId}/edit`)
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
    const next = startOverForm(form)
    // A saved order or a copy has its own address: go to a new order's.
    if (documentId || isCopy) {
      leaving.current = true
      navigate(`/documents/${typeId}`, {
        state: { startFrom: next } satisfies ProceedingsRouteState,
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

  /**
   * Moves to preset `id`: a new order of that kind, with this order's office,
   * officer, number, date, To and Copy to.
   */
  function goToPreset(id: string) {
    setAskPreset(undefined)
    leaving.current = true
    navigate(`/documents/${id}`, {
      // A new order is replaced; a saved one stays in the history.
      replace: !documentId,
      state: {
        startFrom: preset.carry(form, documentId !== undefined || isCopy),
      } satisfies ProceedingsRouteState,
    })
  }

  function choosePreset(id: string) {
    if (id === typeId) return
    if (documentId || isCopy || preset.losesOnSwitch(form)) setAskPreset(id)
    else goToPreset(id)
  }

  const shownErrors = tried ? errors : undefined
  const exportMenu = (
    <ExportMenu
      model={model}
      fileName={fileName(form)}
      onDownload={() => setDownloadedJson(formJson)}
    />
  )

  return (
    <div
      className={cn("mx-auto", showPreview ? "max-w-[1800px]" : "max-w-7xl")}
    >
      <PageHeader
        title={documentId ? title : `New ${title.toLowerCase()}`}
        description={description}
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
            {exportMenu}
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
            <SaveButton saving={saving} onSave={() => void save()} />
          </div>
        }
      />

      {/* minmax(0, …) keeps a wide table from widening the page: it scrolls
          inside its frame. On wide screens the preview sits beside the form
          and stays in view; otherwise it comes after the form. */}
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
              <AlertDescription>{problemsHint}</AlertDescription>
            </Alert>
          )}
          {saveError && !(tried && problems > 0) && (
            <Alert id="order-save-alert" variant="destructive">
              <CircleAlert />
              <AlertTitle>The order was not saved</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}
          {notes?.(form)}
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

          <ProceedingsDetails
            form={form}
            patch={patchDetails}
            onLanguageChange={changeLanguage}
            profile={profile}
            errors={shownErrors?.order ?? {}}
            subjectHint={subjectHint}
            presetField={<PresetField value={typeId} onChange={choosePreset} />}
          />
          {children({ form, patch, errors: shownErrors })}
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
        {exportMenu}
        <SaveButton saving={saving} onSave={() => void save()} />
      </div>

      {/* What "Download → PDF" (or Ctrl+P) prints: the order alone. */}
      <PrintCopy model={model} />

      <LeaveDialog blocker={blocker} />
      <StartOverDialog
        open={askStartOver}
        onOpenChange={setAskStartOver}
        onConfirm={startOver}
      />
      <RebuildDialog
        open={askRebuild}
        onOpenChange={setAskRebuild}
        onConfirm={() => void rebuild()}
      />
      <PresetDialog
        target={askPreset}
        current={typeId}
        saved={documentId !== undefined}
        onCancel={() => setAskPreset(undefined)}
        onConfirm={() => askPreset && goToPreset(askPreset)}
      />
    </div>
  )
}
