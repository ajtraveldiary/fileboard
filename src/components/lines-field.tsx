import { GripVertical, Plus, X } from "lucide-react"
import { useState } from "react"

import {
  Sortable,
  SortableItem,
  SortableItemHandle,
} from "@/components/reui/sortable"
import { FieldTitle } from "@/components/text-field"
import { Button } from "@/components/ui/button"
import {
  FieldDescription,
  FieldError,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"

let lastKey = 0
const newKey = () => `line-${++lastKey}`

/** Keeps a key for every line, adding or dropping keys at the end. */
function fitKeys(keys: string[], count: number) {
  if (keys.length >= count) return keys.slice(0, count)
  return [...keys, ...Array.from({ length: count - keys.length }, newKey)]
}

/**
 * A numbered list of one-line entries, such as the "Read" or "Copy to" list
 * of an order: change a line, remove it, drag it to another place by its
 * grip, or add one at the end.
 */
export function LinesField({
  label,
  required,
  description,
  lines,
  onChange,
  error,
  lang,
  placeholder,
  addLabel = "Add line",
}: {
  label: string
  required?: boolean
  description?: string
  lines: string[]
  onChange: (lines: string[]) => void
  error?: string
  lang?: string
  placeholder?: string
  addLabel?: string
}) {
  // Lines are plain strings, so each gets a key of its own that moves with
  // it when it is dragged or a line above it is removed.
  const [keys, setKeys] = useState(() => fitKeys([], lines.length))
  let lineKeys = keys
  if (keys.length !== lines.length) {
    lineKeys = fitKeys(keys, lines.length)
    setKeys(lineKeys)
  }

  const items = lines.map((line, index) => ({ key: lineKeys[index], line }))

  function update(next: typeof items) {
    setKeys(next.map((item) => item.key))
    onChange(next.map((item) => item.line))
  }

  // Screen readers hear line numbers, not the internal keys.
  const place = (id: string | number) => lineKeys.indexOf(String(id)) + 1
  const announcements = {
    onDragStart: ({ active }: { active: { id: string | number } }) =>
      `Picked up ${label} line ${place(active.id)}.`,
    onDragOver: ({
      active,
      over,
    }: {
      active: { id: string | number }
      over: { id: string | number } | null
    }) =>
      over
        ? `Line ${place(active.id)} is over place ${place(over.id)}.`
        : `Line ${place(active.id)} is not over a place.`,
    onDragEnd: ({
      active,
      over,
    }: {
      active: { id: string | number }
      over: { id: string | number } | null
    }) =>
      over
        ? `Line ${place(active.id)} moved to place ${place(over.id)}.`
        : `Line ${place(active.id)} dropped where it was.`,
    onDragCancel: ({ active }: { active: { id: string | number } }) =>
      `Move cancelled. Line ${place(active.id)} stays where it was.`,
  }

  return (
    <FieldSet className="gap-3" data-invalid={error ? true : undefined}>
      <FieldLegend variant="label" className="mb-0">
        <FieldTitle required={required}>{label}</FieldTitle>
      </FieldLegend>
      {description && (
        <FieldDescription className="-mt-1">{description}</FieldDescription>
      )}
      {items.length > 0 && (
        <Sortable
          value={items}
          onValueChange={update}
          getItemValue={(item) => item.key}
          accessibility={{ announcements }}
          render={<ol />}
          className="grid gap-2"
        >
          {items.map((item, index) => (
            <SortableItem
              key={item.key}
              value={item.key}
              render={<li />}
              role="listitem"
              tabIndex={-1}
              className="flex items-center gap-2"
            >
              <SortableItemHandle
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Move line ${index + 1}`}
                    title="Drag to move this line"
                    className="text-muted-foreground"
                  />
                }
              >
                <GripVertical />
              </SortableItemHandle>
              <InputGroup>
                <InputGroupAddon>
                  <InputGroupText className="min-w-5 justify-end tabular-nums">
                    {index + 1}.
                  </InputGroupText>
                </InputGroupAddon>
                <InputGroupInput
                  lang={lang}
                  aria-label={`${label}, line ${index + 1}`}
                  aria-invalid={error ? true : undefined}
                  placeholder={placeholder}
                  value={item.line}
                  onChange={(event) =>
                    update(
                      items.map((current, at) =>
                        at === index
                          ? { ...current, line: event.target.value }
                          : current
                      )
                    )
                  }
                />
              </InputGroup>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove line ${index + 1}`}
                title="Remove line"
                onClick={() => update(items.filter((_, at) => at !== index))}
              >
                <X />
              </Button>
            </SortableItem>
          ))}
        </Sortable>
      )}
      <div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => update([...items, { key: newKey(), line: "" }])}
        >
          <Plus />
          {addLabel}
        </Button>
      </div>
      {error && <FieldError>{error}</FieldError>}
    </FieldSet>
  )
}
