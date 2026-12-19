import { GripVertical, Plus, X } from "lucide-react"

import {
  Sortable,
  SortableItem,
  SortableItemHandle,
} from "@/components/reui/sortable"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  blankLabel,
  countBlanks,
  newCertificateLine,
  type CertificateLine,
} from "@/lib/certificates/bill-certificate"
import { cn } from "@/lib/utils"

type DragEvent = { active: { id: string | number } }
type DragOverEvent = DragEvent & { over: { id: string | number } | null }

/**
 * A box for each blank ("......") of a ticked statement, labelled with what
 * it asks for. What is typed prints in the blank's place; an empty one
 * prints as a dotted line.
 */
function BlankFields({
  line,
  number,
  onChange,
}: {
  line: CertificateLine
  /** The statement's place in the list, for the boxes' names. */
  number: number
  onChange: (blanks: string[]) => void
}) {
  const count = countBlanks(line.text)
  if (count === 0) return null
  return (
    <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, index) => {
        const id = `blank-${line.id}-${index}`
        const label = blankLabel(line, index)
        return (
          <div key={index} className="grid gap-1">
            <Label
              htmlFor={id}
              className="text-xs font-normal text-muted-foreground"
            >
              {label}
            </Label>
            <Input
              id={id}
              autoComplete="off"
              aria-description={`Blank ${index + 1} of statement ${number}`}
              placeholder={/\bdate\b/i.test(label) ? "dd.mm.yyyy" : undefined}
              value={line.blanks[index] ?? ""}
              onChange={(event) => {
                const blanks = Array.from(
                  { length: Math.max(count, line.blanks.length) },
                  (_, at) => line.blanks[at] ?? ""
                )
                blanks[index] = event.target.value
                onChange(blanks)
              }}
            />
          </div>
        )
      })}
    </div>
  )
}

/**
 * The statements of a certificate: tick the ones that print, change the
 * wording, fill its blanks, drag one to another place by its grip, remove
 * it, or add one of your own at the end. Ticked statements are numbered as
 * they print.
 */
export function StatementList({
  lines,
  onChange,
  error,
}: {
  lines: CertificateLine[]
  onChange: (lines: CertificateLine[]) => void
  error?: string
}) {
  // The number each ticked line prints with.
  const numbers = new Map<string, number>()
  for (const line of lines) {
    if (line.on && line.text.trim()) numbers.set(line.id, numbers.size + 1)
  }

  const update = (id: string, changes: Partial<CertificateLine>) =>
    onChange(
      lines.map((line) => (line.id === id ? { ...line, ...changes } : line))
    )

  // Screen readers hear places in the list, not the internal ids.
  const place = (id: string | number) =>
    lines.findIndex((line) => line.id === String(id)) + 1
  const announcements = {
    onDragStart: ({ active }: DragEvent) =>
      `Picked up statement ${place(active.id)}.`,
    onDragOver: ({ active, over }: DragOverEvent) =>
      over
        ? `Statement ${place(active.id)} is over place ${place(over.id)}.`
        : `Statement ${place(active.id)} is not over a place.`,
    onDragEnd: ({ active, over }: DragOverEvent) =>
      over
        ? `Statement ${place(active.id)} moved to place ${place(over.id)}.`
        : `Statement ${place(active.id)} dropped where it was.`,
    onDragCancel: ({ active }: DragEvent) =>
      `Move cancelled. Statement ${place(active.id)} stays where it was.`,
  }

  return (
    <div className="grid gap-3" data-invalid={error ? true : undefined}>
      {lines.length > 0 && (
        <Sortable
          value={lines}
          onValueChange={onChange}
          getItemValue={(line) => line.id}
          accessibility={{ announcements }}
          render={<ol />}
          className="grid gap-2"
        >
          {lines.map((line, index) => {
            const number = numbers.get(line.id)
            const checkboxId = `statement-${line.id}`
            return (
              <SortableItem
                key={line.id}
                value={line.id}
                render={<li />}
                role="listitem"
                tabIndex={-1}
                className={cn(
                  "flex items-start gap-2 rounded-lg border p-2 transition-colors",
                  line.on ? "bg-background" : "bg-muted/40"
                )}
              >
                <SortableItemHandle
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move statement ${index + 1}`}
                      title="Drag to move this statement"
                      className="text-muted-foreground"
                    />
                  }
                >
                  <GripVertical />
                </SortableItemHandle>
                <div className="flex h-8 items-center">
                  <Checkbox
                    id={checkboxId}
                    checked={line.on}
                    aria-label={`Print statement ${index + 1}`}
                    onCheckedChange={(checked) =>
                      update(line.id, { on: checked === true })
                    }
                  />
                </div>
                <span
                  className="flex h-8 min-w-6 items-center justify-end text-sm text-muted-foreground tabular-nums"
                  aria-hidden="true"
                >
                  {number ? `${number}.` : ""}
                </span>
                <div className="grid min-w-0 flex-1 gap-2">
                  <Textarea
                    aria-label={`Statement ${index + 1}`}
                    placeholder="Certified that…"
                    value={line.text}
                    aria-invalid={!!error && line.on && !line.text.trim()}
                    onChange={(event) =>
                      update(line.id, { text: event.target.value })
                    }
                    className={cn(
                      "min-h-8 resize-none",
                      !line.on && "text-muted-foreground"
                    )}
                  />
                  {line.on && (
                    <BlankFields
                      line={line}
                      number={index + 1}
                      onChange={(blanks) => update(line.id, { blanks })}
                    />
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove statement ${index + 1}`}
                  title="Remove statement"
                  onClick={() =>
                    onChange(lines.filter((item) => item.id !== line.id))
                  }
                >
                  <X />
                </Button>
              </SortableItem>
            )
          })}
        </Sortable>
      )}
      <div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange([...lines, newCertificateLine()])}
        >
          <Plus />
          Add statement
        </Button>
      </div>
      {error && <FieldError>{error}</FieldError>}
    </div>
  )
}
