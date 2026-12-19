import { describe, expect, it } from "vitest"

import { countMissing, plainText, type DocBlock } from "@/lib/doc-blocks"
import { newProceedings, type ProceedingsDefaults } from "@/lib/proceedings"
import {
  bodyParagraph,
  officeWithPlace,
  proceedingsEnd,
  proceedingsHead,
} from "@/lib/proceedings-text"

const defaults: ProceedingsDefaults = {
  subject: { en: "Establishment – Leave – Sanctioned", ml: "സ്ഥാപനം – അവധി" },
  references: { en: [], ml: [] },
  to: { en: [], ml: [] },
}

const text = (block: DocBlock) => {
  if (block.type === "paragraph") return plainText(block.content)
  if (block.type === "labelled") return block.label
  if (block.type === "split-line") {
    return `${plainText(block.left)} | ${plainText(block.right)}`
  }
  if (block.type === "list") return block.title
  return block.type
}

describe("the shared order parts", () => {
  it("print any proceeding's heading and end, with gaps for what is missing", () => {
    const form = newProceedings(null, defaults, "en", "2026-12-18")
    const head = proceedingsHead(form, [])
    expect(head.map(text)).toEqual([
      "PROCEEDINGS OF THE [officer's designation],",
      "[office name]",
      "(Present: [officer's name])",
      "Subject:",
      "No. [file number] | Date: 18.12.2026",
    ])
    // Designation, office, officer and file number.
    expect(countMissing({ language: "en", blocks: head })).toBe(4)
    // No To or Copy to lines: the signature alone.
    expect(proceedingsEnd(form).map((block) => block.type)).toEqual([
      "signature",
    ])
  })

  it("list the Read papers, To and Copy to lines when there are some", () => {
    const form = {
      ...newProceedings(null, defaults, "ml", "2026-12-18"),
      to: ["ബന്ധപ്പെട്ട ജീവനക്കാരി", ""],
      copyTo: ["ജീവനക്കാരൻ", "  "],
    }
    expect(proceedingsHead(form, ["സൂചന 1"]).map(text)).toContain("സൂചന:")
    const end = proceedingsEnd(form)
    expect(end.map(text)).toEqual(["signature", "സ്വീകർത്താവ്:", "പകർപ്പ്:"])
    expect(end[1].type === "list" && end[1].items).toEqual([
      ["ബന്ധപ്പെട്ട ജീവനക്കാരി"],
    ])
    expect(end[2].type === "list" && end[2].items).toEqual([["ജീവനക്കാരൻ"]])
  })

  it("head the order with the officer and the office, as issued", () => {
    const form = {
      ...newProceedings(null, defaults, "en", "2026-12-18"),
      office: {
        name: { en: "Community Health Centre", ml: "സാമൂഹികാരോഗ്യ കേന്ദ്രം" },
        place: { en: "Pallickal", ml: "പള്ളിക്കൽ" },
        address: { en: "", ml: "" },
        fileNumberPattern: "",
      },
      officer: {
        name: { en: "Dr. Bindu S.", ml: "ഡോ. ബിന്ദു എസ്." },
        designation: { en: "Medical Officer", ml: "മെഡിക്കൽ ഓഫീസർ" },
      },
    }
    expect(proceedingsHead(form, []).slice(0, 3).map(text)).toEqual([
      "PROCEEDINGS OF THE MEDICAL OFFICER,",
      "COMMUNITY HEALTH CENTRE, PALLICKAL",
      "(Present: Dr. Bindu S.)",
    ])
    const ml = { ...form, language: "ml" as const }
    expect(proceedingsHead(ml, []).slice(0, 2).map(text)).toEqual([
      "പള്ളിക്കൽ സാമൂഹികാരോഗ്യ കേന്ദ്രം",
      "മെഡിക്കൽ ഓഫീസറുടെ നടപടിക്രമം",
    ])
    // A name that has the place already is not given it twice.
    const named = {
      ...form,
      office: {
        ...form.office,
        name: { ...form.office.name, en: "CHC Pallickal" },
      },
    }
    expect(officeWithPlace(named)).toBe("CHC Pallickal")
  })

  it("align body text by language, indenting all but a closing line", () => {
    expect(bodyParagraph("en", ["Text."], 1)).toMatchObject({
      align: "justify",
      indentFirstLine: true,
    })
    expect(bodyParagraph("ml", ["Text."], 1)).toMatchObject({ align: "left" })
    expect(bodyParagraph("en", ["Text."], 1, false)).not.toHaveProperty(
      "indentFirstLine"
    )
  })
})
