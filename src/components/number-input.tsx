import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from "@/components/reui/number-field"

/**
 * ReUI Number Field with − / + steppers for whole numbers (rupees, days).
 * Takes and gives the value as a string, the way the app's forms keep it:
 * "" when empty.
 */
export function NumberInput({
  id,
  value,
  onValueChange,
  placeholder,
  invalid,
  min = 0,
  max,
  step = 1,
  "aria-describedby": describedBy,
}: {
  id: string
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  invalid?: boolean
  min?: number
  max?: number
  step?: number
  /** The id of the field's error or description (see `helpId`). */
  "aria-describedby"?: string
}) {
  return (
    <NumberField
      id={id}
      value={value === "" ? null : Number(value)}
      onValueChange={(next) => onValueChange(next === null ? "" : String(next))}
      min={min}
      max={max}
      step={step}
      locale="en-IN"
      format={{ maximumFractionDigits: 0 }}
    >
      <NumberFieldGroup aria-invalid={invalid || undefined}>
        <NumberFieldDecrement aria-label="Decrease" />
        <NumberFieldInput
          placeholder={placeholder}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
        />
        <NumberFieldIncrement aria-label="Increase" />
      </NumberFieldGroup>
    </NumberField>
  )
}
