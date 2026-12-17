/**
 * Getting a document out of the app: a PDF through the browser's print
 * dialog ("Save as PDF"), which shapes Malayalam correctly, and a Word file.
 */

import type { DocModel } from "@/lib/doc-blocks"

/**
 * A file name from `parts`, without characters Windows does not allow
 * ("A1-12/2026/DMO" becomes "A1-12-2026-DMO").
 */
export function exportFileName(...parts: string[]) {
  return parts
    .map((part) =>
      part
        .replace(/[\\/:*?"<>|]+/g, "-")
        .replace(/\s+/g, " ")
        .replace(/^[\s.-]+|[\s.-]+$/g, "")
    )
    .filter(Boolean)
    .join(" ")
}

/** Saves `blob` to the computer as `fileName`. */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // Some browsers start the download only after this turn of the event loop.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Opens the print dialog. While it is open the page title is `fileName`,
 * which browsers offer as the name of the saved PDF.
 */
export function printDocument(fileName: string) {
  const title = document.title
  document.title = fileName
  const restore = () => {
    document.title = title
    window.removeEventListener("afterprint", restore)
  }
  window.addEventListener("afterprint", restore)
  window.print()
}

/** Builds the Word file and saves it. The Word library loads only now. */
export async function downloadDocx(model: DocModel, fileName: string) {
  const { docxBlob } = await import("@/lib/doc-to-docx")
  const blob = await docxBlob(model, fileName)
  downloadBlob(blob, `${fileName}.docx`)
}
