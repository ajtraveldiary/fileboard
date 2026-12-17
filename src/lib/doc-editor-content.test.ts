import { getSchema } from "@tiptap/core"
import { Node } from "@tiptap/pm/model"
import { describe, expect, it } from "vitest"

import { docExtensions } from "@/components/text-editor/doc-extensions"
import type { OfficeProfile } from "@/lib/db"
import { countMissing, missing, type DocModel } from "@/lib/doc-blocks"
import { fromEditorContent, toEditorContent } from "@/lib/doc-editor-content"
import { emptyRow, newIncrementOrder } from "@/lib/increment-order"
import { incrementOrderDocument } from "@/lib/increment-order-document"

const schema = getSchema(docExtensions)

/** Content as the editor holds it: checked against the schema. */
function throughEditor(model: DocModel) {
  const node = Node.fromJSON(schema, toEditorContent(model))
  node.check()
  return fromEditorContent(node.toJSON(), model.language)
}

const profile: OfficeProfile = {
  id: "default",
  offices: [
    {
      id: "office-1",
      name: {
        en: "District Medical Office (Health)",
        ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസ്",
      },
      address: { en: "Civil Station\nPalakkad", ml: "സിവിൽ സ്റ്റേഷൻ" },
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
        en: "District Medical Officer",
        ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസർ",
      },
    },
  ],
  defaultOfficerId: "officer-1",
  copyTo: [
    { id: "c1", en: "The Sub Treasury Officer", ml: "സബ് ട്രഷറി ഓഫീസർ" },
    { id: "c2", en: "Stock file", ml: "സ്റ്റോക്ക് ഫയൽ" },
  ],
  updatedAt: 0,
}

describe("editor content", () => {
  it("keeps a hand-made document as it is", () => {
    const model: DocModel = {
      language: "ml",
      blocks: [
        {
          type: "paragraph",
          content: ["ഉത്തരവ്"],
          align: "center",
          spaceBefore: 1,
        },
        {
          type: "paragraph",
          content: [
            "Plain, ",
            { text: "bold", bold: true },
            { text: " italic", italic: true },
            { text: " under", underline: true },
            " ",
            missing("file number"),
          ],
          align: "justify",
          indentFirstLine: true,
        },
        { type: "labelled", label: "Sub:", items: [["One line"]] },
        {
          type: "labelled",
          label: "Read:",
          items: [["First"], ["Second ", missing("date")]],
          spaceBefore: 1,
        },
        {
          type: "split-line",
          left: ["No. 12"],
          right: ["Dated ", missing("date")],
        },
        {
          type: "table",
          columns: [
            { header: "Sl.", align: "center", width: 6 },
            { header: "Name", width: 30 },
            { header: "Pay", align: "right" },
          ],
          rows: [
            [[["1"]], [["Anitha"], ["Clerk"]], [["35600"]]],
            [[["2"]], [], [[""]]],
          ],
          spaceBefore: 1,
        },
        { type: "signature", lines: [["Dr. Kumar"], ["DMO"]], spaceBefore: 2 },
        {
          type: "list",
          title: "Copy to:",
          items: [["Treasury"], ["Stock file"]],
        },
      ],
    }

    const back = throughEditor(model)
    // An empty line in a cell is the same as no line.
    const table = model.blocks[5]
    if (table.type === "table") table.rows[1][2] = []
    expect(back).toEqual(model)
  })

  it.each(["en", "ml"] as const)(
    "keeps the text and gaps of a %s increment order",
    (language) => {
      const form = { ...newIncrementOrder(profile), language }
      form.rows = [{ ...emptyRow(), pen: "123456" }]
      const model = incrementOrderDocument(form)
      const back = throughEditor(model)

      expect(back.blocks.map((block) => block.type)).toEqual(
        model.blocks.map((block) => block.type)
      )
      expect(countMissing(back)).toBe(countMissing(model))
      expect(JSON.stringify(throughEditor(back))).toBe(JSON.stringify(back))
    }
  )

  it("drops the empty paragraph the editor keeps at the end", () => {
    const content = toEditorContent({
      language: "en",
      blocks: [{ type: "paragraph", content: ["Text"] }],
    })
    content.content?.push({ type: "paragraph" })
    expect(fromEditorContent(content, "en").blocks).toHaveLength(1)
  })
})
