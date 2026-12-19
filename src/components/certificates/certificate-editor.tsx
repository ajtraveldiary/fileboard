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
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useBlocker, useLocation, useNavigate } from "react-router"

import { StatementList } from "@/components/certificates/statement-list"
import { DocView } from "@/components/doc-view"
import { ExportMenu } from "@/components/export-menu"
import { PageHeader } from "@/components/page-header"
import { OrderPreview } from "@/components/proceedings/order-preview"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
import { SuggestField, type Suggestion } from "@/components/suggest-field"
import { TextField } from "@/components/text-field"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import type { ProceedingsRouteState } from "@/hooks/use-proceedings-source"
import { saveErrorText } from "@/lib/app-errors"
import {
  billCertificateTypeId,
  certificateFileName,
  certificateText,
  countCertificateErrors,
  linesChanged,
  pickedCertificateOffice,
  pickedCertificateOfficer,
  presetTitle,
  saveCertificate,
  startOverCertificate,
  validateCertificate,
  withPreset,
  type BillCertificateForm,
  type CertificateSaveResult,
} from "@/lib/certificates/bill-certificate"
import {
  certificatePresetGroups,
  certificatePresets,
} from "@/lib/certificates/bill-certificate-presets"
import type { Office, OfficeProfile, Officer } from "@/lib/db"
import type { DocModel } from "@/lib/doc-blocks"
import { clearEditedText } from "@/lib/edited-text"
import { cn } from "@/lib/utils"

const presetItems = certificatePresets.map((preset) => ({
  value: preset.id,
  label: preset.title,
}))

/** What Download → PDF (or Ctrl+P) prints, drawn again only when it changes. */
const PrintCopy = memo(function PrintCopy({ model }: { model: DocModel }) {
  return (
    <div className="hidden print:block">
      <DocView model={model} />
    </div>
  )
})

/** A yes / no question before something that loses changes. */
function AskDialog({
  open,
  title,
  description,
  keep,
  go,
  destructive = true,
  onCancel,
  onConfirm,
}: {
  open: boolean
  title: string
  description: string
  keep: string
  go: string
  destructive?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            {keep}
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            onClick={onConfirm}
          >
            {go}
          </Button>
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
      {saving ? "Saving…" : "Save certificate"}
    </Button>
  )
}

