import { CircleAlert, TriangleAlert } from "lucide-react"

import { NumberInput } from "@/components/number-input"
import { TextField } from "@/components/record-table"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { formatDate } from "@/lib/dates"
import type { BilingualText, DocumentLanguage, Gender } from "@/lib/db"
import { genders } from "@/lib/employees"
import { incrementBars } from "@/lib/increment"
import {
  rowFigures,
  type IncrementRowForm,
  type RowErrors,
} from "@/lib/increment-order"
import { formatRupees, getScales } from "@/lib/pay-scales"

const scaleItems = getScales().map((scale) => ({
  value: scale.code,
  label: `${scale.code} · ${formatRupees(scale.min)} – ${formatRupees(scale.max)}`,
}))

const languageName: Record<DocumentLanguage, string> = {
  en: "English",
  ml: "Malayalam",
}

type SetRow = <K extends keyof IncrementRowForm>(
  key: K,
  value: IncrementRowForm[K]
) => void

/** English and Malayalam inputs; the order's language is the required one. */
function BilingualRowField({
  id,
  label,
  value,
  error,
  language,
  placeholder,
  onChange,
}: {
  id: string
  label: string
  value: BilingualText
  error?: string
  language: DocumentLanguage
  placeholder: BilingualText
  onChange: (value: BilingualText) => void
}) {
  return (["en", "ml"] as const).map((lang) => (
    <TextField
      key={lang}
      id={`${id}-${lang}`}
      label={`${label} in ${languageName[lang]}${lang === language ? "" : " (optional)"}`}
      lang={lang}
      placeholder={placeholder[lang]}
      value={value[lang]}
      error={lang === language ? error : undefined}
      onChange={(event) => onChange({ ...value, [lang]: event.target.value })}
      className={lang === "en" ? "sm:col-start-1" : undefined}
    />
  ))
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
      <FieldLabel id="row-gender-label">Gender</FieldLabel>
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
        Enter the scale, present pay and last increment to work out the new pay.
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
      "Next increment due",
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
            : `Stagnation increment ${calculation.stagnationNumber} of 5`}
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
      {calculation.notes.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
          {calculation.notes.map((note) => (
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
}: {
  form: IncrementRowForm
  set: SetRow
  errors: RowErrors
  language: DocumentLanguage
}) {
  const worked = rowFigures({
    ...form,
    newPayOverride: "",
    effectiveFromOverride: "",
    nextDueOverride: "",
  })

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="row-pen"
          label="PEN"
          inputMode="numeric"
          autoComplete="off"
          placeholder="123456"
          value={form.pen}
          error={errors.pen}
          onChange={(event) => set("pen", event.target.value)}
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
      </div>

      <FieldSet className="gap-3">
        <FieldLegend variant="label">Pay</FieldLegend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={errors.scaleCode ? true : undefined}>
            <FieldLabel htmlFor="row-scale">Scale of pay</FieldLabel>
            <Select
              items={scaleItems}
              value={form.scaleCode || null}
              onValueChange={(value) => value && set("scaleCode", value)}
            >
              <SelectTrigger
                id="row-scale"
                className="w-full"
                aria-invalid={!!errors.scaleCode}
              >
                <SelectValue placeholder="Pick the scale" />
              </SelectTrigger>
              <SelectContent>
                {scaleItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.scaleCode && <FieldError>{errors.scaleCode}</FieldError>}
          </Field>
          <Field data-invalid={errors.presentPay ? true : undefined}>
            <FieldLabel htmlFor="row-pay">Present basic pay (Rs)</FieldLabel>
            <NumberInput
              id="row-pay"
              step={100}
              placeholder="31,100"
              value={form.presentPay}
              invalid={!!errors.presentPay}
              onValueChange={(value) => set("presentPay", value)}
            />
            {errors.presentPay && <FieldError>{errors.presentPay}</FieldError>}
          </Field>
          <TextField
            id="row-last-increment"
            label="Last increment"
            type="date"
            value={form.lastIncrementDate}
            error={errors.lastIncrementDate}
            description="For a first increment, the date of joining or promotion."
            onChange={(event) => set("lastIncrementDate", event.target.value)}
          />
          <Field data-invalid={errors.nonQualifyingDays ? true : undefined}>
            <FieldLabel htmlFor="row-days">Non-qualifying days</FieldLabel>
            <NumberInput
              id="row-days"
              placeholder="0"
              value={form.nonQualifyingDays}
              invalid={!!errors.nonQualifyingDays}
              onValueChange={(value) => set("nonQualifyingDays", value)}
            />
            {errors.nonQualifyingDays ? (
              <FieldError>{errors.nonQualifyingDays}</FieldError>
            ) : (
              <FieldDescription>
                Days since the last increment that do not count, such as LWA.
              </FieldDescription>
            )}
          </Field>
          <Field
            data-invalid={errors.bar ? true : undefined}
            className="sm:col-span-2"
          >
            <FieldLabel htmlFor="row-bar">
              Anything barring the increment
            </FieldLabel>
            <Select
              items={incrementBars}
              value={form.bar}
              onValueChange={(value) => {
                if (!value) return
                set("bar", value)
                if (value === "none") set("barCleared", false)
              }}
            >
              <SelectTrigger id="row-bar" className="w-full sm:w-80">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {incrementBars.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
            {errors.bar && <FieldError>{errors.bar}</FieldError>}
          </Field>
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
              onValueChange={(value) => set("newPayOverride", value)}
            />
            {errors.newPayOverride && (
              <FieldError>{errors.newPayOverride}</FieldError>
            )}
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
            label="Next increment due"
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
