/**
 * A document's blocks as the rich text editor's content (Tiptap JSON), and
 * back. The editor's schema has one node for each kind of block, so a
 * document edited by hand is still blocks: the A4 preview, the PDF and the
 * Word file are drawn from it the same way as from the form.
 */

import type { JSONContent } from "@tiptap/core"

import type { DocumentLanguage } from "@/lib/db"
import type {
  Align,
  DocBlock,
  DocModel,
  Inline,
  InlineText,
  TableColumn,
} from "@/lib/doc-blocks"

type CellAlign = NonNullable<TableColumn["align"]>

/* ---------- Blocks to editor content ---------- */

interface RunStyle {
  bold?: boolean
  underline?: boolean
}

function marks(part: Inline, style: RunStyle) {
  const run = typeof part === "string" ? { text: part } : part
  const list: { type: string }[] = []
  if (run.bold || style.bold) list.push({ type: "bold" })
  if (run.italic) list.push({ type: "italic" })
  if (run.underline || style.underline) list.push({ type: "underline" })
  if (run.missing) list.push({ type: "gap" })
  return list
}

/** Text nodes of a line. Empty text is left out: the editor refuses it. */
function inline(content: InlineText, style: RunStyle = {}): JSONContent[] {
  return content.flatMap((part) => {
    const text = typeof part === "string" ? part : part.text
    if (!text) return []
    const list = marks(part, style)
    return [
      list.length
        ? { type: "text", text, marks: list }
        : { type: "text", text },
    ]
  })
}

function withContent(node: JSONContent, content: JSONContent[]) {
  return content.length ? { ...node, content } : node
}

function line(content: InlineText): JSONContent {
  return withContent({ type: "docLine" }, inline(content))
}

function lines(list: InlineText[]): JSONContent[] {
  return (list.length ? list : [[]]).map(line)
}

function cellParagraph(content: InlineText): JSONContent {
  return withContent({ type: "paragraph" }, inline(content))
}

function blockNode(block: DocBlock): JSONContent {
  const spaceBefore = block.spaceBefore ?? 0
  switch (block.type) {
    case "paragraph":
      return withContent(
        {
          type: "paragraph",
          attrs: {
            textAlign:
              block.align && block.align !== "left" ? block.align : null,
            indentFirstLine: block.indentFirstLine ?? false,
            spaceBefore,
          },
        },
        inline(block.content, block)
      )

    case "labelled":
      return {
        type: "labelled",
        attrs: { label: block.label, spaceBefore },
        content: lines(block.items),
      }

    case "split-line":
      return {
        type: "splitLine",
        attrs: { spaceBefore },
        content: [line(block.left), line(block.right)],
      }

    case "signature":
      return {
        type: "signature",
        attrs: { spaceBefore },
        content: lines(block.lines),
      }

    case "list":
      return {
        type: "titledList",
        attrs: { spaceBefore },
        content: [line([block.title]), ...block.items.map(line)],
      }

    case "table": {
      const cellAttrs = (column: TableColumn) => ({
        colwidth: column.width ? [column.width] : null,
        align: column.align && column.align !== "left" ? column.align : null,
      })
      const header: JSONContent = {
        type: "tableRow",
        content: block.columns.map((column) => ({
          type: "tableHeader",
          attrs: cellAttrs(column),
          content: [cellParagraph([column.header])],
        })),
      }
      const rows: JSONContent[] = block.rows.map((row) => ({
        type: "tableRow",
        content: block.columns.map((column, index) => ({
          type: "tableCell",
          attrs: cellAttrs(column),
          content: (row[index]?.length ? row[index] : [[]]).map(cellParagraph),
        })),
      }))
      return {
        type: "table",
        attrs: { spaceBefore },
        content: [header, ...rows],
      }
    }
  }
}

/** The editor's content for `model`. */
export function toEditorContent(model: DocModel): JSONContent {
  return { type: "doc", content: model.blocks.map(blockNode) }
}

/* ---------- Editor content to blocks ---------- */

function hasMark(node: JSONContent, type: string) {
  return node.marks?.some((mark) => mark.type === type) ?? false
}

