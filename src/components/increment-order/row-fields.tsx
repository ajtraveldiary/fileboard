import { CircleAlert, TriangleAlert } from "lucide-react"

import { NumberInput } from "@/components/number-input"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import { SelectField } from "@/components/select-field"
import { SuggestField, type Suggestion } from "@/components/suggest-field"
import {
  FieldHelp,
  FieldTitle,
  helpId,
  TextField,
} from "@/components/text-field"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { formatDate } from "@/lib/dates"
import type {
  BilingualText,
  DocumentLanguage,
  Employee,
  Gender,
} from "@/lib/db"
import { displayText, genders, normalizePen } from "@/lib/employees"
import { incrementBars } from "@/lib/increment"
import {
  additionalIncrementDates,
  caseNotes,
  citesBasisOrder,
  countedFromOptions,
  incrementKindOptions,
  isAbovePartTimeMax,
  isAdditional,
  leaveOnDueOptions,
  pickedEmployee,
  rowFigures,
  type IncrementRowForm,
  type RowErrors,
} from "@/lib/increment-order"
import { formatRupees, getScale, getScales, scaleLabel } from "@/lib/pay-scales"

const scaleItems = getScales().map((scale) => ({
  value: scale.code,
  label: scaleLabel(scale),
}))

const languageName: Record<DocumentLanguage, string> = {
  en: "English",
  ml: "Malayalam",
}

type SetRow = <K extends keyof IncrementRowForm>(
  key: K,
  value: IncrementRowForm[K]
) => void

/**
 * English and Malayalam inputs; the order's language is the required one.
 * With `suggestions`, each is a type-or-pick box.
 */
