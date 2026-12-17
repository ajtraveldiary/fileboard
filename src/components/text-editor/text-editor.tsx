import { EditorContent, useEditor } from "@tiptap/react"
import { useEffect, useRef } from "react"

import { A4Page } from "@/components/a4-page"
import { docExtensions } from "@/components/text-editor/doc-extensions"
import { TextEditorToolbar } from "@/components/text-editor/text-editor-toolbar"
import type { DocModel } from "@/lib/doc-blocks"
import { fromEditorContent, toEditorContent } from "@/lib/doc-editor-content"
import { cn } from "@/lib/utils"

/**
 * A rich text editor for a document, in English or Malayalam, on an A4
 * sheet: bold, italic, underline, alignment, first-line indent and table
 * rows. Malayalam is typed with the computer's or phone's own Malayalam
 * keyboard.
 *
 * `value` is read when the editor opens; to load other text, give the
 * editor a new `key`. Each change is passed to `onChange` as blocks, ready
 * for the preview, the PDF and the Word file.
 */
export function TextEditor({
  value,
  onChange,
  className,
}: {
  value: DocModel
  onChange?: (model: DocModel) => void
  className?: string
}) {
  const { language } = value
  const changed = useRef(onChange)
  useEffect(() => {
    changed.current = onChange
  })

  const editor = useEditor({
    extensions: docExtensions,
    content: toEditorContent(value),
    editorProps: {
      attributes: {
        class: "outline-none",
        "aria-label": "Document text",
        // Spell check marks every Malayalam word as wrong.
        spellcheck: language === "en" ? "true" : "false",
      },
    },
    onUpdate: ({ editor }) =>
      changed.current?.(fromEditorContent(editor.getJSON(), language)),
  })

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <TextEditorToolbar editor={editor} />
      <div className="min-h-0 flex-1 overflow-y-auto bg-muted/40 px-2 pt-4 sm:px-6 sm:pt-8">
        {/* On a phone the sheet fits the screen: easier to type in than a
            full A4 width. The PDF and Word file stay A4. */}
        <A4Page
          lang={language}
          className="doc-editor cursor-text max-md:min-h-[60vh] max-md:w-full max-md:px-5 max-md:py-6"
          onClick={(event) => {
            // A click below the text puts the cursor at the end.
            if (event.target === event.currentTarget) {
              editor.commands.focus("end")
            }
          }}
        >
          <EditorContent editor={editor} />
        </A4Page>
      </div>
    </div>
  )
}
