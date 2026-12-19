import { describe, expect, it } from "vitest"

import type { OfficeProfile } from "@/lib/db"
import {
  countMissing,
  plainText,
  type DocBlock,
  type DocModel,
  type TableBlock,
} from "@/lib/doc-blocks"
import {
  emptyRow,
  newIncrementOrder,
  type IncrementOrderForm,
  type IncrementRowForm,
} from "@/lib/increment-order"
import { incrementOrderDocument } from "@/lib/increment-order-document"
import { emptyOfficeForm, emptyOfficerForm } from "@/lib/office-profile"

const profile: OfficeProfile = {
  id: "default",
  offices: [
    {
      id: "office-1",
      name: {
        en: "District Medical Office (Health)",
        ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസ് (ആരോഗ്യം)",
      },
      address: { en: "Civil Station\nPalakkad", ml: "" },
      place: { en: "Palakkad", ml: "പാലക്കാട്" },
      fileNumberPattern: "A1-{no}/{year}/DMO",
    },
  ],
  defaultOfficeId: "office-1",
  officers: [
    {
      id: "officer-1",
      name: { en: "Dr. A. B. Kumar", ml: "ഡോ. എ. ബി. കുമാർ" },
      designation: {
        en: "District Medical Officer (Health)",
        ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസർ (ആരോഗ്യം)",
      },
    },
  ],
  defaultOfficerId: "officer-1",
  copyTo: [
    {
      id: "c1",
      en: "The Sub Treasury Officer concerned",
      ml: "ബന്ധപ്പെട്ട സബ് ട്രഷറി ഓഫീസർ",
    },
    { id: "c2", en: "Stock file", ml: "സ്റ്റോക്ക് ഫയൽ" },
  ],
  updatedAt: 0,
}

function row(overrides: Partial<IncrementRowForm> = {}): IncrementRowForm {
  return {
    ...emptyRow(),
    pen: "123456",
    name: { en: "Anitha K. R.", ml: "അനിത കെ. ആർ." },
    designation: {
      en: "Junior Health Inspector Gr. I",
      ml: "ജൂനിയർ ഹെൽത്ത് ഇൻസ്പെക്ടർ ഗ്രേഡ് I",
    },
    gender: "female",
    scaleCode: "S7",
    presentPay: "31100",
    lastIncrementDate: "2025-06-01",
    ...overrides,
  }
}

function order(
  overrides: Partial<IncrementOrderForm> = {},
  language: "en" | "ml" = "en"
): IncrementOrderForm {
  return {
    ...newIncrementOrder(profile, language, "2026-06-10"),
    fileNo: "1234",
    rows: [row()],
    ...overrides,
  }
}

const texts = (model: DocModel) =>
  model.blocks.flatMap((block) =>
    block.type === "paragraph" ? [plainText(block.content)] : []
  )

const find = <T extends DocBlock["type"]>(model: DocModel, type: T) =>
  model.blocks.find((block) => block.type === type) as Extract<
    DocBlock,
    { type: T }
  >

const cellText = (table: TableBlock, row: number, column: number) =>
  table.rows[row][column].map(plainText).join(" / ")

