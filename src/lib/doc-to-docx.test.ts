import { Packer } from "docx"
import { strFromU8, unzipSync } from "fflate"
import { describe, expect, it } from "vitest"

import { missing, type DocModel } from "@/lib/doc-blocks"
import { docToDocx, mm } from "@/lib/doc-to-docx"
import { exportFileName } from "@/lib/export-document"

const model: DocModel = {
  language: "ml",
  blocks: [
    {
      type: "paragraph",
      content: ["ജില്ലാ മെഡിക്കൽ ഓഫീസ്"],
      align: "center",
      bold: true,
    },
    { type: "labelled", label: "വിഷയം:", items: [["വാർഷിക ഇൻക്രിമെന്റ്"]] },
    {
      type: "labelled",
      label: "സൂചന:",
      items: [["G.O. (P) No. 27/2021/Fin"], ["Circular No. 5/2022"]],
    },
    {
      type: "split-line",
      left: ["നം. ", missing("ഫയൽ നമ്പർ")],
      right: ["തീയതി: 10.06.2026"],
      spaceBefore: 1,
    },
    {
      type: "paragraph",
      content: ["ഉത്തരവ്"],
      align: "center",
      bold: true,
      underline: true,
    },
    {
      type: "table",
      columns: [
        { header: "ക്രമ നം.", align: "center", width: 10 },
        { header: "പേര്", width: 60 },
        { header: "ശമ്പളം (₹)", align: "right", width: 30 },
      ],
      rows: [
        [[["1"]], [["ശ്രീമതി. അനിത കെ. ആർ."], ["PEN: 123456"]], [["31,100"]]],
      ],
      spaceBefore: 1,
    },
    {
      type: "signature",
      lines: [["ഡോ. എ. ബി. കുമാർ"], ["ജില്ലാ മെഡിക്കൽ ഓഫീസർ"]],
    },
    { type: "list", title: "പകർപ്പ്:", items: [["സ്റ്റോക്ക് ഫയൽ"], ["ഓഫീസ് കോപ്പി"]] },
  ],
}

async function documentXml(doc: DocModel) {
  const buffer = await Packer.toBuffer(docToDocx(doc, "Test"))
  return strFromU8(unzipSync(new Uint8Array(buffer))["word/document.xml"])
}

describe("the Word file", () => {
  it("keeps every line of the document, Malayalam included", async () => {
    const xml = await documentXml(model)
    for (const text of [
      "ജില്ലാ മെഡിക്കൽ ഓഫീസ്",
      "വാർഷിക ഇൻക്രിമെന്റ്",
      "G.O. (P) No. 27/2021/Fin",
      "Circular No. 5/2022",
      "[ഫയൽ നമ്പർ]",
      "ശ്രീമതി. അനിത കെ. ആർ.",
      "PEN: 123456",
      "31,100",
      "ഡോ. എ. ബി. കുമാർ",
      "സ്റ്റോക്ക് ഫയൽ",
    ]) {
      expect(xml).toContain(text)
    }
  })

  it("uses A4 with the office margins", async () => {
    const xml = await documentXml(model)
    expect(xml).toContain(`w:w="${mm(210)}"`)
    expect(xml).toContain(`w:h="${mm(297)}"`)
    expect(xml).toContain(`w:left="${mm(30)}"`)
    expect(xml).toContain(`w:right="${mm(20)}"`)
  })

  it("marks gaps so they can be found in Word", async () => {
    const xml = await documentXml(model)
    expect(xml).toMatch(/<w:highlight w:val="yellow"\/>/)
  })

  it("repeats the table header on each page and keeps rows whole", async () => {
    const xml = await documentXml(model)
    expect(xml).toContain("<w:tblHeader/>")
    expect(xml).toContain("<w:cantSplit/>")
    expect(xml.match(/<w:gridCol /g)).toHaveLength(3)
  })

  it("names a Malayalam font for Malayalam text", async () => {
    const buffer = await Packer.toBuffer(docToDocx(model))
    const styles = strFromU8(
      unzipSync(new Uint8Array(buffer))["word/styles.xml"]
    )
    expect(styles).toContain('w:cs="Nirmala UI"')
    expect(styles).toContain('w:bidi="ml-IN"')
  })

  it("prints an untitled list as numbered, justified statements", async () => {
    const xml = await documentXml({
      language: "en",
      blocks: [
        {
          type: "list",
          title: "",
          items: [["Certified that A."], ["Certified that B."]],
        },
      ],
    })
    expect(xml).toContain("1.")
    expect(xml).toContain("Certified that B.")
    expect(xml).toContain('w:jc w:val="both"')
  })
})

describe("page numbers in the Word file", () => {
  it("numbers every page but the first, as 2 / 3", async () => {
    const buffer = await Packer.toBuffer(docToDocx(model))
    const files = unzipSync(new Uint8Array(buffer))
    const xml = strFromU8(files["word/document.xml"])
    expect(xml).toContain("<w:titlePg/>")
    expect(xml).toMatch(/<w:footerReference w:type="first"/)
    expect(xml).toMatch(/<w:footerReference w:type="default"/)
    const footers = Object.keys(files)
      .filter((name) => /^word\/footer\d+\.xml$/.test(name))
      .map((name) => strFromU8(files[name]))
    const numbered = footers.find((footer) => footer.includes("PAGE"))
    expect(numbered).toContain("NUMPAGES")
    expect(numbered).toContain(" / ")
  })
})

describe("export file names", () => {
  it("drops characters Windows does not allow", () => {
    expect(exportFileName("Annual increment order", "A1-1234/2026/DMO")).toBe(
      "Annual increment order A1-1234-2026-DMO"
    )
  })

  it("leaves out empty parts", () => {
    expect(exportFileName("Annual increment order", "")).toBe(
      "Annual increment order"
    )
  })
})
