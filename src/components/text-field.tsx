import type { ChangeEvent, ComponentProps, ReactNode } from "react"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"
import { Textarea } from "@/components/ui/textarea"

/** A field label with the red star of a required field (ReUI c-field-1). */
export function FieldTitle({
  required,
  children,
}: {
  required?: boolean
  children: ReactNode
}) {
  return (
    <>
      {children}
      {required && (
        <>
          {" "}
          <span className="text-destructive">*</span>
        </>
      )}
    </>
  )
}

/**
 * A labelled input (or textarea) with its description or error, after the
 * ReUI c-field-1 pattern. `start` and `end` put fixed text inside the input
 * (an input group), such as the parts of a file number around the number.
 */
export function TextField({
  id,
  label,
  required,
  error,
  description,
  multiline,
  start,
  end,
  className,
  ...props
}: {
  id: string
  label: string
  required?: boolean
  error?: string
  description?: ReactNode
  multiline?: boolean
  start?: ReactNode
  end?: ReactNode
} & ComponentProps<typeof Input> &
  Pick<ComponentProps<typeof Textarea>, "rows">) {
  const invalid = !!error
  // The error or description is read out with the input.
  const describedBy = error || description ? helpId(id) : undefined
  let control: ReactNode
  if (multiline) {
    control = (
      <Textarea
        id={id}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        aria-required={required}
        lang={props.lang}
        rows={props.rows}
        placeholder={props.placeholder}
        value={props.value}
        onChange={(event) =>
          props.onChange?.(event as unknown as ChangeEvent<HTMLInputElement>)
        }
      />
    )
  } else if (start || end) {
    control = (
      <InputGroup>
        {start && (
          <InputGroupAddon>
            <InputGroupText>{start}</InputGroupText>
          </InputGroupAddon>
        )}
        <InputGroupInput
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          aria-required={required}
          {...props}
        />
        {end && (
          <InputGroupAddon align="inline-end">
            <InputGroupText>{end}</InputGroupText>
          </InputGroupAddon>
        )}
      </InputGroup>
    )
  } else {
    control = (
      <Input
        id={id}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        aria-required={required}
        {...props}
      />
    )
  }

  return (
    <Field data-invalid={invalid || undefined} className={className}>
      <FieldLabel htmlFor={id}>
        <FieldTitle required={required}>{label}</FieldTitle>
      </FieldLabel>
      {control}
      <FieldHelp id={id} error={error} description={description} />
    </Field>
  )
}

/** The id of a field's error or description, for `aria-describedby`. */
export function helpId(id: string) {
  return `${id}-help`
}

/**
 * The error under a field, or else its description, with the id the field's
 * input points to with `aria-describedby` (see `helpId`).
 */
export function FieldHelp({
  id,
  error,
  description,
}: {
  id: string
  error?: string
  description?: ReactNode
}) {
  if (error) return <FieldError id={helpId(id)}>{error}</FieldError>
  if (!description) return null
  return <FieldDescription id={helpId(id)}>{description}</FieldDescription>
}
