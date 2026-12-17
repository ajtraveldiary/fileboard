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
  let control: ReactNode
  if (multiline) {
    control = (
      <Textarea
        id={id}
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
      {error ? (
        <FieldError>{error}</FieldError>
      ) : (
        description && <FieldDescription>{description}</FieldDescription>
      )}
    </Field>
  )
}