describe("the increment order document", () => {
  it("follows the office's own layout from heading to copy to", () => {
    const model = incrementOrderDocument(order())
    expect(model.blocks.map((block) => block.type)).toEqual([
      "paragraph", // proceedings of
      "paragraph", // office
      "paragraph", // present
      "labelled", // subject
      "labelled", // read
      "split-line", // no. / date
      "paragraph", // sanction
      "table",
      "paragraph", // service book and SPARK
      "signature",
      "list", // to
      "list", // copy to
    ])
    expect(texts(model).slice(0, 3)).toEqual([
      "PROCEEDINGS OF THE DISTRICT MEDICAL OFFICER (HEALTH),",
      "DISTRICT MEDICAL OFFICE (HEALTH), PALAKKAD",
      "(Present: Dr. A. B. Kumar)",
    ])
    const fileLine = find(model, "split-line")
    expect(plainText(fileLine.left)).toBe("No. A1-1234/2026/DMO")
    expect(plainText(fileLine.right)).toBe("Date: 10.06.2026")
    const read = model.blocks.filter((block) => block.type === "labelled")[1]
    expect(read.type === "labelled" && read.items.map(plainText)).toEqual([
      "Service Book of the incumbent and SPARK records.",
    ])
    expect(texts(model).slice(3)).toEqual([
      "The undermentioned employee working at District Medical Office (Health), Palakkad has completed the requisite qualifying service for drawing the annual increment. In the circumstances, sanction is hereby accorded for the release of annual increment to the incumbent as detailed below:",
      "Necessary entries in this regard shall be recorded in the Service Book of the incumbent and updated in SPARK forthwith.",
    ])
    expect(countMissing(model)).toBe(0)
  })

  it("marks an employee's missing designation as the employee's", () => {
    const blank = { en: "", ml: "" }
    const en = find(
      incrementOrderDocument(order({ rows: [row({ designation: blank })] })),
      "table"
    )
    expect(cellText(en, 0, 1)).toContain("[designation]")
    const ml = find(
      incrementOrderDocument(
        order({ rows: [row({ designation: blank })] }, "ml")
      ),
      "table"
    )
    expect(cellText(ml, 0, 1)).toContain("[തസ്തിക]")
  })

  it("fills the employee table with the worked-out figures", () => {
    const table = find(incrementOrderDocument(order()), "table")
    expect(table.columns).toHaveLength(7)
    expect(cellText(table, 0, 0)).toBe("1")
    expect(cellText(table, 0, 1)).toBe(
      "Anitha K. R., Junior Health Inspector Gr. I (PEN: 123456)"
    )
    expect(cellText(table, 0, 2)).toBe("₹31,100 - 66,800")
    expect(cellText(table, 0, 3)).toBe("₹31,100/-")
    expect(cellText(table, 0, 4)).toBe("01.06.2026")
    expect(cellText(table, 0, 5)).toBe("₹32,000/-")
    expect(cellText(table, 0, 6)).toBe("01.06.2027")
    const widths = table.columns.reduce((sum, c) => sum + (c.width ?? 0), 0)
    expect(widths).toBeCloseTo(100, 0)
  })

  it("notes postponed and stagnation increments under the name", () => {
    const model = incrementOrderDocument(
      order({
        rows: [
          row({ nonQualifyingDays: "40" }),
          row({ pen: "654321", presentPay: "66800", gender: "male" }),
        ],
      })
    )
    const table = find(model, "table")
    expect(cellText(table, 0, 1)).toMatch(
      / \/ \(Postponed by 40 non-qualifying days\)$/
    )
    expect(cellText(table, 1, 1)).toMatch(
      / \/ \(Stagnation increment No\. 1\)$/
    )
    const body = texts(model).join(" ")
    expect(body).toContain("The undermentioned employees working at")
    expect(body).toContain("in the Service Books of the incumbents")
  })

  it("uses the clerk's own figures without remarks", () => {
    const table = find(
      incrementOrderDocument(
        order({
          rows: [row({ nonQualifyingDays: "40", newPayOverride: "32700" })],
        })
      ),
      "table"
    )
    expect(cellText(table, 0, 5)).toBe("₹32,700/-")
    expect(cellText(table, 0, 1)).not.toMatch(/Postponed/)
  })

  it("marks what is still missing", () => {
    const model = incrementOrderDocument(
      order({
        office: emptyOfficeForm(),
        officer: emptyOfficerForm(),
        fileNo: "",
        subject: "",
        rows: [emptyRow()],
      })
    )
    const fileLine = find(model, "split-line")
    expect(plainText(fileLine.left)).toBe("No. [file number]")
    expect(plainText(find(model, "labelled").items[0])).toBe("[subject]")
    expect(texts(model)[1]).toBe("[office name]")
    expect(countMissing(model)).toBeGreaterThan(5)
  })

  it("writes the order in Malayalam", () => {
    const model = incrementOrderDocument(order({}, "ml"))
    expect(model.language).toBe("ml")
    expect(texts(model).slice(0, 2)).toEqual([
      "പാലക്കാട് ജില്ലാ മെഡിക്കൽ ഓഫീസ് (ആരോഗ്യം)",
      "ജില്ലാ മെഡിക്കൽ ഓഫീസറുടെ (ആരോഗ്യം) നടപടിക്രമം",
    ])
    expect(find(model, "labelled").label).toBe("വിഷയം:")
    expect(plainText(find(model, "split-line").right)).toBe("തീയതി: 10.06.2026")
    // One woman: the sentences name her as ജീവനക്കാരി.
    const body = texts(model).join(" ")
    expect(body).toContain(
      "പാലക്കാട് ജില്ലാ മെഡിക്കൽ ഓഫീസിലെ (ആരോഗ്യം) താഴെ പേര് പറയുന്ന ജീവനക്കാരി വാർഷിക ഇൻക്രിമെന്റിനുള്ള യോഗ്യതാ സേവനം പൂർത്തിയാക്കിയിരിക്കുന്നു. ആയതിനാൽ ടി ജീവനക്കാരിക്ക് താഴെ പറയുന്ന പ്രകാരം വാർഷിക ഇൻക്രിമെന്റ് അനുവദിച്ച് ഇതിനാൽ ഉത്തരവാകുന്നു."
    )
    expect(body).toContain("ബന്ധപ്പെട്ട ജീവനക്കാരിയുടെ സർവ്വീസ് ബുക്കിൽ")
    const table = find(model, "table")
    expect(cellText(table, 0, 1)).toBe(
      "അനിത കെ. ആർ., ജൂനിയർ ഹെൽത്ത് ഇൻസ്പെക്ടർ ഗ്രേഡ് I (PEN: 123456)"
    )
    const lists = model.blocks.filter((block) => block.type === "list")
    expect(lists.map((list) => [list.title, list.items])).toEqual([
      ["സ്വീകർത്താവ്:", [["ബന്ധപ്പെട്ട ജീവനക്കാരൻ / ജീവനക്കാരി."]]],
      ["പകർപ്പ്:", [["ബന്ധപ്പെട്ട സബ് ട്രഷറി ഓഫീസർ"], ["സ്റ്റോക്ക് ഫയൽ"]]],
    ])
    expect(countMissing(model)).toBe(0)
  })

  it("leaves Malayalam text unjustified and writes ordinals in words", () => {
    const model = incrementOrderDocument(
      order({ rows: [row({ presentPay: "66800" })] }, "ml")
    )
    const body = model.blocks.filter(
      (block) => block.type === "paragraph" && block.align === "left"
    )
    // The sanction and the line on the Service Book.
    expect(body).toHaveLength(2)
    expect(cellText(find(model, "table"), 0, 1)).toMatch(
      /\(ഒന്നാം സ്റ്റാഗ്നേഷൻ ഇൻക്രിമെന്റ്\)$/
    )
  })
})

