import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { proceedingsPresets } from "@/lib/document-types"

const items = proceedingsPresets.map((type) => ({
  value: type.id,
  label: type.title,
}))

/**
 * The preset of the proceedings builder: picking one fills the order with
 * that kind of proceeding. Presets not built yet show as coming soon.
 */
export function PresetField({
  value,
  onChange,
}: {
  value: string
  onChange: (presetId: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor="order-preset">Preset</FieldLabel>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => next && onChange(next)}
      >
        <SelectTrigger
          id="order-preset"
          className="w-full sm:max-w-sm"
          aria-describedby="order-preset-help"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          <SelectGroup>
            {proceedingsPresets.map((type) => (
              <SelectItem
                key={type.id}
                value={type.id}
                disabled={!type.available}
              >
                {type.title}
                {!type.available && (
                  <span className="text-xs text-muted-foreground">
                    Coming soon
                  </span>
                )}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <FieldDescription id="order-preset-help">
        The kind of order. Another preset changes the subject, Read and the
        sections below; the office, officer, number, date, To and Copy to stay.
      </FieldDescription>
    </Field>
  )
}
