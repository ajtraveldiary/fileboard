import { SuggestField, type Suggestion } from "@/components/suggest-field"
import { FieldTitle, TextField } from "@/components/text-field"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import type {
  BilingualText,
  DocumentLanguage,
  Employee,
  Gender,
} from "@/lib/db"
import {
  displayText,
  documentEmployee,
  genders,
  normalizePen,
  type DocumentEmployee,
  type DocumentEmployeeErrors,
} from "@/lib/employees"
import { languageName } from "@/lib/proceedings"

type SetEmployee = <K extends keyof DocumentEmployee>(
  key: K,
  value: DocumentEmployee[K]
) => void

/**
 * English and Malayalam inputs; the document's language is the required one.
 * With `suggestions`, each is a type-or-pick box.
 */
function BilingualField({
  id,
  label,
  value,
  error,
  language,
  placeholder,
  onChange,
  suggestions,
  onPick,
}: {
  id: string
  label: string
  value: BilingualText
  error?: string
  language: DocumentLanguage
  placeholder: BilingualText
  onChange: (value: BilingualText) => void
  suggestions?: (lang: DocumentLanguage) => Suggestion<Employee>[]
  onPick?: (employee: Employee) => void
}) {
  return (["en", "ml"] as const).map((lang) => {
    const shared = {
      id: `${id}-${lang}`,
      label: `${label} in ${languageName[lang]}`,
      required: lang === language,
      lang,
      placeholder: placeholder[lang],
      error: lang === language ? error : undefined,
      className: lang === "en" ? "sm:col-start-1" : undefined,
    }
    if (suggestions) {
      return (
        <SuggestField
          key={lang}
          {...shared}
          value={value[lang]}
          suggestions={suggestions(lang)}
          onPick={onPick}
          onValueChange={(text) => onChange({ ...value, [lang]: text })}
        />
      )
    }
    return (
      <TextField
        key={lang}
        {...shared}
        value={value[lang]}
        onChange={(event) => onChange({ ...value, [lang]: event.target.value })}
      />
    )
  })
}

function GenderField({
  id,
  value,
  error,
  onChange,
}: {
  id: string
  value: Gender | ""
  error?: string
  onChange: (value: Gender) => void
}) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel id={`${id}-label`}>
        <FieldTitle required>Gender</FieldTitle>
      </FieldLabel>
      <RadioGroup
        aria-labelledby={`${id}-label`}
        value={value}
        onValueChange={(next) => onChange(next as Gender)}
        className="flex h-8 items-center gap-6"
      >
        {genders.map((gender) => {
          const itemId = `${id}-${gender.value}`
          return (
            <div key={gender.value} className="flex items-center gap-2">
              <RadioGroupItem
                id={itemId}
                value={gender.value}
                aria-invalid={!!error}
              />
              <Label htmlFor={itemId} className="font-normal">
                {gender.label}
                <span className="text-muted-foreground">({gender.title})</span>
              </Label>
            </div>
          )
        })}
      </RadioGroup>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}

/**
 * Who a document names: PEN, gender, name and designation in both languages,
 * and a tick to add a typed-in employee to the employee list. Typing a PEN or
 * name offers the saved employees not yet in the document; picking one fills
 * the fields.
 */
export function EmployeeFields({
  idPrefix = "employee",
  value,
  set,
  errors,
  language,
  employees,
  taken,
  onPick,
  documentName = "order",
}: {
  /** Starts the inputs' ids, which must be unique on the page. */
  idPrefix?: string
  value: DocumentEmployee
  set: SetEmployee
  errors: DocumentEmployeeErrors
  language: DocumentLanguage
  /** The employee list, to pick from by PEN or name. */
  employees: Employee[]
  /** Ids of employees already in the document, not offered. */
  taken: Set<string>
  /**
   * Fills the document from a saved employee picked by PEN or name; without
   * it only these fields are filled.
   */
  onPick?: (employee: Employee) => void
  /** What the document is called in the add-to-list hint. */
  documentName?: string
}) {
  const pickable = employees.filter((employee) => !taken.has(employee.id))
  const penSuggestions: Suggestion<Employee>[] = pickable.map((employee) => ({
    key: employee.id,
    text: employee.pen,
    detail: displayText(employee.name),
    value: employee,
  }))
  const nameSuggestions = (lang: DocumentLanguage): Suggestion<Employee>[] =>
    pickable
      .filter((employee) => employee.name[lang].trim())
      .map((employee) => ({
        key: employee.id,
        text: employee.name[lang],
        detail: employee.pen,
        value: employee,
      }))
  const linked = employees.find((employee) => employee.id === value.employeeId)
  const pen = normalizePen(value.pen)
  const inList =
    linked !== undefined || employees.some((employee) => employee.pen === pen)

  function pick(employee: Employee) {
    if (onPick) {
      onPick(employee)
      return
    }
    const next = documentEmployee(employee)
    for (const key of Object.keys(next) as (keyof DocumentEmployee)[]) {
      set(key, next[key])
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SuggestField
        id={`${idPrefix}-pen`}
        label="PEN"
        required
        inputMode="numeric"
        placeholder="123456"
        value={value.pen}
        error={errors.pen}
        suggestions={penSuggestions}
        onPick={pick}
        onValueChange={(text) => {
          set("pen", text)
          // A new PEN is someone else: no longer the employee picked.
          if (linked && linked.pen !== normalizePen(text)) {
            set("employeeId", "")
          }
        }}
      />
      <GenderField
        id={`${idPrefix}-gender`}
        value={value.gender}
        error={errors.gender}
        onChange={(gender) => set("gender", gender)}
      />
      <BilingualField
        id={`${idPrefix}-name`}
        label="Name"
        value={value.name}
        error={errors.name}
        language={language}
        placeholder={{ en: "Name in English", ml: "പേര് മലയാളത്തിൽ" }}
        onChange={(name) => set("name", name)}
        suggestions={pickable.length > 0 ? nameSuggestions : undefined}
        onPick={pick}
      />
      <BilingualField
        id={`${idPrefix}-designation`}
        label="Designation"
        value={value.designation}
        error={errors.designation}
        language={language}
        placeholder={{
          en: "Designation in English",
          ml: "തസ്തിക മലയാളത്തിൽ",
        }}
        onChange={(designation) => set("designation", designation)}
      />
      {!inList && (
        <Field orientation="horizontal" className="sm:col-span-2">
          <Checkbox
            id={`${idPrefix}-add-to-list`}
            checked={value.addToList}
            onCheckedChange={(checked) => set("addToList", checked === true)}
          />
          <FieldContent>
            <FieldLabel
              htmlFor={`${idPrefix}-add-to-list`}
              className="font-normal"
            >
              Add to the employee list
            </FieldLabel>
            <FieldDescription>
              When the {documentName} is saved, so you can pick them in later{" "}
              {documentName}s.
            </FieldDescription>
          </FieldContent>
        </Field>
      )}
    </div>
  )
}
