import type { ReactNode } from "react"

import { LinesField } from "@/components/lines-field"
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
import { SuggestField, type Suggestion } from "@/components/suggest-field"
import { TextField } from "@/components/text-field"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import type {
  BilingualText,
  DocumentLanguage,
  Office,
  OfficeProfile,
  Officer,
} from "@/lib/db"
import { formatFileNumber } from "@/lib/office-profile"
import {
  isNewOffice,
  isNewOfficer,
  orderFileNumber,
  pickedOffice,
  pickedOfficer,
  profileCopyTo,
  suggestedTo,
  typedOfficeName,
  usesFileYear,
  type ProceedingsErrors,
  type ProceedingsForm,
} from "@/lib/proceedings"

const languages: { value: DocumentLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "ml", label: "Malayalam" },
]

/**
 * The office's file number pattern around the number, with the year filled
 * in: shown inside the file number input. Undefined when there is no pattern
 * or it is too long to sit beside the input.
 */
function fileNumberParts(form: ProceedingsForm) {
  const pattern = form.office.fileNumberPattern
  const at = pattern ? pattern.indexOf("{no}") : -1
  // A pattern with {no} twice prints the number twice: keep it as text.
  if (!pattern || at < 0 || pattern.includes("{no}", at + 4)) return undefined
  const year = Number(form.fileYear) || new Date().getFullYear()
  const start = formatFileNumber(pattern.slice(0, at), { no: "", year })
  const end = formatFileNumber(pattern.slice(at + 4), { no: "", year })
  if (start.length + end.length > 20) return undefined
  return { start: start || undefined, end: end || undefined }
}

/** Text in `lang`, else in the other language, for a dropdown entry. */
function inLanguage(text: BilingualText, lang: DocumentLanguage) {
  return text[lang].trim() || text.en.trim() || text.ml.trim()
}

const withText = (text: BilingualText, lang: DocumentLanguage, value: string) =>
  ({ ...text, [lang]: value }) as BilingualText

/** "Save … to the office profile", off unless ticked. */
function ToProfileTick({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <Field orientation="horizontal">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(next === true)}
      />
      <FieldContent>
        <FieldLabel htmlFor={id} className="font-normal">
          {label}
        </FieldLabel>
        <FieldDescription>
          When the order is saved, so you can pick it in later orders.
        </FieldDescription>
      </FieldContent>
    </Field>
  )
}

/**
 * The Order section every proceeding starts with: the preset, language,
 * office, officer, file number, date, subject, Read, To and Copy to.
 */
