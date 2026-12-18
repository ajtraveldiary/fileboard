import { useRef, type ReactNode } from "react"

import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@/components/reui/autocomplete"
import { FieldHelp, FieldTitle, helpId } from "@/components/text-field"
import { Field, FieldLabel } from "@/components/ui/field"

/** A saved entry offered under a type-or-pick box. */
export interface Suggestion<T> {
  /** Unique among the suggestions. */
  key: string
  /** What goes into the box when it is picked, and what typing matches. */
  text: string
  /** A muted second part, such as an officer's designation. */
  detail?: string
  /** What `onPick` receives. */
  value: T
}

/**
 * A box that takes any text and offers matching saved entries under it as
 * you type (or all of them from its arrow). Picking one calls `onPick`, which
 * can fill other fields too; without `onPick` the entry's text is put in.
 */
export function SuggestInput<T>({
  id,
  value,
  onValueChange,
  suggestions,
  onPick,
  invalid,
  required,
  lang,
  placeholder,
  inputMode,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
}: {
  id?: string
  value: string
  onValueChange: (text: string) => void
  suggestions: readonly Suggestion<T>[]
  onPick?: (value: T) => void
  invalid?: boolean
  required?: boolean
  lang?: string
  placeholder?: string
  inputMode?: "text" | "numeric"
  "aria-label"?: string
  "aria-describedby"?: string
}) {
  // The entry under the pointer or keyboard, so a pick of one of two
  // entries with the same text gets the right one.
  const highlighted = useRef<Suggestion<T> | undefined>(undefined)

  return (
    <Autocomplete
      items={suggestions}
      value={value}
      itemToStringValue={(item) => item.text}
      onItemHighlighted={(item) => {
        highlighted.current = item
      }}
      onValueChange={(text, details) => {
        if (details.reason === "item-press" && onPick) {
          const picked =
            highlighted.current?.text === text
              ? highlighted.current
              : suggestions.find((item) => item.text === text)
          if (picked) {
            onPick(picked.value)
            return
          }
        }
        onValueChange(text)
      }}
    >
      <AutocompleteInput
        id={id}
        lang={lang}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-required={required}
        autoComplete="off"
        showTrigger={suggestions.length > 0}
        className={suggestions.length > 0 ? "pe-8" : undefined}
      />
      <AutocompleteContent>
        <AutocompleteList>
          {(item: Suggestion<T>) => (
            <AutocompleteItem key={item.key} value={item}>
              <span lang={lang} className="truncate">
                {item.text}
              </span>
              {item.detail && (
                <span className="ms-auto truncate ps-3 text-muted-foreground">
                  {item.detail}
                </span>
              )}
            </AutocompleteItem>
          )}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  )
}

/** A labelled type-or-pick box with its description or error. */
export function SuggestField<T>({
  id,
  label,
  required,
  error,
  description,
  className,
  ...input
}: {
  id: string
  label: string
  required?: boolean
  error?: string
  description?: ReactNode
  className?: string
} & Omit<Parameters<typeof SuggestInput<T>>[0], "id" | "invalid">) {
  return (
    <Field data-invalid={error ? true : undefined} className={className}>
      <FieldLabel htmlFor={id}>
        <FieldTitle required={required}>{label}</FieldTitle>
      </FieldLabel>
      <SuggestInput
        id={id}
        invalid={!!error}
        required={required}
        aria-describedby={error || description ? helpId(id) : undefined}
        {...input}
      />
      <FieldHelp id={id} error={error} description={description} />
    </Field>
  )
}
