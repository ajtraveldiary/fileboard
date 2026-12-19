/**
 * What every kind of document tells the app about itself: how a saved one
 * is read back into its form, the text it prints with, the name of its PDF
 * and Word files, and what the Saved documents list shows of it.
 *
 * Each kind is one definition (every proceeding is a preset, see
 * `proceedings-preset.ts`), listed in
 * `registry.ts`. The pages that handle any saved document (Saved documents,
 * the sidebar search, Edit text) look the kind up there instead of naming
 * a document.
 */

import type { OfficeProfile, SavedDocument } from "@/lib/db"
import { countMissing, type DocModel } from "@/lib/doc-blocks"

/** What the Saved documents list and the sidebar search show of a document. */
export interface DocumentSummary {
  /** "A1-55/2026/DMO", or "" when it has no file number yet. */
  reference: string
  /** ISO date of the document, or "". */
  date: string
  /** Names of the people it is about, in the document's language. */
  people: string[]
  /** More words the search finds it by: PENs, names in the other language, the subject. */
  keywords: string[]
}

/** One kind of document, with its own form type. */
export interface DocumentDefinition<Form> {
  /** The id in the address, /documents/<typeId>, and in saved documents. */
  typeId: string
  /** Whether the Edit text page can change its printed text by hand. */
  canEditText: boolean
  /**
   * The form of a saved document (`data`), with anything missing filled
   * from the defaults. `profile` fills what older saves did not keep.
   */
  toForm: (data: unknown, profile: OfficeProfile | null) => Form
  /** The text as it prints, from the form. */
  toText: (form: Form) => DocModel
  /** The name of its PDF and Word files, without the extension. */
  fileName: (form: Form) => string
  summary: (form: Form) => DocumentSummary
}

/** A kind of document as the shared pages see it: by saved document. */
export interface DocumentKind {
  typeId: string
  canEditText: boolean
  /** The text made from the document's form, without hand edits. */
  formText: (document: SavedDocument, profile: OfficeProfile | null) => DocModel
  fileName: (document: SavedDocument, profile: OfficeProfile | null) => string
  /** The summary, and the gaps the document would print with. */
  summary: (
    document: SavedDocument,
    profile: OfficeProfile | null
  ) => DocumentSummary & { gaps: number }
}

/** A definition, wrapped so the shared pages need not know its form. */
export function defineDocument<Form>(
  definition: DocumentDefinition<Form>
): DocumentKind {
  const form = (document: SavedDocument, profile: OfficeProfile | null) =>
    definition.toForm(document.data, profile)
  return {
    typeId: definition.typeId,
    canEditText: definition.canEditText,
    formText: (document, profile) => definition.toText(form(document, profile)),
    fileName: (document, profile) =>
      definition.fileName(form(document, profile)),
    summary: (document, profile) => {
      const values = form(document, profile)
      return {
        ...definition.summary(values),
        gaps: countMissing(document.edited ?? definition.toText(values)),
      }
    },
  }
}
