import { useLiveQuery } from "dexie-react-hooks"
import { ArrowLeft, CircleAlert, RotateCcw, Save } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Link, useBlocker, useParams } from "react-router"

import { DocView } from "@/components/doc-view"
import { ExportMenu } from "@/components/export-menu"
import { NotFoundPage } from "@/components/pages/not-found-page"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import { TextEditor } from "@/components/text-editor/text-editor"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { usePageTitle } from "@/hooks/use-page-title"
import { saveErrorText } from "@/lib/app-errors"
import type { OfficeProfile, SavedDocument } from "@/lib/db"
import { countMissing, type DocModel } from "@/lib/doc-blocks"
import {
  canEditText,
  clearEditedText,
  documentFileName,
  formText,
  saveEditedText,
} from "@/lib/edited-text"
import { getOfficeProfile } from "@/lib/office-profile"
import { getDocument } from "@/lib/storage"

function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  cancel,
  confirm,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  cancel: string
  confirm: string
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {cancel}
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            {confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DocumentTextEditor({
  document,
  profile,
  fromForm,
}: {
  document: SavedDocument
  profile: OfficeProfile | null
  fromForm: DocModel
}) {
  const [text, setText] = useState(() => document.edited ?? fromForm)
  // Rebuilding from the form opens the editor afresh with the form's text.
  const [opened, setOpened] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [askRebuild, setAskRebuild] = useState(false)
  // Why the browser did not save the text, if it did not.
  const [saveError, setSaveError] = useState<string>()
  const orderPath = `/documents/${document.type}/${document.id}`
  const gaps = countMissing(text)

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname
  )

  // Closing the tab or reloading with unsaved text asks first.
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  async function save() {
    if (saving) return
    setSaving(true)
    setSaveError(undefined)
    try {
      await saveEditedText(document.id, text)
      setDirty(false)
    } catch (error) {
      console.error(error)
      setSaveError(saveErrorText(error))
    } finally {
      setSaving(false)
    }
  }

  // Ctrl+S saves, as in a word processor.
  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault()
        void saveRef.current()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  async function rebuild() {
    setAskRebuild(false)
    try {
      await clearEditedText(document.id)
    } catch (error) {
      console.error(error)
      setSaveError(saveErrorText(error))
      return
    }
    setText(fromForm)
    setOpened((count) => count + 1)
    setDirty(false)
  }

  const edited = dirty || document.edited !== undefined
  usePageTitle("Edit text")

  return (
    <>
      <div className="flex h-dvh flex-col bg-background print:hidden">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2 sm:px-4">
          <Link
            to={orderPath}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <ArrowLeft data-icon="inline-start" />
            Back to order
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="truncate text-sm font-semibold">Edit text</h1>
            <p className="truncate text-xs text-muted-foreground">
              {document.title}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {dirty ? (
              <Badge variant="warning-light">Unsaved changes</Badge>
            ) : (
              document.edited && <Badge variant="success-light">Saved</Badge>
            )}
            {gaps > 0 && (
              <Badge variant="warning-light">
                {gaps === 1 ? "1 gap to fill" : `${gaps} gaps to fill`}
              </Badge>
            )}
            {edited && (
              <Button variant="outline" onClick={() => setAskRebuild(true)}>
                <RotateCcw data-icon="inline-start" />
                Rebuild from form
              </Button>
            )}
            <ExportMenu
              model={text}
              fileName={documentFileName(document, profile)}
            />
            <Button onClick={() => void save()} disabled={saving || !dirty}>
              {saving ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <Save data-icon="inline-start" />
              )}
              {saving ? "Saving…" : "Save text"}
            </Button>
          </div>
        </header>
        {saveError && (
          <Alert
            variant="destructive"
            className="rounded-none border-x-0 border-t-0"
          >
            <CircleAlert />
            <AlertTitle>The text was not saved</AlertTitle>
            <AlertDescription>{saveError}</AlertDescription>
          </Alert>
        )}
        <TextEditor
          key={opened}
          value={text}
          onChange={(next) => {
            setText(next)
            setDirty(true)
          }}
          className="flex-1"
        />
      </div>

      {/* What "Download → PDF" (or Ctrl+P) prints: the text alone. */}
      <div className="hidden print:block">
        <DocView model={text} />
      </div>

      <ConfirmDialog
        open={blocker.state === "blocked"}
        onOpenChange={(open) => !open && blocker.reset?.()}
        title="Leave without saving?"
        description="The changes to the text will be lost."
        cancel="Stay"
        confirm="Leave"
        onConfirm={() => blocker.proceed?.()}
      />
      <ConfirmDialog
        open={askRebuild}
        onOpenChange={setAskRebuild}
        title="Rebuild the text from the form?"
        description="Every change made here is thrown away, and the text is made again from the order form. This cannot be undone."
        cancel="Keep my changes"
        confirm="Rebuild from form"
        onConfirm={() => void rebuild()}
      />
    </>
  )
}

/**
 * The text of a saved document in a full-window rich text editor, at
 * /documents/:typeId/:documentId/edit.
 */
export function EditDocumentPage() {
  const { typeId, documentId } = useParams()
  const profile = useLiveQuery(getOfficeProfile)
  // Tagged with the id it was read for, so a missing document can be told
  // apart from one still loading.
  const loaded = useLiveQuery(
    async () => ({
      documentId,
      document: documentId ? await getDocument(documentId) : undefined,
    }),
    [documentId]
  )

  if (
    profile === undefined ||
    loaded === undefined ||
    loaded.documentId !== documentId
  ) {
    return (
      <div className="flex h-dvh flex-col gap-4 p-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="mx-auto h-full w-full max-w-[210mm]" />
      </div>
    )
  }

  const document = loaded.document
  const fromForm = document && formText(document, profile)
  if (
    !document ||
    !fromForm ||
    document.type !== typeId ||
    !canEditText(document.type)
  ) {
    return (
      <div className="p-6">
        <NotFoundPage />
      </div>
    )
  }

  return (
    <TooltipProvider>
      <DocumentTextEditor
        key={document.id}
        document={document}
        profile={profile}
        fromForm={fromForm}
      />
    </TooltipProvider>
  )
}
