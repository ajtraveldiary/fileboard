import { useEditorState, type Editor } from "@tiptap/react"
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  IndentIncrease,
  Italic,
  Redo2,
  Rows2PlusBottom,
  Rows2PlusTop,
  Trash2,
  Underline,
  Undo2,
} from "lucide-react"
import type { ReactElement } from "react"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const alignments = [
  { value: "left", label: "Align left", keys: "Ctrl+Shift+L", Icon: AlignLeft },
  { value: "center", label: "Centre", keys: "Ctrl+Shift+E", Icon: AlignCenter },
  {
    value: "right",
    label: "Align right",
    keys: "Ctrl+Shift+R",
    Icon: AlignRight,
  },
  {
    value: "justify",
    label: "Justify",
    keys: "Ctrl+Shift+J",
    Icon: AlignJustify,
  },
] as const

type Alignment = (typeof alignments)[number]["value"]

/** A toolbar control with its name, and shortcut, shown on hover. */
function Tip({
  label,
  keys,
  children,
}: {
  label: string
  keys?: string
  children: ReactElement
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent>
        {label}
        {keys && <span className="text-background/70">{keys}</span>}
      </TooltipContent>
    </Tooltip>
  )
}

function Divider() {
  return <Separator orientation="vertical" className="mx-1 h-5" />
}

/** Undo, text style, alignment, indent and table rows of `editor`. */
export function TextEditorToolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      inParagraph: editor.isActive("paragraph"),
      align: (alignments.find(({ value }) =>
        editor.isActive({ textAlign: value })
      )?.value ?? "left") as Alignment,
      indent: Boolean(editor.getAttributes("paragraph").indentFirstLine),
      inTable: editor.isActive("table"),
    }),
  })

  const run = () => editor.chain().focus()

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex flex-wrap items-center gap-1 border-b bg-background px-3 py-1.5"
    >
      <Tip label="Undo" keys="Ctrl+Z">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Undo"
          disabled={!state.canUndo}
          onClick={() => run().undo().run()}
        >
          <Undo2 />
        </Button>
      </Tip>
      <Tip label="Redo" keys="Ctrl+Y">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Redo"
          disabled={!state.canRedo}
          onClick={() => run().redo().run()}
        >
          <Redo2 />
        </Button>
      </Tip>

      <Divider />

      <Tip label="Bold" keys="Ctrl+B">
        <Toggle
          aria-label="Bold"
          pressed={state.bold}
          onPressedChange={() => run().toggleBold().run()}
        >
          <Bold />
        </Toggle>
      </Tip>
      <Tip label="Italic" keys="Ctrl+I">
        <Toggle
          aria-label="Italic"
          pressed={state.italic}
          onPressedChange={() => run().toggleItalic().run()}
        >
          <Italic />
        </Toggle>
      </Tip>
      <Tip label="Underline" keys="Ctrl+U">
        <Toggle
          aria-label="Underline"
          pressed={state.underline}
          onPressedChange={() => run().toggleUnderline().run()}
        >
          <Underline />
        </Toggle>
      </Tip>

      <Divider />

      <ToggleGroup
        aria-label="Alignment"
        spacing={1}
        value={[state.align]}
        disabled={!state.inParagraph}
        onValueChange={(value) => {
          const next = (value[0] as Alignment | undefined) ?? "left"
          run().setTextAlign(next).run()
        }}
      >
        {alignments.map(({ value, label, keys, Icon }) => (
          <Tip key={value} label={label} keys={keys}>
            <ToggleGroupItem value={value} aria-label={label}>
              <Icon />
            </ToggleGroupItem>
          </Tip>
        ))}
      </ToggleGroup>
      <Tip label="Indent first line">
        <Toggle
          aria-label="Indent first line"
          pressed={state.indent}
          disabled={!state.inParagraph}
          onPressedChange={() => run().toggleFirstLineIndent().run()}
        >
          <IndentIncrease />
        </Toggle>
      </Tip>

      <Divider />

      <Tip label="Add row above">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Add row above"
          disabled={!state.inTable}
          onClick={() => run().addRowBefore().run()}
        >
          <Rows2PlusTop />
        </Button>
      </Tip>
      <Tip label="Add row below">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Add row below"
          disabled={!state.inTable}
          onClick={() => run().addRowAfter().run()}
        >
          <Rows2PlusBottom />
        </Button>
      </Tip>
      <Tip label="Delete row">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Delete row"
          disabled={!state.inTable}
          onClick={() => run().deleteRow().run()}
        >
          <Trash2 />
        </Button>
      </Tip>
    </div>
  )
}
