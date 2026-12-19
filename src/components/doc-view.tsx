import type { CSSProperties } from "react"

import { A4Page } from "@/components/a4-page"
import type { DocBlock, DocModel, InlineText } from "@/lib/doc-blocks"
import { cn } from "@/lib/utils"

const alignClass = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
  justify: "text-justify",
} as const

/** Space above a block, in lines of the page's text. */
function spaceAbove(lines = 0): CSSProperties | undefined {
  return lines ? { marginTop: `${lines * 1.5}em` } : undefined
}

function Text({ content }: { content: InlineText }) {
  return content.map((part, index) =>
    typeof part === "string" ? (
      part
    ) : (
      <span
        key={index}
        className={cn(
          part.bold && "font-bold",
          part.italic && "italic",
          part.underline && "underline underline-offset-4",
          part.missing && "doc-missing"
        )}
      >
        {part.text}
      </span>
    )
  )
}

function Block({ block }: { block: DocBlock }) {
  const style = spaceAbove(block.spaceBefore)

  switch (block.type) {
    case "paragraph":
      return (
        <p
          style={style}
          className={cn(
            alignClass[block.align ?? "left"],
            block.bold && "font-bold",
            block.underline && "underline underline-offset-4",
            block.indentFirstLine && "indent-[12mm]"
          )}
        >
          <Text content={block.content} />
        </p>
      )

    case "labelled":
      return (
        <div style={style} className="flex">
          <span className="w-[22mm] shrink-0 font-bold">{block.label}</span>
          {block.items.length === 1 ? (
            <p>
              <Text content={block.items[0]} />
            </p>
          ) : (
            <ol className="flex-1">
              {block.items.map((item, index) => (
                <li key={index} className="flex">
                  <span className="w-[7mm] shrink-0">{index + 1}.</span>
                  <span>
                    <Text content={item} />
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )

    case "split-line":
      return (
        <div
          style={style}
          className="flex justify-between gap-6 border-y border-paper-foreground/40 py-1 font-bold"
        >
          <p>
            <Text content={block.left} />
          </p>
          <p className="text-right">
            <Text content={block.right} />
          </p>
        </div>
      )

    case "table":
      return (
        <table
          style={style}
          className="doc-table table-fixed text-[10pt] leading-snug"
        >
          <colgroup>
            {block.columns.map((column, index) => (
              <col
                key={index}
                style={column.width ? { width: `${column.width}%` } : undefined}
              />
            ))}
          </colgroup>
          <thead>
            <tr>
              {block.columns.map((column, index) => (
                <th
                  key={index}
                  className={cn(
                    "text-[9pt] font-bold",
                    alignClass[column.align ?? "left"]
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td
                    key={cellIndex}
                    className={
                      alignClass[block.columns[cellIndex].align ?? "left"]
                    }
                  >
                    {cell.map((line, lineIndex) => (
                      <p key={lineIndex}>
                        <Text content={line} />
                      </p>
                    ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )

    case "signature":
      return (
        <div
          style={style}
          className="ml-auto w-[45%] break-inside-avoid text-right"
        >
          {block.lines.map((line, index) => (
            <p key={index}>
              <Text content={line} />
            </p>
          ))}
        </div>
      )

    case "list":
      // Without a title: the statements of a certificate, not indented,
      // spaced apart and justified.
      return block.title ? (
        <div style={style} className="break-inside-avoid">
          <p className="font-bold">{block.title}</p>
          <ol className="pl-[12mm]">
            {block.items.map((item, index) => (
              <li key={index} className="flex">
                <span className="w-[7mm] shrink-0">
                  {block.items.length > 1 && `${index + 1}.`}
                </span>
                <span>
                  <Text content={item} />
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <ol style={style} className="grid gap-[0.5em]">
          {block.items.map((item, index) => (
            <li key={index} className="flex break-inside-avoid">
              <span className="w-[8mm] shrink-0">
                {block.items.length > 1 && `${index + 1}.`}
              </span>
              <span className="flex-1 text-justify">
                <Text content={item} />
              </span>
            </li>
          ))}
        </ol>
      )
  }
}

/** A document drawn on A4 paper, as it will print. */
export function DocView({
  model,
  className,
}: {
  model: DocModel
  className?: string
}) {
  return (
    <A4Page lang={model.language} className={className}>
      {model.blocks.map((block, index) => (
        <Block key={index} block={block} />
      ))}
    </A4Page>
  )
}