describe("special cases in the order", () => {
  it("notes promotion and cites the order that fixed the pay", () => {
    const basis = "Proceedings No. A1-50/2025 dated 10.05.2025"
    const model = incrementOrderDocument(
      order({
        references: ["G.O. one"],
        rows: [
          row({
            countedFrom: "promotion",
            lastIncrementDate: "2025-05-01",
            basisOrder: ` ${basis} `,
          }),
          row({ pen: "654321", countedFrom: "refixation", basisOrder: basis }),
        ],
      })
    )
    const table = find(model, "table")
    expect(cellText(table, 0, 1)).toMatch(
      /\(First increment after promotion on 01\.05\.2025, vide paper 2 read above\)$/
    )
    expect(cellText(table, 1, 1)).toMatch(
      /re-fixation of pay .* Rule 28A, Part I KSR, vide paper 2 read above\)$/
    )
    // Each order once, after the order's own references.
    expect(find(model, "labelled").type).toBe("labelled")
    const read = model.blocks.filter((block) => block.type === "labelled")[1]
    expect(read.type === "labelled" && read.items.map(plainText)).toEqual([
      "G.O. one",
      basis,
    ])
  })

  it("cites the order that fixed the pay in Malayalam, and alone", () => {
    const promoted = row({
      countedFrom: "promotion",
      lastIncrementDate: "2025-05-01",
      basisOrder: "ഉത്തരവ് നം. 50",
    })
    const ml = incrementOrderDocument(order({ rows: [promoted] }, "ml"))
    expect(cellText(find(ml, "table"), 0, 1)).toMatch(
      /\(സൂചന \(2\) പ്രകാരം 01\.05\.2025-ലെ സ്ഥാനക്കയറ്റത്തിന്/
    )
    const alone = incrementOrderDocument(
      order({ references: [], rows: [{ ...promoted, basisOrder: "Order 50" }] })
    )
    expect(cellText(find(alone, "table"), 0, 1)).toMatch(
      /, vide the order read above\)$/
    )
    // No order given: nothing to cite.
    const none = incrementOrderDocument(
      order({ rows: [{ ...promoted, basisOrder: "" }] })
    )
    expect(cellText(find(none, "table"), 0, 1)).toMatch(/on 01\.05\.2025\)$/)
  })

  it("notes a Time Bound Higher Grade and cites the order granting it", () => {
    const basis = "Proceedings No. A1-70/2025 dated 20.10.2025"
    const graded = row({
      countedFrom: "higherGrade",
      lastIncrementDate: "2025-06-01",
      higherGradeDate: "2025-10-15",
      basisOrder: basis,
    })
    const en = incrementOrderDocument(order({ rows: [graded] }))
    expect(cellText(find(en, "table"), 0, 1)).toMatch(
      /\(Time Bound Higher Grade from 15\.10\.2025, vide paper 2 read above; increment date unchanged\)$/
    )
    const read = en.blocks.filter((block) => block.type === "labelled")[1]
    expect(read.type === "labelled" && read.items.map(plainText)).toContain(
      basis
    )

    const ml = incrementOrderDocument(
      order({ rows: [{ ...graded, higherGradeOneYear: true }] }, "ml")
    )
    expect(cellText(find(ml, "table"), 0, 1)).toMatch(
      /\(സൂചന \(2\) പ്രകാരം 15\.10\.2025 മുതൽ സമയബന്ധിത ഹയർ ഗ്രേഡ്; ഗ്രേഡിൽ ഒരു വർഷത്തിനു ശേഷം/
    )
  })

  it("notes leave on the date of increment, even with own figures", () => {
    const table = find(
      incrementOrderDocument(
        order({
          rows: [
            row({ leave: "leave" }),
            row({ pen: "654321", leave: "lwa", newPayOverride: "32700" }),
          ],
        })
      ),
      "table"
    )
    expect(cellText(table, 0, 1)).toMatch(/drawn in the leave salary\)$/)
    expect(cellText(table, 1, 1)).toMatch(/date of rejoining duty\)$/)
  })

  it("names the part-time category under the scale", () => {
    const model = incrementOrderDocument(
      order({ rows: [row({ scaleCode: "PT3", presentPay: "14500" })] }, "ml")
    )
    const table = find(model, "table")
    expect(cellText(table, 0, 2)).toBe(
      "₹11,500 - 18,940 / (പാർട്ട് ടൈം കാറ്റഗറി III)"
    )
    expect(cellText(table, 0, 5)).toBe("₹14,830/-")
  })

  it("prints a part-time additional increment", () => {
    const additional = row({
      scaleCode: "PT3",
      presentPay: "14500",
      kind: "additional",
      serviceFrom: "2018-03-15",
      serviceYears: "8",
    })
    const model = incrementOrderDocument(order({ rows: [additional] }))
    const table = find(model, "table")
    expect(cellText(table, 0, 1)).toMatch(
      /\(Additional increment on completing 8 years of qualifying service; the date of annual increment is unchanged\)$/
    )
    expect(cellText(table, 0, 4)).toBe("15.03.2026")
    expect(cellText(table, 0, 6)).toBe("01.06.2026")
    expect(texts(model).join(" ")).toContain(
      "qualifying service for drawing the additional increment for years of service"
    )

    const both = incrementOrderDocument(
      order({ rows: [row(), { ...additional, pen: "654321" }] })
    )
    expect(texts(both).join(" ")).toContain(
      "for the release of annual or additional increment to the incumbents"
    )

    const ml = texts(
      incrementOrderDocument(order({ rows: [additional] }, "ml"))
    )
    expect(ml.join(" ")).toContain("അധിക ഇൻക്രിമെന്റിനുള്ള യോഗ്യതാ സേവനം")
    expect(ml.join(" ")).toContain("പ്രകാരം അധിക ഇൻക്രിമെന്റ് അനുവദിച്ച്")
  })
})
