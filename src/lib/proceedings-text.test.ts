import { describe, expect, it } from "vitest"

import { countMissing, plainText, type DocBlock } from "@/lib/doc-blocks"
import { newProceedings, type ProceedingsDefaults } from "@/lib/proceedings"
import {
  bodyParagraph,
  orderHeading,
  proceedingsEnd,
  proceedingsHead,
} from "@/lib/proceedings-text"

const defaults: ProceedingsDefaults = {
  subject: { en: "Establishment – Leave – Sanctioned", ml: "സ്ഥാപനം – അവധി" },
  references: { en: [], ml: [] },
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
      "[office name]",
      "PROCEEDINGS OF THE [officer's designation], [place]",
      "(Present: [officer's name])",
      "Sub:",
      "No. [file number] | Dated: 18.12.2026",
    ])
    // Office, designation, place, officer and file number.
    expect(countMissing({ language: "en", blocks: head })).toBe(5)
    // No Copy to lines: the signature alone.
    expect(proceedingsEnd(form).map((block) => block.type)).toEqual([
      "signature",
    ])
  })

  it("list the Read papers and Copy to lines when there are some", () => {
    const form = {
      ...newProceedings(null, defaults, "ml", "2026-12-18"),
      copyTo: ["ജീവനക്കാരൻ", "  "],
    }
    expect(proceedingsHead(form, ["സൂചന 1"]).map(text)).toContain("സൂചന:")
    const end = proceedingsEnd(form)
    expect(end.map(text)).toEqual(["signature", "പകർപ്പ്:"])
    expect(end[1].type === "list" && end[1].items).toEqual([["ജീവനക്കാരൻ"]])
  })

  it("align body text by language, with ORDER as its heading", () => {
    expect(bodyParagraph("en", "Text.", 1)).toMatchObject({ align: "justify" })
    expect(bodyParagraph("ml", "Text.", 1)).toMatchObject({ align: "left" })
    expect(text(orderHeading("ml"))).toBe("ഉത്തരവ്")
  })
})