export function ProceedingsDetails({
  form,
  patch,
  onLanguageChange,
  profile,
  errors,
  presetField,
  subjectHint,
}: {
  form: ProceedingsForm
  patch: (changes: Partial<ProceedingsForm>) => void
  onLanguageChange: (language: DocumentLanguage) => void
  profile: OfficeProfile | null
  errors: ProceedingsErrors
  /** The proceedings builder's Preset picker, first in the section. */
  presetField?: ReactNode
  /** Under the subject: how the preset fills it in, if it does. */
  subjectHint?: string
}) {
  const lang = form.language
  const { office, officer } = form

  const officeSuggestions: Suggestion<Office>[] = (profile?.offices ?? []).map(
    (item) => ({
      key: item.id,
      text: inLanguage(item.name, lang),
      detail: inLanguage(item.place, lang),
      value: item,
    })
  )
  const officerSuggestions: Suggestion<Officer>[] = (
    profile?.officers ?? []
  ).map((item) => ({
    key: item.id,
    text: inLanguage(item.name, lang),
    detail: inLanguage(item.designation, lang),
    value: item,
  }))
  const designationSuggestions: Suggestion<string>[] = [
    ...new Set(
      (profile?.officers ?? [])
        .map((item) => item.designation[lang].trim())
        .filter(Boolean)
    ),
  ].map((text) => ({ key: text, text, value: text }))

  const hasPattern = office.fileNumberPattern !== ""
  const fileNumber = orderFileNumber(form)
  const fileNumberAround = fileNumberParts(form)
  const nothingSaved =
    officeSuggestions.length === 0 && officerSuggestions.length === 0

  return (
    <Frame>
      <FrameHeader>
        <FrameTitle role="heading" aria-level={2}>
          Order
        </FrameTitle>
        <FrameDescription>
          {nothingSaved
            ? "Type the office and the officer who signs. Add them in Office profile to pick them next time."
            : "Type the office and officer, or pick them from the office profile. Changes here are for this order only."}
        </FrameDescription>
      </FrameHeader>
      <FramePanel>
        <FieldGroup>
          {presetField}
          <Field>
            <FieldLabel id="order-language-label">Language</FieldLabel>
            <RadioGroup
              aria-labelledby="order-language-label"
              value={form.language}
              onValueChange={(value) =>
                onLanguageChange(value as DocumentLanguage)
              }
              className="flex h-8 items-center gap-6"
            >
              {languages.map((language) => {
                const id = `order-language-${language.value}`
                return (
                  <div key={language.value} className="flex items-center gap-2">
                    <RadioGroupItem id={id} value={language.value} />
                    <Label htmlFor={id} className="font-normal">
                      {language.label}
                    </Label>
                  </div>
                )
              })}
            </RadioGroup>
          </Field>

          <FieldSet className="gap-4">
            <FieldLegend variant="label" className="mb-0">
              Issued from
            </FieldLegend>
            <div className="grid gap-4 sm:grid-cols-2">
              <SuggestField
                id="order-office-name"
                label="Office name"
                required
                lang={lang}
                placeholder={
                  lang === "ml"
                    ? "ജില്ലാ മെഡിക്കൽ ഓഫീസ്"
                    : "District Medical Office"
                }
                value={office.name[lang]}
                error={errors.officeName}
                suggestions={officeSuggestions}
                onPick={(picked) => patch(pickedOffice(picked))}
                onValueChange={(text) =>
                  patch(typedOfficeName(form, profile, text))
                }
              />
              <TextField
                id="order-office-place"
                label="Place"
                required
                lang={lang}
                autoComplete="off"
                placeholder={lang === "ml" ? "കണ്ണൂർ" : "Kannur"}
                value={office.place[lang]}
                error={errors.officePlace}
                onChange={(event) =>
                  patch({
                    office: {
                      ...office,
                      place: withText(office.place, lang, event.target.value),
                    },
                  })
                }
              />
            </div>
            {isNewOffice(form, profile) && (
              <ToProfileTick
                id="order-office-to-profile"
                label="Save this office to the office profile"
                checked={form.officeToProfile}
                onCheckedChange={(checked) =>
                  patch({ officeToProfile: checked })
                }
              />
            )}
          </FieldSet>

          <FieldSet className="gap-4">
            <FieldLegend variant="label" className="mb-0">
              Signed by
            </FieldLegend>
            <div className="grid gap-4 sm:grid-cols-2">
              <SuggestField
                id="order-officer-name"
                label="Officer's name"
                required
                lang={lang}
                value={officer.name[lang]}
                error={errors.officerName}
                suggestions={officerSuggestions}
                onPick={(picked) => patch(pickedOfficer(picked))}
                onValueChange={(text) =>
                  patch({
                    officer: {
                      ...officer,
                      name: withText(officer.name, lang, text),
                    },
                  })
                }
              />
              <SuggestField
                id="order-officer-designation"
                label="Designation"
                required
                lang={lang}
                placeholder={
                  lang === "ml"
                    ? "ജില്ലാ മെഡിക്കൽ ഓഫീസർ"
                    : "District Medical Officer"
                }
                value={officer.designation[lang]}
                error={errors.officerDesignation}
                suggestions={designationSuggestions}
                onValueChange={(text) =>
                  patch({
                    officer: {
                      ...officer,
                      designation: withText(officer.designation, lang, text),
                    },
                  })
                }
              />
            </div>
            {isNewOfficer(form, profile) && (
              <ToProfileTick
                id="order-officer-to-profile"
                label="Save this officer to the office profile"
                checked={form.officerToProfile}
                onCheckedChange={(checked) =>
                  patch({ officerToProfile: checked })
                }
              />
            )}
          </FieldSet>

          <div
            className={
              usesFileYear(form)
                ? "grid gap-4 sm:grid-cols-[1fr_8rem_1fr]"
                : "grid gap-4 sm:grid-cols-2"
            }
          >
            <TextField
              id="order-file-no"
              label="File number"
              required
              autoComplete="off"
              placeholder={hasPattern ? "1234" : "A1-1234/2026/DMO"}
              start={fileNumberAround?.start}
              end={fileNumberAround?.end}
              value={form.fileNo}
              error={errors.fileNo}
              description={
                hasPattern && !fileNumberAround && fileNumber ? (
                  <>
                    Prints as{" "}
                    <span className="font-medium text-foreground tabular-nums">
                      {fileNumber}
                    </span>
                  </>
                ) : (
                  !hasPattern && "The whole number, as it should print."
                )
              }
              onChange={(event) => patch({ fileNo: event.target.value })}
            />
            {usesFileYear(form) && (
              <TextField
                id="order-file-year"
                label="Year"
                required
                inputMode="numeric"
                autoComplete="off"
                placeholder="2026"
                value={form.fileYear}
                error={errors.fileYear}
                onChange={(event) => patch({ fileYear: event.target.value })}
              />
            )}
            <TextField
              id="order-date"
              label="Date of order"
              required
              type="date"
              value={form.orderDate}
              error={errors.orderDate}
              onChange={(event) => patch({ orderDate: event.target.value })}
            />
          </div>

          <TextField
            id="order-subject"
            label="Subject"
            required
            lang={lang}
            multiline
            rows={2}
            description={subjectHint}
            value={form.subject}
            error={errors.subject}
            onChange={(event) => patch({ subject: event.target.value })}
          />

          <LinesField
            label="Read"
            description="Orders and papers the proceedings refer to."
            lang={lang}
            lines={form.references}
            onChange={(lines) => patch({ references: lines })}
            error={errors.references}
            placeholder={lang === "ml" ? "ഉത്തരവ് / കത്ത്" : "Order or letter"}
            addLabel="Add reference"
          />

          <LinesField
            label="To"
            required
            description="The main recipient of the order. Type a line, or pick a usual one."
            lang={lang}
            lines={form.to}
            onChange={(lines) => patch({ to: lines })}
            error={errors.to}
            placeholder={lang === "ml" ? "സ്വീകർത്താവ്" : "To"}
            suggestions={suggestedTo.map((line) => line[lang])}
            addLabel="Add recipient"
          />

          <LinesField
            label="Copy to"
            required
            description={
              profileCopyTo(profile, lang).length > 0
                ? "Type a line, or pick one saved in the office profile."
                : undefined
            }
            lang={lang}
            lines={form.copyTo}
            onChange={(lines) => patch({ copyTo: lines })}
            error={errors.copyTo}
            placeholder={lang === "ml" ? "പകർപ്പ്" : "Copy to"}
            suggestions={profileCopyTo(profile, lang)}
            addLabel="Add line"
          />
        </FieldGroup>
      </FramePanel>
    </Frame>
  )
}
