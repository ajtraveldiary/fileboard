/**
 * Draws a document's blocks as a Word file (.docx), laid out like the A4
 * preview: the same margins, font sizes, line spacing and table.
 *
 * Word shapes Malayalam itself, so the Malayalam text is set in a Unicode
 * Malayalam font: Nirmala UI, which every Windows computer since Windows 8
 * has. Elsewhere Word or LibreOffice falls back to a Malayalam font it has.
 */

import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HighlightColor,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopType,
  TextRun,
  VerticalAlignTable,
  WidthType,
  type IParagraphOptions,
  type ParagraphChild,
} from "docx"

import type { Align, DocBlock, DocModel, InlineText } from "@/lib/doc-blocks"

/** Twips (1/1440 inch) in `mm` millimetres. */
export function mm(value: number) {
  return Math.round((value * 1440) / 25.4)
}

/** Fonts: Latin letters and figures, and Malayalam (a "complex script"). */
const fonts = { latin: "Times New Roman", malayalam: "Nirmala UI" }

/** Page margins, as in the preview and `@page` in index.css. */
const margin = { top: 20, right: 20, bottom: 20, left: 30 }
/** Width of the text between the margins. */
const textWidth = mm(210 - margin.left - margin.right)

/**
 * Body text: 12 pt (Word counts half-points), each line at least 18 pt high,
 * as in the preview (1.5 lines). "At least" rather than "1.5 lines": Word's
 * 1.5 lines grows with the font, and Malayalam fonts are tall.
 */
const bodySize = 24
const lineSpacing = 360
/** One line of space above a block in the preview (1.5 em of 12 pt). */
const lineSpace = 360

/** Table text: 10 pt, header 9 pt, lines at least 13.75 pt high. */
const cellSize = 20
const headerSize = 18
const cellLineSpacing = 275

/**
 * Malayalam is set 1 pt smaller than English: Nirmala UI's Malayalam letters
 * are large for their point size, and this keeps them in step with the
 * English figures beside them and with the preview.
 */
const malayalamSize = (size: number) => size - 2

const alignment = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
  justify: AlignmentType.JUSTIFIED,
} as const

interface RunStyle {
  bold?: boolean
  underline?: boolean
  size?: number
}

function runs(content: InlineText, style: RunStyle = {}): ParagraphChild[] {
  return content.map((part) => {
    const text = typeof part === "string" ? part : part.text
    const gap = typeof part !== "string" && part.missing
    const run = typeof part === "string" ? { text } : part
    const bold = style.bold || run.bold
    return new TextRun({
      text,
      bold: bold && !gap ? true : undefined,
      underline: style.underline || run.underline ? {} : undefined,
      size: style.size,
      sizeComplexScript: style.size ? malayalamSize(style.size) : undefined,
      // A gap stays easy to find in Word, so it can be filled in there.
      italics: gap || run.italic || undefined,
      highlight: gap ? HighlightColor.YELLOW : undefined,
    })
  })
}

function before(lines = 0) {
  return lines ? lines * lineSpace : 0
}

/** A label, a tab, then text that hangs beside the label. */
function hanging(
  label: ParagraphChild[],
  text: ParagraphChild[],
  indent: number,
  options: IParagraphOptions = {}
) {
  return new Paragraph({
    ...options,
    indent: { left: indent, hanging: indent },
    tabStops: [{ type: TabStopType.LEFT, position: indent }],
    children: [...label, new TextRun({ text: "\t" }), ...text],
  })
}

const thinLine = { style: BorderStyle.SINGLE, size: 4, color: "000000" }

/** The rules above and below "No. … / Date …", grey as in the preview. */
const rule = { style: BorderStyle.SINGLE, size: 4, color: "999999", space: 2 }

function table(block: Extract<DocBlock, { type: "table" }>) {
  const given = block.columns.map((column) => column.width ?? 0)
  const unset = block.columns.length - given.filter(Boolean).length
  const rest = Math.max(0, 100 - given.reduce((sum, width) => sum + width, 0))
  const widths = given.map((width) =>
    Math.round(((width || rest / Math.max(unset, 1)) / 100) * textWidth)
  )

  const cell = (
    lines: InlineText[],
    index: number,
    style: RunStyle,
    align?: Align
  ) =>
    new TableCell({
      width: { size: widths[index], type: WidthType.DXA },
      verticalAlign: VerticalAlignTable.CENTER,
      margins: { top: 20, bottom: 20, left: mm(1), right: mm(1) },
      children: (lines.length ? lines : [[]]).map(
        (line) =>
          new Paragraph({
            alignment: alignment[align ?? "left"],
            spacing: { line: cellLineSpacing, lineRule: "atLeast" },
            children: runs(line, style),
          })
      ),
    })

  return new Table({
    width: { size: textWidth, type: WidthType.DXA },
    columnWidths: widths,
    layout: TableLayoutType.FIXED,
    borders: {
      top: thinLine,
      bottom: thinLine,
      left: thinLine,
      right: thinLine,
      insideHorizontal: thinLine,
      insideVertical: thinLine,
    },
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: block.columns.map((column, index) =>
          cell(
            [[column.header]],
            index,
            { bold: true, size: headerSize },
            column.align
          )
        ),
      }),
      ...block.rows.map(
        (row) =>
          new TableRow({
            cantSplit: true,
            children: row.map((lines, index) =>
              cell(lines, index, { size: cellSize }, block.columns[index].align)
            ),
          })
      ),
    ],
  })
}

