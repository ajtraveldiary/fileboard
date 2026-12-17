import type { ComponentProps, ReactNode } from "react"

import { FieldTitle } from "@/components/text-field"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export interface SelectOption<T extends string = string> {
  value: T
  label: string
}

/**
 * The dropdown of the ReUI c-select-1 pattern. The placeholder is the first
 * option (value null), so picking it clears the value to "".
 */
export function SelectControl<T extends string>({
  id,
  items,
  value,
  placeholder,
  invalid,
  onValueChange,
  className,
  ...trigger
}: {
  id?: string
  items: readonly SelectOption<T>[]
  value: T | ""
  placeholder?: string
  invalid?: boolean
  onValueChange: (value: T | "") => void
} & Pick<
  ComponentProps<typeof SelectTrigger>,
  "size" | "className" | "aria-label"
>) {
  const options: { value: T | null; label: string }[] = placeholder
    ? [{ value: null, label: placeholder }, ...items]
    : [...items]
  return (
    <Select
      items={options}
      value={value || null}
      onValueChange={(next) => onValueChange(next ?? "")}
    >
      <SelectTrigger
        id={id}
        className={className ?? "w-full"}
        aria-invalid={invalid}
        {...trigger}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        <SelectGroup>
          {options.map((item) => (
            <SelectItem key={item.value ?? ""} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

/** A labelled dropdown with its description or error (ReUI c-select-1). */
export function SelectField<T extends string>({
  id,
  label,
  required,
  error,
  description,
  className,
  triggerClassName,
  children,
  ...control
}: {
  id: string
  label: string
  required?: boolean
  error?: string
  description?: ReactNode
  className?: string
  triggerClassName?: string
  /** Shown under the dropdown, before the error. */
  children?: ReactNode
} & Omit<ComponentProps<typeof SelectControl<T>>, "className" | "invalid">) {
  return (
    <Field data-invalid={error ? true : undefined} className={className}>
      <FieldLabel htmlFor={id}>
        <FieldTitle required={required}>{label}</FieldTitle>
      </FieldLabel>
      <SelectControl
        id={id}
        invalid={!!error}
        className={triggerClassName}
        {...control}
      />
      {children}
      {error ? (
        <FieldError>{error}</FieldError>
      ) : (
        description && <FieldDescription>{description}</FieldDescription>
      )}
    </Field>
  )
}
