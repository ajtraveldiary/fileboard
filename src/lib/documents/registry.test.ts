import { describe, expect, it } from "vitest"

import type { SavedDocument } from "@/lib/db"
import { countMissing } from "@/lib/doc-blocks"
import { documentTypes, proceedingsBuilderId } from "@/lib/document-types"
import { documentKinds, getDocumentKind } from "@/lib/documents/registry"
import { documentFileName, formText } from "@/lib/edited-text"
import {
  emptyRow,
  incrementOrderType,
  type IncrementOrderForm,
} from "@/lib/increment-order"
import { annualIncrement } from "@/lib/presets/annual-increment"
import { savedEntry, savedEntryText } from "@/lib/saved-orders"

function savedDocument(
  data: unknown,
  overrides: Partial<SavedDocument> = {}
): SavedDocument {
  return {
    id: "doc-1",
    type: incrementOrderType,
    title: "Annual increment",
    language: "en",
    data,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  }
}

function incrementOrder(): IncrementOrderForm {
  const form = annualIncrement.newForm(null, "en", "2026-06-10")
  return {
    ...form,
    fileNo: "A1-55/2026/DMO",
    subject: "Annual increment – sanctioned",
    rows: [
      {
        ...emptyRow(),
        pen: "123456",
        name: { en: "Anitha K. R.", ml: "അനിത കെ. ആർ." },
      },
      { ...emptyRow(), pen: "654321", name: { en: "", ml: "" } },
    ],
  }
}

describe("document registry", () => {
  it("has a definition for every finished document and none for the rest", () => {
    const available = documentTypes
      .filter((type) => type.available && type.id !== proceedingsBuilderId)
      .map((type) => type.id)
      .sort()
    expect(documentKinds.map((kind) => kind.typeId).sort()).toEqual(available)
  })

  it("gives each type id once", () => {
    const ids = documentKinds.map((kind) => kind.typeId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("finds nothing for a type it does not know", () => {
    expect(getDocumentKind("no-such-document")).toBeUndefined()
    expect(getDocumentKind(undefined)).toBeUndefined()
  })
})

describe("annual increment definition", () => {
  const form = incrementOrder()
  const document = savedDocument(form)

  it("prints the text made from the form", () => {
    expect(formText(document, null)).toEqual(annualIncrement.toText(form))
  })

  it("names the files after the file number", () => {
    expect(documentFileName(document, null)).toBe(
      "Annual increment order A1-55-2026-DMO"
    )
    expect(documentFileName(savedDocument({ ...form, fileNo: "" }), null)).toBe(
      "Annual increment order"
    )
  })

  it("lists the file number, date, employees and gaps", () => {
    const entry = savedEntry(document, null)
    expect(entry.fileNumber).toBe("A1-55/2026/DMO")
    expect(entry.orderDate).toBe("2026-06-10")
    expect(entry.employees).toEqual(["Anitha K. R.", "654321"])
    expect(entry.gaps).toBe(countMissing(annualIncrement.toText(form)))
  })

  it("counts the gaps of hand-edited text instead of the form's", () => {
    const entry = savedEntry(
      savedDocument(form, { edited: { language: "en", blocks: [] } }),
      null
    )
    expect(entry.gaps).toBe(0)
  })

  it("is found by PEN, Malayalam name and subject", () => {
    const text = savedEntryText(savedEntry(document, null))
    expect(text).toContain("654321")
    expect(text).toContain("അനിത കെ. ആർ.")
    expect(text).toContain("Annual increment – sanctioned")
  })
})

describe("a saved document of an unknown type", () => {
  const document = savedDocument({}, { type: "old-type", title: "Old order" })

  it("is listed by its title, with no text of its own", () => {
    const entry = savedEntry(document, null)
    expect(entry.fileNumber).toBe("Old order")
    expect(entry.employees).toEqual([])
    expect(entry.gaps).toBe(0)
    expect(formText(document, null)).toBeUndefined()
    expect(documentFileName(document, null)).toBe("Old order")
  })
})