/** A short spacer before a table, which has no space-above of its own. */
function spacer(lines: number) {
  return new Paragraph({
    spacing: { line: lineSpace * lines, lineRule: "exact" },
    children: [],
  })
}

function blockToDocx(block: DocBlock): (Paragraph | Table)[] {
  const spacing = { before: before(block.spaceBefore) }

  switch (block.type) {
    case "paragraph":
      return [
        new Paragraph({
          alignment: alignment[block.align ?? "left"],
          spacing,
          indent: block.indentFirstLine ? { firstLine: mm(12) } : undefined,
          children: runs(block.content, {
            bold: block.bold,
            underline: block.underline,
          }),
        }),
      ]

    case "labelled": {
      const label = mm(22)
      const title = new TextRun({ text: block.label, bold: true })
      if (block.items.length === 1) {
        return [
          hanging([title], runs(block.items[0]), label, {
            spacing,
          }),
        ]
      }
      const number = label + mm(7)
      return block.items.map(
        (item, index) =>
          new Paragraph({
            spacing: index === 0 ? spacing : undefined,
            indent: { left: number, hanging: number },
            tabStops: [
              { type: TabStopType.LEFT, position: label },
              { type: TabStopType.LEFT, position: number },
            ],
            children: [
              ...(index === 0 ? [title] : []),
              new TextRun("\t"),
              new TextRun(`${index + 1}.\t`),
              ...runs(item),
            ],
          })
      )
    }

    case "split-line":
      return [
        new Paragraph({
          spacing,
          border: { top: rule, bottom: rule },
          tabStops: [{ type: TabStopType.RIGHT, position: textWidth }],
          children: [
            ...runs(block.left, { bold: true }),
            new TextRun({ text: "\t" }),
            ...runs(block.right, { bold: true }),
          ],
        }),
      ]

    case "table":
      return [
        ...(block.spaceBefore ? [spacer(block.spaceBefore)] : []),
        table(block),
      ]

    case "signature":
      // Kept together, in the right 45% of the line, as in the preview.
      return block.lines.map(
        (line, index) =>
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: index === 0 ? spacing : undefined,
            indent: { left: Math.round(textWidth * 0.55) },
            keepLines: true,
            keepNext: index < block.lines.length - 1,
            children: runs(line),
          })
      )

    case "list": {
      // Without a title: the statements of a certificate, not indented,
      // spaced apart and justified, as in the preview.
      if (!block.title) {
        const number = mm(8)
        return block.items.map(
          (item, index) =>
            new Paragraph({
              spacing: { before: index === 0 ? spacing.before : lineSpace / 3 },
              alignment: AlignmentType.JUSTIFIED,
              indent: { left: number, hanging: number },
              tabStops: [{ type: TabStopType.LEFT, position: number }],
              keepLines: true,
              children: [
                new TextRun(block.items.length > 1 ? `${index + 1}.\t` : "\t"),
                ...runs(item),
              ],
            })
        )
      }
      const number = mm(12 + 7)
      return [
        new Paragraph({
          spacing,
          keepNext: true,
          children: [new TextRun({ text: block.title, bold: true })],
        }),
        ...block.items.map(
          (item, index) =>
            new Paragraph({
              indent: { left: number, hanging: mm(7) },
              tabStops: [{ type: TabStopType.LEFT, position: number }],
              keepLines: true,
              keepNext: index < block.items.length - 1,
              children: [
                new TextRun(block.items.length > 1 ? `${index + 1}.\t` : "\t"),
                ...runs(item),
              ],
            })
        ),
      ]
    }
  }
}

/**
 * Page numbers at the foot of every page but the first, "2 / 3", as in the
 * PDF. A one-page order has none.
 */
function pageNumberFooter() {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            size: cellSize,
            children: [PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES],
          }),
        ],
      }),
    ],
  })
}

/** The document as a Word file. */
export function docToDocx(model: DocModel, title = "") {
  return new Document({
    title,
    creator: "FileBoard",
    styles: {
      default: {
        document: {
          run: {
            font: {
              ascii: fonts.latin,
              hAnsi: fonts.latin,
              cs: fonts.malayalam,
            },
            size: bodySize,
            sizeComplexScript: malayalamSize(bodySize),
            language: {
              value: model.language === "ml" ? "ml-IN" : "en-IN",
              bidirectional: "ml-IN",
            },
          },
          paragraph: {
            spacing: {
              line: lineSpacing,
              lineRule: "atLeast",
              before: 0,
              after: 0,
            },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          titlePage: true,
          page: {
            size: { width: mm(210), height: mm(297) },
            margin: {
              top: mm(margin.top),
              right: mm(margin.right),
              bottom: mm(margin.bottom),
              left: mm(margin.left),
              footer: mm(10),
            },
          },
        },
        footers: {
          default: pageNumberFooter(),
          first: new Footer({ children: [new Paragraph({ children: [] })] }),
        },
        children: model.blocks.flatMap(blockToDocx),
      },
    ],
  })
}

/** The document as the bytes of a .docx file. */
export function docxBlob(model: DocModel, title = "") {
  return Packer.toBlob(docToDocx(model, title))
}
