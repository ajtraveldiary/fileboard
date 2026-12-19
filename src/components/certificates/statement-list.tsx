import { GripVertical, Plus, X } from "lucide-react"

import {
  Sortable,
  SortableItem,
  SortableItemHandle,
} from "@/components/reui/sortable"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { FieldError } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import {
  newCertificateLine,
  type CertificateLine,
} from "@/lib/certificates/bill-certificate"
import { cn } from "@/lib/utils"

type DragEvent = { active: { id: string | number } }
type DragOverEvent = DragEvent & { over: { id: string | number } | null }

/**
 * The statements of a certificate: tick the ones that print, change the
 * wording, drag one to another place by its grip, remove it, or add one of
 * your own at the end. Ticked statements are numbered as they print.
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
                <Textarea
                  aria-label={`Statement ${index + 1}`}
                  placeholder="Certified that…"
                  value={line.text}
                  aria-invalid={!!error && line.on && !line.text.trim()}
                  onChange={(event) =>
                    update(line.id, { text: event.target.value })
                  }
                  className={cn(
                    "min-h-8 flex-1 resize-none",
                    !line.on && "text-muted-foreground"
                  )}
                />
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