function BilingualRowField({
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
  value,
  error,
  onChange,
}: {
  value: Gender | ""
  error?: string
  onChange: (value: Gender) => void
}) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel id="row-gender-label">
        <FieldTitle required>Gender</FieldTitle>
      </FieldLabel>
      <RadioGroup
        aria-labelledby="row-gender-label"
        value={value}
        onValueChange={(next) => onChange(next as Gender)}
        className="flex h-8 items-center gap-6"
      >
        {genders.map((gender) => {
          const id = `row-gender-${gender.value}`
          return (
            <div key={gender.value} className="flex items-center gap-2">
              <RadioGroupItem
                id={id}
                value={gender.value}
                aria-invalid={!!error}
              />
              <Label htmlFor={id} className="font-normal">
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

/** The worked-out increment, live as the clerk types. */
function FiguresPanel({ row }: { row: IncrementRowForm }) {
  const figures = rowFigures(row)
  const { calculation } = figures

  if (calculation === null) {
    return (
      <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
        {isAdditional(row)
          ? "Enter the scale, present pay, last annual increment, the date service began and the years of service to work out the new pay."
          : row.countedFrom === "higherGrade"
            ? "Enter the grade scale, the pay fixed in it, the date of the higher grade and the last increment in the lower scale to work out the new pay."
            : "Enter the scale, present pay and last increment to work out the new pay."}
      </p>
    )
  }
  if (!calculation.ok) {
    return (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertTitle>No increment worked out</AlertTitle>
        <AlertDescription>{calculation.message}</AlertDescription>
      </Alert>
    )
  }

  const notes = [...calculation.notes, ...caseNotes(row)]
  const rows: [string, string][] = [
    [
      "New basic pay",
      figures.newPay === null ? "—" : `Rs ${formatRupees(figures.newPay)}`,
    ],
    [
      "Date of increment",
      figures.effectiveFrom ? formatDate(figures.effectiveFrom) : "—",
    ],
    [
      calculation.kind === "additional"
        ? "Next annual increment"
        : "Next increment due",
      figures.nextDueFrom ? formatDate(figures.nextDueFrom) : "None",
    ],
  ]

  return (
    <div className="grid gap-3 rounded-lg border bg-muted/40 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          variant={calculation.kind === "regular" ? "secondary" : "info-light"}
        >
          {calculation.kind === "regular"
            ? "Regular increment"
            : calculation.kind === "additional"
              ? `Additional increment, ${row.serviceYears} years`
              : `Stagnation increment ${calculation.stagnationNumber} of ${calculation.maxStagnation}`}
        </Badge>
        {figures.overridden && (
          <Badge variant="warning-light">Changed by you</Badge>
        )}
      </div>
      <dl className="grid gap-3 sm:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {notes.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** The body of the dialog that edits one employee of the order. */
export function RowFields({
  form,
  set,
  errors,
  language,
  employees,
  taken,
}: {
  form: IncrementRowForm
  set: SetRow
  errors: RowErrors
  language: DocumentLanguage
  /** The employee list, to pick from by PEN or name. */
  employees: Employee[]
  /** Ids of employees already in the order's other rows. */
  taken: Set<string>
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
  const linked = employees.find((employee) => employee.id === form.employeeId)
  const pen = normalizePen(form.pen)
  const inList =
    linked !== undefined || employees.some((employee) => employee.pen === pen)

  function pick(employee: Employee) {
    const next = pickedEmployee(form, employee)
    for (const key of Object.keys(next) as (keyof IncrementRowForm)[]) {
      set(key, next[key])
    }
  }

  const countedFrom =
    countedFromOptions.find((option) => option.value === form.countedFrom) ??
    countedFromOptions[0]
  const partTime = Boolean(getScale(form.scaleCode)?.partTime)
  const additional = isAdditional(form)
  const higherGrade = !additional && form.countedFrom === "higherGrade"
  const yearItems = additionalIncrementDates(form.serviceFrom)
  const serviceYearItems = (
    yearItems.length > 0
      ? yearItems.map(([years, date]) => [years, ` (from ${formatDate(date)})`])
      : [8, 15, 22, 27].map((years) => [years, ""])
  ).map(([years, from]) => ({
    value: String(years),
    label: `${years} years${from}`,
  }))

  const worked = rowFigures({
    ...form,
    newPayOverride: "",
    effectiveFromOverride: "",
    nextDueOverride: "",
  })

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <SuggestField
          id="row-pen"
          label="PEN"
          required
          inputMode="numeric"
          placeholder="123456"
          value={form.pen}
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
          value={form.gender}
          error={errors.gender}
          onChange={(value) => set("gender", value)}
        />
        <BilingualRowField
          id="row-name"
          label="Name"
          value={form.name}
          error={errors.name}
          language={language}
          placeholder={{ en: "Name in English", ml: "പേര് മലയാളത്തിൽ" }}
          onChange={(value) => set("name", value)}
          suggestions={pickable.length > 0 ? nameSuggestions : undefined}
          onPick={pick}
        />
        <BilingualRowField
          id="row-designation"
          label="Designation"
          value={form.designation}
          error={errors.designation}
          language={language}
          placeholder={{
            en: "Designation in English",
            ml: "തസ്തിക മലയാളത്തിൽ",
          }}
          onChange={(value) => set("designation", value)}
        />
        {!inList && (
          <Field orientation="horizontal" className="sm:col-span-2">
            <Checkbox
              id="row-add-to-list"
              checked={form.addToList}
              onCheckedChange={(checked) => set("addToList", checked === true)}
            />
            <FieldContent>
              <FieldLabel htmlFor="row-add-to-list" className="font-normal">
                Add to the employee list
              </FieldLabel>
              <FieldDescription>
                When the order is saved, so you can pick them in later orders.
              </FieldDescription>
            </FieldContent>
          </Field>
        )}
      </div>

      <FieldSet className="gap-3">
        <FieldLegend variant="label">Pay</FieldLegend>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            id="row-scale"
            label="Scale of pay"
            required
            items={scaleItems}
            placeholder="Pick the scale"
            value={form.scaleCode}
            error={errors.scaleCode}
            onValueChange={(value) => set("scaleCode", value)}
          />
          <Field data-invalid={errors.presentPay ? true : undefined}>
            <FieldLabel htmlFor="row-pay">
              <FieldTitle required>Present basic pay (Rs)</FieldTitle>
            </FieldLabel>
            <NumberInput
              id="row-pay"
              step={100}
              placeholder="31,100"
              value={form.presentPay}
              invalid={!!errors.presentPay}
              aria-describedby={
                errors.presentPay ? helpId("row-pay") : undefined
              }
              onValueChange={(value) => set("presentPay", value)}
            />
            <FieldHelp id="row-pay" error={errors.presentPay} />
          </Field>
          {isAbovePartTimeMax(form) && (
            <Field
              data-invalid={errors.additionalAboveMax ? true : undefined}
              className="sm:col-span-2"
            >
              <FieldLabel htmlFor="row-additional-above-max">
                Additional increments in the pay above the maximum
              </FieldLabel>
              <NumberInput
                id="row-additional-above-max"
                max={4}
                placeholder="0"
                value={form.additionalAboveMax}
                invalid={!!errors.additionalAboveMax}
                aria-describedby={helpId("row-additional-above-max")}
                onValueChange={(value) => set("additionalAboveMax", value)}
              />
              <FieldHelp
                id="row-additional-above-max"
                error={errors.additionalAboveMax}
                description="How many of the increments above the maximum were additional increments (8, 15, 22, 27 years). They are not counted among the 3 stagnation increments."
              />
            </Field>
          )}
          {partTime && (
            <SelectField
              id="row-kind"
              label="Increment"
              className="sm:col-span-2"
              triggerClassName="w-full sm:w-80"
              items={incrementKindOptions}
              description="Part-time contingent staff get one additional increment on completing 8, 15, 22 and 27 years of qualifying service (para 32(4), 11th Pay Revision)."
              value={form.kind}
              onValueChange={(value) => value && set("kind", value)}
            />
          )}
          {additional && (
            <>
              <TextField
                id="row-service-from"
                label="Qualifying service from"
                required
                type="date"
                value={form.serviceFrom}
                error={errors.serviceFrom}
                onChange={(event) => set("serviceFrom", event.target.value)}
              />
              <SelectField
                id="row-service-years"
                label="Years of qualifying service"
                required
                items={serviceYearItems}
                placeholder="Pick the years"
                value={form.serviceYears}
                error={errors.serviceYears}
                onValueChange={(value) => set("serviceYears", value)}
              />
            </>
          )}
          {!additional && (
            <SelectField
              id="row-counted-from"
              label="Year counted from"
              items={countedFromOptions}
              value={form.countedFrom}
              onValueChange={(value) => {
                if (!value) return
                set("countedFrom", value)
                if (!citesBasisOrder(value)) set("basisOrder", "")
                if (value !== "higherGrade") {
                  set("higherGradeDate", "")
                  set("higherGradeOneYear", false)
                }
              }}
            />
          )}
          {higherGrade && (
            <TextField
              id="row-higher-grade-date"
              label="Date of higher grade"
              required
              type="date"
              value={form.higherGradeDate}
              error={errors.higherGradeDate}
              onChange={(event) => set("higherGradeDate", event.target.value)}
            />
          )}
          {!(higherGrade && form.higherGradeOneYear) && (
            <TextField
              id="row-last-increment"
              label={
                additional ? "Last annual increment" : countedFrom.dateLabel
              }
              required
              type="date"
              description={
                additional
                  ? "The additional increment does not change it; the next annual increment counts from it."
                  : higherGrade
                    ? "The next increment in the grade scale falls on the date it would have in the lower scale."
                    : undefined
              }
              value={form.lastIncrementDate}
              error={errors.lastIncrementDate}
              onChange={(event) => set("lastIncrementDate", event.target.value)}
            />
          )}
          {higherGrade && (
            <Field orientation="horizontal" className="sm:col-span-2">
              <Checkbox
                id="row-higher-grade-one-year"
                checked={form.higherGradeOneYear}
                onCheckedChange={(checked) =>
                  set("higherGradeOneYear", checked === true)
                }
              />
              <FieldContent>
                <FieldLabel
                  htmlFor="row-higher-grade-one-year"
                  className="font-normal"
                >
                  Fixation gave more than two increments
                </FieldLabel>
                <FieldDescription>
                  The next increment then comes one year after the higher grade
                  (Annexure VI para 14, 11th Pay Revision).
                </FieldDescription>
              </FieldContent>
            </Field>
          )}
          {!additional && citesBasisOrder(form.countedFrom) && (
            <TextField
              id="row-basis-order"
              label={
                higherGrade
                  ? "Order sanctioning the higher grade"
                  : "Order that fixed the pay"
              }
              className="sm:col-span-2"
              lang={language}
              autoComplete="off"
              placeholder={
                language === "ml"
                  ? "നടപടിക്രമം നം. … തീയതി …"
                  : "Proceedings No. A1-123/2026 dated 02.03.2026"
              }
              description="Optional. Printed in the Read list of the order."
              value={form.basisOrder}
              onChange={(event) => set("basisOrder", event.target.value)}
            />
          )}
          <Field data-invalid={errors.nonQualifyingDays ? true : undefined}>
            <FieldLabel htmlFor="row-days">Non-qualifying days</FieldLabel>
            <NumberInput
              id="row-days"
              placeholder="0"
              value={form.nonQualifyingDays}
              invalid={!!errors.nonQualifyingDays}
              aria-describedby={helpId("row-days")}
              onValueChange={(value) => set("nonQualifyingDays", value)}
            />
            <FieldHelp
              id="row-days"
              error={errors.nonQualifyingDays}
              description={
                additional
                  ? "Days in the whole service since it began that do not count, such as LWA without a medical certificate. They put the date back day for day."
                  : "Days that do not count: LWA taken without a medical certificate (Rule 33(b), Part I KSR). Other leave counts."
              }
            />
          </Field>
          <SelectField
            id="row-leave"
            label="On the date of increment"
            items={leaveOnDueOptions}
            description="Leave with leave salary: earned, half pay, commuted or maternity leave."
            value={form.leave}
            onValueChange={(value) => value && set("leave", value)}
          />
          <SelectField
            id="row-bar"
            label="Anything barring the increment"
            className="sm:col-span-2"
            triggerClassName="w-full sm:w-80"
            items={incrementBars}
            value={form.bar}
            error={errors.bar}
            onValueChange={(value) => {
              if (!value) return
              set("bar", value)
              if (value === "none") set("barCleared", false)
            }}
          >
            {form.bar !== "none" && (
              <Alert variant="warning" className="mt-1">
                <TriangleAlert />
                <AlertTitle>Needs your decision</AlertTitle>
                <AlertDescription className="grid gap-2">
                  <span>
                    Check the case before sanctioning. The order is made only
                    after you allow it.
                  </span>
                  <Label className="font-normal text-foreground">
                    <Checkbox
                      checked={form.barCleared}
                      onCheckedChange={(checked) =>
                        set("barCleared", checked === true)
                      }
                    />
                    Increment allowed: I have checked this case
                  </Label>
                </AlertDescription>
              </Alert>
            )}
          </SelectField>
        </div>
      </FieldSet>

      <FiguresPanel row={form} />

      <FieldSet className="gap-3">
        <FieldLegend variant="label">Change the worked-out figures</FieldLegend>
        <FieldDescription className="-mt-2">
          Optional. Leave blank to use the figures above, such as for a
          re-fixation or a date the engine cannot know.
        </FieldDescription>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field data-invalid={errors.newPayOverride ? true : undefined}>
            <FieldLabel htmlFor="row-new-pay">New basic pay (Rs)</FieldLabel>
            <NumberInput
              id="row-new-pay"
              step={100}
              placeholder={
                worked.newPay === null ? "" : formatRupees(worked.newPay)
              }
              value={form.newPayOverride}
              invalid={!!errors.newPayOverride}
              aria-describedby={
                errors.newPayOverride ? helpId("row-new-pay") : undefined
              }
              onValueChange={(value) => set("newPayOverride", value)}
            />
            <FieldHelp id="row-new-pay" error={errors.newPayOverride} />
          </Field>
          <TextField
            id="row-effective-from"
            label="Date of increment"
            type="date"
            value={form.effectiveFromOverride}
            error={errors.effectiveFromOverride}
            onChange={(event) =>
              set("effectiveFromOverride", event.target.value)
            }
          />
          <TextField
            id="row-next-due"
            label={additional ? "Next annual increment" : "Next increment due"}
            type="date"
            value={form.nextDueOverride}
            error={errors.nextDueOverride}
            onChange={(event) => set("nextDueOverride", event.target.value)}
          />
        </div>
      </FieldSet>
    </>
  )
}
