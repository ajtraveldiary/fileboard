/**
 * What the Saved documents list shows of each saved document: its file
 * number, date, employees and any gaps left in it.
 */

import type { OfficeProfile, SavedDocument } from "@/lib/db"
import { countMissing } from "@/lib/doc-blocks"
import {
  incrementOrderType,
  orderFileNumber,
  toIncrementOrderForm,
} from "@/lib/increment-order"
import { incrementOrderDocument } from "@/lib/increment-order-document"

export interface SavedEntry {
  id: string
  document: SavedDocument
  /** "A1-55/2026/DMO", or the title for a document with no file number. */
  fileNumber: string
  /** ISO date of the order, or "". */
  orderDate: string
  /** Names of the employees, in the document's language. */
  employees: string[]
  /** PENs, for the search. */
  pens: string[]
  /** Gaps the document would print with, after office profile changes. */
  gaps: number
}

export function savedEntry(
  document: SavedDocument,
  profile: OfficeProfile | null
): SavedEntry {
  if (document.type !== incrementOrderType) {
    return {
      id: document.id,
      document,
      fileNumber: document.title,
      orderDate: "",
      employees: [],
      pens: [],
      gaps: 0,
    }
  }
  const form = toIncrementOrderForm(document.data)
  const language = form.language
  return {
    id: document.id,
    document,
    fileNumber: orderFileNumber(form, profile) || form.fileNo || document.title,
    orderDate: form.orderDate,
    employees: form.rows.map(
      (row) => row.name[language] || row.name.en || row.name.ml || row.pen
    ),
    pens: form.rows.map((row) => row.pen),
    gaps: countMissing(incrementOrderDocument(form, profile)),
  }
}

/** The text the list's search looks in. */
export function savedEntryText(entry: SavedEntry) {
  const form =
    entry.document.type === incrementOrderType
      ? toIncrementOrderForm(entry.document.data)
      : undefined
  return [
    entry.fileNumber,
    entry.document.title,
    ...entry.pens,
    ...(form?.rows.flatMap((row) => [row.name.en, row.name.ml]) ?? []),
    form?.subject ?? "",
  ].join(" ")
}
