import { ChevronDown, Download } from "lucide-react"
import { useState } from "react"

import { FileType } from "@/components/reui/file-type"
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { countMissing, type DocModel } from "@/lib/doc-blocks"
import { downloadDocx, printDocument } from "@/lib/export-document"

type Format = "pdf" | "docx"

const formatName: Record<Format, string> = { pdf: "PDF", docx: "Word file" }

/**
 * "Download" with PDF and Word. A document that still has gaps asks first,
 * since they would show in the file as "[file number]" and so on.
 */
export function ExportMenu({
  model,
  fileName,
  onDownload,
  what = "order",
  gapsNote = "Gaps show in the file in brackets, such as [file number]. Fill them first, or download now and fill them in the file.",
}: {
  model: DocModel
  fileName: string
  /** What the document is called in the gaps dialog: "order". */
  what?: string
  /** How the gaps look in the file, in the gaps dialog. */
  gapsNote?: string
  /** Called once the PDF print box opens or the Word file is saved. */
  onDownload?: () => void
}) {
  const [asking, setAsking] = useState<Format | null>(null)
  const [building, setBuilding] = useState(false)
  const [failed, setFailed] = useState(false)
  const gaps = countMissing(model)

  async function run(format: Format) {
    setAsking(null)
    if (format === "pdf") {
      printDocument(fileName)
      onDownload?.()
      return
    }
    setBuilding(true)
    try {
      await downloadDocx(model, fileName)
      onDownload?.()
    } catch (error) {
      console.error(error)
      setFailed(true)
    } finally {
      setBuilding(false)
    }
  }

  function choose(format: Format) {
    if (gaps > 0) setAsking(format)
    else void run(format)
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="outline" disabled={building} />}
        >
          {building ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <Download data-icon="inline-start" />
          )}
          {building ? "Making Word file…" : "Download"}
          <ChevronDown data-icon="inline-end" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          <DropdownMenuItem onClick={() => choose("pdf")} className="gap-2.5">
            <FileType type="pdf" size="xs" aria-hidden="true" />
            <div className="flex flex-col">
              <span>PDF</span>
              <span className="text-xs text-muted-foreground">
                Print, or Save as PDF. In the print box, untick “Headers and
                footers”.
              </span>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => choose("docx")} className="gap-2.5">
            <FileType type="docx" size="xs" aria-hidden="true" />
            <div className="flex flex-col">
              <span>Word (.docx)</span>
              <span className="text-xs text-muted-foreground">
                To change the wording in Word
              </span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog
        open={asking !== null}
        onOpenChange={(open) => !open && setAsking(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {gaps === 1
                ? `The ${what} has 1 gap`
                : `The ${what} has ${gaps} gaps`}
            </DialogTitle>
            <DialogDescription>{gapsNote}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(null)}>
              Go back
            </Button>
            <Button onClick={() => asking && void run(asking)}>
              Download {asking ? formatName[asking] : ""} anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={failed} onOpenChange={setFailed}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>The Word file could not be made</DialogTitle>
            <DialogDescription>
              Try again. If it keeps failing, save the {what} and reload the
              page.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setFailed(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