/** The kind of bill, grouped: picking one lists its statements. */
function PresetPicker({
  value,
  onChange,
}: {
  value: string
  onChange: (presetId: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor="certificate-preset">Kind of bill</FieldLabel>
      <Select
        items={presetItems}
        value={value}
        onValueChange={(next) => next && onChange(next)}
      >
        <SelectTrigger
          id="certificate-preset"
          className="w-full sm:max-w-md"
          aria-describedby="certificate-preset-help"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {certificatePresetGroups.map((group) => (
            <SelectGroup key={group}>
              <SelectLabel>{group}</SelectLabel>
              {certificatePresets
                .filter((preset) => preset.group === group)
                .map((preset) => (
                  <SelectItem key={preset.id} value={preset.id}>
                    {preset.title}
                  </SelectItem>
                ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      <FieldDescription id="certificate-preset-help">
        Lists the usual statements for that bill. Untick what does not apply, or
        add your own.
      </FieldDescription>
    </Field>
  )
}

/**
 * The certificate builder's screen: the buttons (Start over, Download, Edit
 * text, preview, Save), Ctrl+S, the warning before leaving with changes,
 * the Certificate and Statements sections, the A4 preview and what prints.
 */
export function CertificateEditor({
  initial,
  documentId,
  edited,
  isCopy = false,
  profile,
}: {
  initial: BillCertificateForm
  /** The saved certificate's id; undefined for a new one or a copy. */
  documentId?: string
  /** The saved certificate's text as edited by hand, if it was. */
  edited?: DocModel
  isCopy?: boolean
  profile: OfficeProfile | null
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState(initial)
  // A copy is not saved yet, so it starts as unsaved changes.
  const [savedJson, setSavedJson] = useState(() =>
    isCopy ? "" : JSON.stringify(initial)
  )
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const [stopped, setStopped] = useState(0)
  const [showPreview, setShowPreview] = useState(true)
  const [notice, setNotice] = useState(
    () => (location.state as ProceedingsRouteState | null)?.notice
  )
  const [downloadedJson, setDownloadedJson] = useState("")
  const [askStartOver, setAskStartOver] = useState(false)
  const [askRebuild, setAskRebuild] = useState(false)
  const [askPreset, setAskPreset] = useState<string>()
  const leaving = useRef(false)

  const errors = validateCertificate(form)
  const problems = countCertificateErrors(errors)
  const shown = tried ? errors : {}
  const formJson = JSON.stringify(form)
  const dirty = formJson !== savedJson
  const unkept = dirty && formJson !== downloadedJson
  const fresh = !documentId && !isCopy && !dirty
  const pageForm = useDeferredValue(form)
  const model = useMemo(
    () => edited ?? certificateText(pageForm),
    [edited, pageForm]
  )

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      unkept &&
      !leaving.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search)
  )

  function patch(changes: Partial<BillCertificateForm>) {
    setForm((current) => ({ ...current, ...changes }))
    setNotice(undefined)
  }

  async function save(thenEdit = false) {
    if (saving) return
    setTried(true)
    if (problems > 0) {
      setStopped((count) => count + 1)
      return
    }
    setSaving(true)
    setSaveError(undefined)
    let result: CertificateSaveResult
    try {
      result = await saveCertificate(form, documentId)
    } catch (error) {
      console.error(error)
      setSaveError(saveErrorText(error))
      setStopped((count) => count + 1)
      return
    } finally {
      setSaving(false)
    }
    if (!result.ok) return

    const address = `/documents/${billCertificateTypeId}/${result.id}`
    if (thenEdit) {
      leaving.current = true
      navigate(`${address}/edit`, { replace: !documentId })
      return
    }
    if (!documentId) {
      leaving.current = true
      navigate(address, {
        replace: true,
        state: { notice: "Certificate saved." } satisfies ProceedingsRouteState,
      })
      return
    }
    setSavedJson(formJson)
    setNotice("Certificate saved.")
  }

  function editText() {
    if (documentId && !dirty) {
      navigate(`/documents/${billCertificateTypeId}/${documentId}/edit`)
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

  function startOver() {
    setAskStartOver(false)
    const next = startOverCertificate(form)
    if (documentId || isCopy) {
      leaving.current = true
      navigate(`/documents/${billCertificateTypeId}`, {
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

  function choosePreset(presetId: string) {
    if (presetId === form.presetId) return
    if (linesChanged(form)) setAskPreset(presetId)
    else patch(withPreset(form, presetId))
  }

  useEffect(() => {
    if (stopped === 0) return
    document
      .getElementById("certificate-save-alert")
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [stopped])

  // Ctrl+S saves. Read through a ref, so the listener is added once.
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
        if (document.querySelector("[role=dialog][data-open]")) return
        void saveRef.current()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  useEffect(() => {
    if (!unkept) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [unkept])

  const officeSuggestions: Suggestion<Office>[] = (profile?.offices ?? []).map(
    (office) => ({
      key: office.id,
      text: office.name.en,
      detail: office.place.en,
      value: office,
    })
  )
  const officerSuggestions: Suggestion<Officer>[] = (
    profile?.officers ?? []
  ).map((officer) => ({
    key: officer.id,
    text: officer.name.en,
    detail: officer.designation.en,
    value: officer,
  }))
  const designationSuggestions: Suggestion<string>[] = [
    ...new Set(
      (profile?.officers ?? [])
        .map((officer) => officer.designation.en.trim())
        .filter(Boolean)
    ),
  ].map((text) => ({ key: text, text, value: text }))

  const ticked = form.lines.filter((line) => line.on).length
  const exportMenu = (
    <ExportMenu
      model={model}
      fileName={certificateFileName(form)}
      what="certificate"
      gapsNote="Empty blanks print as dotted lines, to fill by hand; other gaps print in brackets, such as [office name]. Fill them first, or download now."
      onDownload={() => setDownloadedJson(formJson)}
    />
  )

  return (
    <div
      className={cn("mx-auto", showPreview ? "max-w-[1800px]" : "max-w-7xl")}
    >
      <PageHeader
        title={documentId ? "Bill certificate" : "New bill certificate"}
        description="The certificates to attach to a salary or claim bill, on the office's heading, ready to sign."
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
                  : "Saves the certificate first, then opens its text"
              }
            >
              <FilePen data-icon="inline-start" />
              Edit text
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowPreview((on) => !on)}
              aria-pressed={showPreview}
            >
              {showPreview ? <EyeOff /> : <Eye />}
              {showPreview ? "Hide preview" : "Show preview"}
            </Button>
            <SaveButton saving={saving} onSave={() => void save()} />
          </div>
        }
      />

      <div
        className={cn(
          "grid grid-cols-1 items-start gap-6 print:hidden",
          showPreview && "2xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
        )}
      >
        <div className="grid grid-cols-1 gap-6">
          {tried && problems > 0 && (
            <Alert id="certificate-save-alert" variant="destructive">
              <CircleAlert />
              <AlertTitle>
                {problems === 1
                  ? "1 thing to fix before saving"
                  : `${problems} things to fix before saving`}
              </AlertTitle>
              <AlertDescription>
                The fields to fix are marked in red below.
              </AlertDescription>
            </Alert>
          )}
          {saveError && !(tried && problems > 0) && (
            <Alert id="certificate-save-alert" variant="destructive">
              <CircleAlert />
              <AlertTitle>The certificate was not saved</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}
          {isCopy && (
            <Alert variant="info">
              <Copy />
              <AlertTitle>
                Copy of a saved certificate, not saved yet
              </AlertTitle>
              <AlertDescription>
                The date is today. Check the statements, then save.
              </AlertDescription>
            </Alert>
          )}
          {edited && (
            <Alert variant="info">
              <FilePen />
              <AlertTitle>
                The text of this certificate was edited by hand
              </AlertTitle>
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

          <Frame>
            <FrameHeader>
              <FrameTitle role="heading" aria-level={2}>
                Certificate
              </FrameTitle>
              <FrameDescription>
                {officeSuggestions.length + officerSuggestions.length === 0
                  ? "Type the office and the officer who signs. Add them in Office profile to pick them next time."
                  : "Type the office and officer, or pick them from the office profile."}
              </FrameDescription>
            </FrameHeader>
            <FramePanel>
              <FieldGroup>
                <PresetPicker value={form.presetId} onChange={choosePreset} />
                <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                  <SuggestField
                    id="certificate-office"
                    label="Office name"
                    required
                    placeholder="District Medical Office"
                    value={form.officeName}
                    error={shown.officeName}
                    suggestions={officeSuggestions}
                    onPick={(office) => patch(pickedCertificateOffice(office))}
                    onValueChange={(text) => patch({ officeName: text })}
                  />
                  <TextField
                    id="certificate-ddo-code"
                    label="DDO code"
                    autoComplete="off"
                    placeholder="0123456789"
                    value={form.ddoCode}
                    onChange={(event) => patch({ ddoCode: event.target.value })}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    id="certificate-place"
                    label="Place"
                    autoComplete="off"
                    placeholder="Kannur"
                    value={form.place}
                    onChange={(event) => patch({ place: event.target.value })}
                  />
                  <TextField
                    id="certificate-date"
                    label="Date"
                    required
                    type="date"
                    value={form.date}
                    error={shown.date}
                    onChange={(event) => patch({ date: event.target.value })}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <SuggestField
                    id="certificate-officer"
                    label="Signed by"
                    required
                    placeholder="Officer's name"
                    value={form.officerName}
                    error={shown.officerName}
                    suggestions={officerSuggestions}
                    onPick={(officer) =>
                      patch(pickedCertificateOfficer(officer))
                    }
                    onValueChange={(text) => patch({ officerName: text })}
                  />
                  <SuggestField
                    id="certificate-designation"
                    label="Designation"
                    required
                    placeholder="Drawing and Disbursing Officer"
                    value={form.officerDesignation}
                    error={shown.officerDesignation}
                    suggestions={designationSuggestions}
                    onValueChange={(text) =>
                      patch({ officerDesignation: text })
                    }
                  />
                </div>
              </FieldGroup>
            </FramePanel>
          </Frame>

          <Frame>
            <FrameHeader>
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-col">
                  <FrameTitle role="heading" aria-level={2}>
                    Statements
                  </FrameTitle>
                  <FrameDescription>
                    Ticked statements print, numbered. Fill the blanks under a
                    statement, change any wording, or drag a statement by its
                    grip. A blank left empty prints as a dotted line.
                  </FrameDescription>
                </div>
                <Badge variant="outline">
                  {ticked} of {form.lines.length} ticked
                </Badge>
              </div>
            </FrameHeader>
            <FramePanel>
              <StatementList
                lines={form.lines}
                onChange={(lines) => patch({ lines })}
                error={shown.lines}
              />
            </FramePanel>
          </Frame>
        </div>
        {showPreview && (
          <div className="mx-auto w-full max-w-[210mm] 2xl:sticky 2xl:top-6 2xl:max-w-none">
            <OrderPreview model={model} what="certificate" />
          </div>
        )}
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 mt-6 -mb-4 flex items-center justify-end gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur md:hidden print:hidden">
        {exportMenu}
        <SaveButton saving={saving} onSave={() => void save()} />
      </div>

      <PrintCopy model={model} />

      <AskDialog
        open={blocker.state === "blocked"}
        title="Leave without saving?"
        description="The changes to this certificate will be lost."
        keep="Stay"
        go="Leave"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
      <AskDialog
        open={askStartOver}
        title="Start a new certificate?"
        description="This certificate is not saved or downloaded, and its changes will be lost. The office, DDO code, officer and kind of bill stay."
        keep="Keep editing"
        go="Start over"
        onCancel={() => setAskStartOver(false)}
        onConfirm={startOver}
      />
      <AskDialog
        open={askRebuild}
        title="Rebuild the text from the form?"
        description="The changes made in the text editor are thrown away, and the text is made again from this form. This cannot be undone."
        keep="Keep the edited text"
        go="Rebuild from form"
        onCancel={() => setAskRebuild(false)}
        onConfirm={() => void rebuild()}
      />
      <AskDialog
        open={askPreset !== undefined}
        title={`Change to ${askPreset ? presetTitle(askPreset) : ""}?`}
        description="The statements you ticked, changed or added are replaced by that bill's statements. The office, DDO code, date and officer stay."
        keep={`Keep ${presetTitle(form.presetId)}`}
        go="Change kind of bill"
        destructive={false}
        onCancel={() => setAskPreset(undefined)}
        onConfirm={() => {
          if (askPreset) patch(withPreset(form, askPreset))
          setAskPreset(undefined)
        }}
      />
    </div>
  )
}
