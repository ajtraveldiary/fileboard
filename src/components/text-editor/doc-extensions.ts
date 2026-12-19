/**
 * The rich text editor's schema: one node for each kind of document block,
 * so whatever is typed can be turned back into blocks (see
 * `@/lib/doc-editor-content`). Only what the toolbar offers is allowed;
 * pasted text is fitted into it.
 */

import {
  Extension,
  Mark,
  Node,
  getMarkRange,
  mergeAttributes,
  type Extensions,
} from "@tiptap/core"
import type { Node as PMNode } from "@tiptap/pm/model"
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state"
import TextAlign from "@tiptap/extension-text-align"
import {
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from "@tiptap/extension-table"
import StarterKit from "@tiptap/starter-kit"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    blockLayout: {
      /** Indents, or stops indenting, the first line of the paragraph. */
      toggleFirstLineIndent: () => ReturnType
    }
  }
}

/** Blocks that can have space above them. */
const spacedBlocks = [
  "paragraph",
  "labelled",
  "splitLine",
  "signature",
  "titledList",
  "table",
]

/** Space above a block, in lines, and the first-line indent of a paragraph. */
const BlockLayout = Extension.create({
  name: "blockLayout",

  addGlobalAttributes() {
    return [
      {
        types: spacedBlocks,
        attributes: {
          spaceBefore: {
            default: 0,
            keepOnSplit: false,
            parseHTML: (element) => Number(element.dataset.spaceBefore) || 0,
            renderHTML: (attributes) =>
              attributes.spaceBefore
                ? {
                    "data-space-before": attributes.spaceBefore,
                    style: `margin-top: ${attributes.spaceBefore * 1.5}em`,
                  }
                : {},
          },
        },
      },
      {
        types: ["paragraph"],
        attributes: {
          indentFirstLine: {
            default: false,
            parseHTML: (element) => element.hasAttribute("data-indent"),
            renderHTML: (attributes) =>
              attributes.indentFirstLine
                ? { "data-indent": "", style: "text-indent: 12mm" }
                : {},
          },
        },
      },
    ]
  },

  addCommands() {
    return {
      toggleFirstLineIndent:
        () =>
        ({ editor, commands }) =>
          commands.updateAttributes("paragraph", {
            indentFirstLine: !editor.getAttributes("paragraph").indentFirstLine,
          }),
    }
  },
})

/**
 * One line inside a block: an item of "Read:", a line of the signature or
 * the "To" or "Copy to" list, or one side of "No. … / Dated …".
 */
const DocLine = Node.create({
  name: "docLine",
  content: "inline*",

  parseHTML() {
    return [{ tag: 'p[data-type="doc-line"]', priority: 100 }]
  },

  renderHTML() {
    return ["p", { "data-type": "doc-line" }, 0]
  },

  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { state, view } = editor
        const { $from, empty } = state.selection
        if ($from.parent.type.name !== this.name) return false
        const block = $from.node(-1)
        // "No. … / Dated …" is always one line of two sides.
        if (block.type.name === "splitLine") return true

        // Enter on an empty last line leaves the block, as in a list.
        const last = $from.index(-1) === block.childCount - 1
        if (
          empty &&
          !$from.parent.content.size &&
          last &&
          block.childCount > 1
        ) {
          const tr = state.tr.delete($from.before(), $from.after())
          const at = tr.mapping.map($from.after(-1))
          tr.insert(at, state.schema.nodes.paragraph.create())
          tr.setSelection(TextSelection.create(tr.doc, at + 1))
          view.dispatch(tr.scrollIntoView())
          return true
        }
        return editor.commands.splitBlock()
      },
    }
  },
})

/** A block made of lines. Its lines stay together when deleting around it. */
function lineBlock(
  name: string,
  type: string,
  className: string,
  content = "docLine+"
) {
  return Node.create({
    name,
    group: "block",
    content,
    defining: true,
    isolating: true,

    parseHTML() {
      return [{ tag: `div[data-type="${type}"]` }]
    },

    renderHTML({ HTMLAttributes }) {
      return [
        "div",
        mergeAttributes(HTMLAttributes, {
          "data-type": type,
          class: className,
        }),
        0,
      ]
    },
  })
}

/** "No. …" on the left and "Dated …" on the right. */
const SplitLine = lineBlock(
  "splitLine",
  "split-line",
  "doc-split flex justify-between gap-6 border-y border-paper-foreground/40 py-1 font-bold",
  "docLine docLine"
)

