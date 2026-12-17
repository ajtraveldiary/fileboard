/**
 * A saved document's text as edited by hand in the rich text editor. Once
 * edited, the preview, the PDF and the Word file use that text instead of
 * the text made from the form, until it is rebuilt from the form.
 */

import { db, type OfficeProfile, type SavedDocument } from "@/lib/db"
import type { DocModel } from "@/lib/doc-blocks"
import { exportFileName } from "@/lib/export-document"
import {
  incrementOrderType,
  orderFileNumber,
  toIncrementOrderForm,
} from "@/lib/increment-order"
import { incrementOrderDocument } from "@/lib/increment-order-document"

/** Document types whose text can be edited by hand. */
export function canEditText(type: string) {
  return type === incrementOrderType
}

/** The text made from the document's form, without hand edits. */
export function formText(
  document: SavedDocument,
  profile: OfficeProfile | null
): DocModel | undefined {
  if (document.type !== incrementOrderType) return undefined
  return incrementOrderDocument(toIncrementOrderForm(document.data, profile))
}

/** The text the document prints with: edited by hand, or from its form. */
export function documentText(
  document: SavedDocument,
  profile: OfficeProfile | null
) {
  return document.edited ?? formText(document, profile)
}

/** "Annual increment order A1-12-2026-DMO", the name of its PDF and Word files. */
export function documentFileName(
  document: SavedDocument,
  profile: OfficeProfile | null
) {
  if (document.type !== incrementOrderType)
    return exportFileName(document.title)
  const form = toIncrementOrderForm(document.data, profile)
  const number = form.fileNo.trim() ? orderFileNumber(form) : ""
  return exportFileName("Annual increment order", number)
}

export async function saveEditedText(id: string, text: DocModel) {
  await db.documents.update(id, { edited: text, updatedAt: Date.now() })
}

/** Drops the hand edits: the document prints from its form again. */
export async function clearEditedText(id: string) {
  await db.documents.update(id, { edited: undefined, updatedAt: Date.now() })
}
