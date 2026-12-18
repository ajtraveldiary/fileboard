/**
 * What the Saved documents list shows of each saved document: its file
 * number, date, the people it is about and any gaps left in it. Each kind
 * of document says what that is (see `documents/definition.ts`).
 */

import type { OfficeProfile, SavedDocument } from "@/lib/db"
import { getDocumentKind } from "@/lib/documents/registry"

export interface SavedEntry {
  id: string
  document: SavedDocument
  /** "A1-55/2026/DMO", or the title for a document with no file number. */
  fileNumber: string
  /** ISO date of the order, or "". */
  orderDate: string
  /** Names of the employees, in the document's language. */
  employees: string[]
  /** More words the search finds it by (PENs, other names, subject). */
  keywords: string[]
  /** Gaps the document would print with. */
  gaps: number
}

export function savedEntry(
  document: SavedDocument,
  profile: OfficeProfile | null
): SavedEntry {
  const kind = getDocumentKind(document.type)
  if (!kind) {
    return {
      id: document.id,
      document,
      fileNumber: document.title,
      orderDate: "",
      employees: [],
      keywords: [],
      gaps: 0,
    }
  }
  const summary = kind.summary(document, profile)
  return {
    id: document.id,
    document,
    fileNumber: summary.reference || document.title,
    orderDate: summary.date,
    employees: summary.people,
    keywords: summary.keywords,
    gaps: summary.gaps,
  }
}

/** The text the list's search looks in. */
export function savedEntryText(entry: SavedEntry) {
  return [
    entry.fileNumber,
    entry.document.title,
    ...entry.employees,
    ...entry.keywords,
  ].join(" ")
}