/** The signing officer's name and designation. */
const Signature = lineBlock(
  "signature",
  "signature",
  "ml-auto w-[45%] break-inside-avoid text-right"
)

/** "To" or "Copy to" and its lines: the first line is the title. */
const TitledList = lineBlock("titledList", "titled-list", "doc-titled-list")

/** "Sub:" or "Read:" with its lines beside the label. */
const Labelled = Node.create({
  name: "labelled",
  group: "block",
  content: "docLine+",
  defining: true,
  isolating: true,

  addAttributes() {
    return {
      label: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-label") ?? "",
        renderHTML: (attributes) => ({ "data-label": attributes.label }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-type="labelled"]', contentElement: ".doc-lines" }]
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "labelled",
        class: "flex",
      }),
      [
        "span",
        {
          contenteditable: "false",
          class: "w-[22mm] shrink-0 font-bold select-none",
        },
        node.attrs.label,
      ],
      ["div", { class: "doc-lines min-w-0 flex-1" }, 0],
    ]
  },
})

/** A gap's text is "[what]"; once that is typed over it is no longer a gap. */
const gapText = /^\[.*\]$/s

/**
 * A gap still to be filled, such as "[file number]". A click selects all of
 * it, so typing replaces it.
 */
const Gap = Mark.create({
  name: "gap",
  inclusive: false,

  parseHTML() {
    return [{ tag: "span[data-gap]" }]
  },

  renderHTML() {
    return ["span", { "data-gap": "", class: "doc-missing" }, 0]
  },

  addProseMirrorPlugins() {
    const type = this.type
    return [
      new Plugin({
        key: new PluginKey("gap"),
        appendTransaction(transactions, _old, state) {
          if (!transactions.some((tr) => tr.docChanged)) return null
          const tr = state.tr
          state.doc.descendants((node, pos) => {
            if (!node.isText || !type.isInSet(node.marks)) return
            if (gapText.test(node.text ?? "")) return
            tr.removeMark(pos, pos + node.nodeSize, type)
          })
          return tr.steps.length ? tr : null
        },
        props: {
          handleClick(view, pos) {
            const { doc } = view.state
            const range = getMarkRange(doc.resolve(pos), type)
            if (!range) return false
            view.dispatch(
              view.state.tr.setSelection(
                TextSelection.create(doc, range.from, range.to)
              )
            )
            return true
          },
        },
      }),
    ]
  },
})

/** Width of each column in percent, from the first row. */
function columnWidths(table: PMNode) {
  const widths: (number | null)[] = []
  table.firstChild?.forEach((cell) => {
    const span = Number(cell.attrs.colspan) || 1
    const colwidth = cell.attrs.colwidth as number[] | null
    for (let index = 0; index < span; index++) {
      widths.push(colwidth?.[index] ?? null)
    }
  })
  return widths
}

/**
 * Tables as in the A4 preview: column widths in percent of the page (kept
 * in each cell's `colwidth`), and no column resizing.
 */
const DocTable = Table.extend({
  renderHTML({ node, HTMLAttributes }) {
    return [
      "table",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes),
      [
        "colgroup",
        ...columnWidths(node).map((width) => [
          "col",
          width ? { style: `width: ${width}%` } : {},
        ]),
      ],
      ["tbody", 0],
    ]
  },
}).configure({
  resizable: false,
  View: null,
  HTMLAttributes: { class: "doc-table table-fixed text-[10pt] leading-snug" },
})

/** A cell holds lines of text only. */
const DocTableCell = TableCell.extend({ content: "paragraph+" })
const DocTableHeader = TableHeader.extend({ content: "paragraph+" })

/** Everything the document editor is made of. */
export const docExtensions: Extensions = [
  StarterKit.configure({
    blockquote: false,
    bulletList: false,
    code: false,
    codeBlock: false,
    hardBreak: false,
    heading: false,
    horizontalRule: false,
    link: false,
    listItem: false,
    listKeymap: false,
    orderedList: false,
    strike: false,
  }),
  TextAlign.configure({
    types: ["paragraph"],
    alignments: ["left", "center", "right", "justify"],
  }),
  BlockLayout,
  DocLine,
  Labelled,
  SplitLine,
  Signature,
  TitledList,
  Gap,
  DocTable,
  TableRow,
  DocTableHeader,
  DocTableCell,
]
