import { beforeEach, describe, expect, it, vi } from "vitest"

import { db, type OfficeProfile } from "@/lib/db"
import { plainText, type DocModel } from "@/lib/doc-blocks"
import { getDocumentKind } from "@/lib/documents/registry"
import { emptyRow, incrementSubject } from "@/lib/increment-order"
import { lastPreset, rememberPreset } from "@/lib/last-preset"
import { annualIncrement } from "@/lib/presets/annual-increment"
import {
  bodyLines,
  generalProceeding,
  generalProceedingType,
} from "@/lib/presets/general"
import { savedEntry } from "@/lib/saved-orders"

// The tests run without a browser: a localStorage that keeps to memory.
const stored = new Map<string, string>()
vi.stubGlobal("localStorage", {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => void stored.set(key, value),
})

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  stored.clear()
})

/** Each block as one line of text, in order: what the reader sees. */
function lines(model: DocModel) {
  return model.blocks.map((block) => {
    switch (block.type) {
      case "paragraph":
        return plainText(block.content)
      case "split-line":
        return `${plainText(block.left)} ${plainText(block.right)}`
      case "signature":
        return `signature: ${block.lines.map(plainText).join(" ")}`
      default:
        return block.type
    }
  })
}

const profile: OfficeProfile = {
  id: "default",
  offices: [
    {
      id: "office-1",
      name: { en: "Community Health Centre", ml: "സാമൂഹികാരോഗ്യ കേന്ദ്രം" },
      address: { en: "", ml: "" },
      place: { en: "Pallickal", ml: "പള്ളിക്കൽ" },
      fileNumberPattern: "CHCP/{no}/{year}-A",
    },
  ],
  defaultOfficeId: "office-1",
  officers: [
    {
      id: "officer-1",
      name: { en: "Dr. A. B. Kumar", ml: "ഡോ. എ. ബി. കുമാർ" },
      designation: { en: "Medical Officer", ml: "മെഡിക്കൽ ഓഫീസർ" },
    },
  ],
  defaultOfficerId: "officer-1",
  copyTo: [{ id: "c1", en: "Stock file", ml: "സ്റ്റോക്ക് ഫയൽ" }],
  updatedAt: 0,
}

function general(overrides = {}) {
  return {
    ...generalProceeding.newForm(profile, "en", "2026-12-19"),
    fileNo: "55",
    subject: "Duty arrangement – ordered",
    body: "Sri. X is posted to the OP.\n\n  He will report on 20.12.2026.  ",
    ...overrides,
  }
}

describe("the general preset", () => {
  it("starts with the profile's office, officer and Copy to, and no body", () => {
    const form = generalProceeding.newForm(profile, "en", "2026-12-19")
    expect(form.officeId).toBe("office-1")
    expect(form.copyTo).toEqual(["Stock file"])
    expect(form.subject).toBe("")
    expect(form.references).toEqual([])
    expect(form.body).toBe("")
  })

  it("prints each line of the body as a paragraph, between the date and the signature", () => {
    const text = lines(generalProceeding.toText(general()))
    expect(text[0]).toBe("PROCEEDINGS OF THE MEDICAL OFFICER,")
    const date = text.indexOf("No. CHCP/55/2026-A Date: 19.12.2026")
    expect(date).toBeGreaterThan(0)
    expect(text.slice(date + 1, date + 4)).toEqual([
      "Sri. X is posted to the OP.",
      "He will report on 20.12.2026.",
      "signature: Dr. A. B. Kumar Medical Officer",
    ])
  })

  it("leaves out blank lines and trims the others", () => {
    expect(bodyLines(" One. \n\n\t\nTwo.")).toEqual(["One.", "Two."])
  })

  it("shows a gap for an empty body and asks for it before saving", () => {
    const form = general({ body: " \n " })
    expect(lines(generalProceeding.toText(form))).toContain(
      "[body of the order]"
    )
    const errors = generalProceeding.validate(form)
    expect(errors.order.body).toBe("Type the body of the order.")
    expect(generalProceeding.countErrors(errors)).toBe(1)
  })

  it("saves, and is listed and named like any order", async () => {
    const result = await generalProceeding.save(general())
    if (!result.ok) throw new Error(JSON.stringify(result.errors))
    expect(result.notice).toBe("Order saved.")
    expect(result.document.type).toBe(generalProceedingType)
    expect(result.document.title).toBe("Proceedings CHCP/55/2026-A")

    const kind = getDocumentKind(generalProceedingType)
    expect(kind?.fileName(result.document, null)).toBe(
      "Proceedings CHCP-55-2026-A"
    )
    const entry = savedEntry(result.document, null)
    expect(entry.fileNumber).toBe("CHCP/55/2026-A")
    expect(entry.keywords).toContain("Duty arrangement – ordered")
  })

  it("reads an old save with no body back", () => {
    const form = generalProceeding.toForm({ language: "ml" })
    expect(form.body).toBe("")
    expect(form.language).toBe("ml")
  })
})

