/**
 * A document as a small tree of blocks: headings, paragraphs, the "Sub" and
 * "Read" lines, a table, the signature and the "Copy to" list. The A4
 * preview (and PDF) and the Word file are both drawn from the same blocks,
 * so a proceeding is written once.
 */

import type { DocumentLanguage } from "@/lib/db"

/** A run of text. `missing` marks a gap the clerk still has to fill. */
export interface TextRun {
  text: string
  bold?: boolean
  /** Italic and underline come only from editing the text by hand. */
  italic?: boolean
  underline?: boolean
  missing?: boolean
}

/** Text of one line: plain strings and runs. */
export type Inline = string | TextRun

export type InlineText = Inline[]

export type Align = "left" | "center" | "right" | "justify"

export interface ParagraphBlock {
  type: "paragraph"
  content: InlineText
  align?: Align
  bold?: boolean
  underline?: boolean
  /** Indents the first line, as in the body of an order. */
  indentFirstLine?: boolean
  /** Extra space above, in lines. */
  spaceBefore?: number
}

/** "Sub:" or "Read:" with its text hanging beside the label. */
export interface LabelledBlock {
  type: "labelled"
  label: string
  /** One entry per line; numbered when there is more than one. */
  items: InlineText[]
  spaceBefore?: number
}

/** "No. …" on the left and "Dated …" on the right of one line. */
export interface SplitLineBlock {
  type: "split-line"
  left: InlineText
  right: InlineText
  spaceBefore?: number
}

export interface TableColumn {
  header: string
  align?: "left" | "center" | "right"
  /** Share of the table width, in percent. */
  width?: number
}

export interface TableBlock {
  type: "table"
  columns: TableColumn[]
  /** Each row has one cell per column; a cell may have several lines. */
  rows: InlineText[][][]
  spaceBefore?: number
}

/** The signing officer's name and designation, on the right. */
export interface SignatureBlock {
  type: "signature"
  lines: InlineText[]
  spaceBefore?: number
}

/**
 * A titled list such as "To" or "Copy to", numbered when it has 2+ lines.
 * With an empty title it is the statements of a certificate: no heading,
 * not indented, the items spaced apart and justified.
 */
export interface ListBlock {
  type: "list"
  title: string
  items: InlineText[]
  spaceBefore?: number
}

export type DocBlock =
  | ParagraphBlock
  | LabelledBlock
  | SplitLineBlock
  | TableBlock
  | SignatureBlock
  | ListBlock

export interface DocModel {
  language: DocumentLanguage
  blocks: DocBlock[]
}

/** A gap for the clerk to fill, shown as "[what]". */
export function missing(what: string): TextRun {
  return { text: `[${what}]`, missing: true }
}

/** `value` when it has text, otherwise a gap named `what`. */
export function orMissing(value: string, what: string): Inline {
  return value.trim() ? value.trim() : missing(what)
}

/** The plain text of a line, gaps included. */
export function plainText(content: InlineText) {
  return content
    .map((part) => (typeof part === "string" ? part : part.text))
    .join("")
}

/** How many gaps the document still has. */
export function countMissing(model: DocModel) {
  const inText = (content: InlineText) =>
    content.filter((part) => typeof part !== "string" && part.missing).length
  const inLines = (lines: InlineText[]) =>
    lines.reduce((sum, line) => sum + inText(line), 0)

  return model.blocks.reduce((sum, block) => {
    switch (block.type) {
      case "paragraph":
        return sum + inText(block.content)
      case "labelled":
      case "list":
        return sum + inLines(block.items)
      case "split-line":
        return sum + inText(block.left) + inText(block.right)
      case "signature":
        return sum + inLines(block.lines)
      case "table":
        return (
          sum +
          block.rows.reduce(
            (rowSum, row) =>
              rowSum +
              row.reduce((cellSum, cell) => cellSum + inLines(cell), 0),
            0
          )
        )
    }
  }, 0)
}