/** The runs of a text block. Text with no marks stays a plain string. */
function runs(node: JSONContent | undefined): InlineText {
  const result: InlineText = []
  for (const child of node?.content ?? []) {
    if (child.type !== "text" || !child.text) continue
    const run = {
      text: child.text,
      ...(hasMark(child, "bold") && { bold: true }),
      ...(hasMark(child, "italic") && { italic: true }),
      ...(hasMark(child, "underline") && { underline: true }),
      ...(hasMark(child, "gap") && { missing: true }),
    }
    result.push(Object.keys(run).length > 1 ? run : child.text)
  }
  return result
}

function plain(node: JSONContent | undefined): string {
  if (!node) return ""
  if (node.type === "text") return node.text ?? ""
  return (node.content ?? []).map(plain).join("")
}

function attr<T>(node: JSONContent, name: string, fallback: T): T {
  const value = node.attrs?.[name] as T | null | undefined
  return value ?? fallback
}

/** Space above, left out when there is none. */
function spacing(node: JSONContent) {
  const lines = Number(attr(node, "spaceBefore", 0)) || 0
  return lines ? { spaceBefore: lines } : {}
}

const aligns: Align[] = ["left", "center", "right", "justify"]
const cellAligns: CellAlign[] = ["left", "center", "right"]

function textAlign(node: JSONContent): Align | undefined {
  const value = attr<string | null>(node, "textAlign", null)
  return value && value !== "left" && aligns.includes(value as Align)
    ? (value as Align)
    : undefined
}

function cellAlign(node: JSONContent | undefined): CellAlign | undefined {
  const value = node ? attr<string | null>(node, "align", null) : null
  return value && value !== "left" && cellAligns.includes(value as CellAlign)
    ? (value as CellAlign)
    : undefined
}

function children(node: JSONContent) {
  return node.content ?? []
}

/** The lines of a table cell: one per paragraph in it. */
function cellLines(cell: JSONContent | undefined): InlineText[] {
  const result = children(cell ?? {}).map(runs)
  return result.length === 1 && result[0].length === 0 ? [] : result
}

function tableBlock(node: JSONContent): DocBlock {
  const [first, ...rest] = children(node)
  const headerCells = children(first ?? {})
  const columns: TableColumn[] = headerCells.map((cell) => {
    const width = (attr<number[] | null>(cell, "colwidth", null) ?? [])[0]
    const align = cellAlign(cell)
    return {
      header: children(cell).map(plain).join(" "),
      ...(align && { align }),
      ...(width && { width }),
    }
  })
  const rows = rest.map((row) =>
    columns.map((_, index) => cellLines(children(row)[index]))
  )
  return { type: "table", columns, rows, ...spacing(node) }
}

function toBlock(node: JSONContent): DocBlock | null {
  switch (node.type) {
    case "paragraph": {
      const align = textAlign(node)
      return {
        type: "paragraph",
        content: runs(node),
        ...(align && { align }),
        ...(attr<boolean>(node, "indentFirstLine", false)
          ? { indentFirstLine: true }
          : {}),
        ...spacing(node),
      }
    }
    case "labelled":
      return {
        type: "labelled",
        label: attr(node, "label", ""),
        items: children(node).map(runs),
        ...spacing(node),
      }
    case "splitLine": {
      const [left, right] = children(node)
      return {
        type: "split-line",
        left: runs(left),
        right: runs(right),
        ...spacing(node),
      }
    }
    case "signature":
      return {
        type: "signature",
        lines: children(node).map(runs),
        ...spacing(node),
      }
    case "titledList": {
      const [title, ...items] = children(node)
      return {
        type: "list",
        title: plain(title),
        items: items.map(runs),
        ...spacing(node),
      }
    }
    case "table":
      return tableBlock(node)
    default: {
      // Not made by this editor's schema; keep its text as a paragraph.
      const text = plain(node)
      return text ? { type: "paragraph", content: [text] } : null
    }
  }
}

function isEmptyParagraph(block: DocBlock) {
  return (
    block.type === "paragraph" &&
    block.content.every((part) =>
      typeof part === "string" ? !part.trim() : !part.text.trim()
    )
  )
}

/**
 * The blocks of the editor's content. Empty paragraphs at the end (the
 * editor keeps one there to type into) are left out.
 */
export function fromEditorContent(
  content: JSONContent,
  language: DocumentLanguage
): DocModel {
  const blocks = children(content)
    .map(toBlock)
    .filter((block): block is DocBlock => block !== null)
  while (blocks.length && isEmptyParagraph(blocks[blocks.length - 1])) {
    blocks.pop()
  }
  return { language, blocks }
}