describe("moving to another preset", () => {
  it("loses nothing from a fresh order", () => {
    expect(
      generalProceeding.losesOnSwitch(generalProceeding.newForm(profile, "en"))
    ).toBe(false)
    expect(
      annualIncrement.losesOnSwitch(annualIncrement.newForm(profile, "en"))
    ).toBe(false)
  })

  it("loses the preset's own fields, a typed subject or Read list", () => {
    const fresh = generalProceeding.newForm(profile, "en")
    expect(generalProceeding.losesOnSwitch({ ...fresh, body: "Text" })).toBe(
      true
    )
    expect(generalProceeding.losesOnSwitch({ ...fresh, subject: "Sub" })).toBe(
      true
    )
    expect(
      generalProceeding.losesOnSwitch({ ...fresh, references: ["Letter"] })
    ).toBe(true)
    const increment = annualIncrement.newForm(profile, "en")
    expect(
      annualIncrement.losesOnSwitch({ ...increment, rows: [emptyRow()] })
    ).toBe(true)
    // Only the office or number changed: nothing is lost.
    expect(generalProceeding.losesOnSwitch({ ...fresh, fileNo: "12" })).toBe(
      false
    )
  })

  it("carries the office, officer, number, date and Copy to, not the subject or Read", () => {
    const from = general({
      language: "ml" as const,
      references: ["Letter"],
      copyTo: ["Own line"],
    })
    const carried = generalProceeding.carry(from, false)
    const next = annualIncrement.toForm(carried, profile)
    expect(next.language).toBe("ml")
    expect(next.officeId).toBe("office-1")
    expect(next.officer).toEqual(from.officer)
    expect(next.fileNo).toBe("55")
    expect(next.orderDate).toBe("2026-12-19")
    expect(next.copyTo).toEqual(["Own line"])
    expect(next.rows).toEqual([])
    // The increment's own subject, written with the carried office's code.
    expect(next.subject).toBe(incrementSubject(next))
    expect(next.subject).not.toBe(annualIncrement.newForm(null, "ml").subject)
    expect(next.references).toEqual(
      annualIncrement.newForm(null, "ml").references
    )
  })

  it("keeps a To the clerk changed, else takes the preset's", () => {
    const fresh = general()
    expect(generalProceeding.carry(fresh, false).to).toBeUndefined()
    const own = { ...fresh, to: ["The Director of Health Services"] }
    expect(generalProceeding.carry(own, false).to).toEqual(own.to)
  })

  it("from a saved order clears the number and dates the new one today", () => {
    const carried = generalProceeding.carry(
      general({ orderDate: "2025-01-05", fileYear: "2025" }),
      true
    )
    expect(carried.fileNo).toBe("")
    expect(carried.orderDate).not.toBe("2025-01-05")
    expect(carried.fileYear).toBe(carried.orderDate?.slice(0, 4))
  })
})

describe("the preset the builder opens on", () => {
  it("is General at first, then the one used last", () => {
    expect(lastPreset()).toBe(generalProceedingType)
    rememberPreset("annual-increment")
    expect(lastPreset()).toBe("annual-increment")
  })

  it("is General when the one remembered is not finished or not a preset", () => {
    rememberPreset("leave-sanction")
    expect(lastPreset()).toBe(generalProceedingType)
    rememberPreset("proceedings")
    expect(lastPreset()).toBe(generalProceedingType)
  })
})
