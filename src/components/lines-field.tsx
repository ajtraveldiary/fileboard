import { Plus, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  FieldDescription,
  FieldError,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

/**
 * A numbered list of one-line entries, such as the "Read" or "Copy to" list
 * of an order: change a line, remove it, or add one at the end.
 */
export function LinesField({
  label,
  description,
  lines,
  onChange,
  error,
  lang,
  placeholder,
  addLabel = "Add line",
}: {
  label: string
  description?: string
  lines: string[]
  onChange: (lines: string[]) => void
  error?: string
  lang?: string
  placeholder?: string
  addLabel?: string
}) {
  return (
    <FieldSet className="gap-3" data-invalid={error ? true : undefined}>
      <FieldLegend variant="label" className="mb-0">
        {label}
      </FieldLegend>
      {description && (
        <FieldDescription className="-mt-1">{description}</FieldDescription>
      )}
      {lines.length > 0 && (
        <ol className="grid gap-2">
          {lines.map((line, index) => (
            <li key={index} className="flex items-center gap-2">
              <span className="w-6 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
                {index + 1}.
              </span>
              <Input
                lang={lang}
                aria-label={`${label}, line ${index + 1}`}
                placeholder={placeholder}
                value={line}
                onChange={(event) =>
                  onChange(
                    lines.map((current, at) =>
                      at === index ? event.target.value : current
                    )
                  )
                }
              />
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove line ${index + 1}`}
                title="Remove line"
                onClick={() => onChange(lines.filter((_, at) => at !== index))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ol>
      )}
      <div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange([...lines, ""])}
        >
          <Plus />
          {addLabel}
        </Button>
      </div>
      {error && <FieldError>{error}</FieldError>}
    </FieldSet>
  )
}
