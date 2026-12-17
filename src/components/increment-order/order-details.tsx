import { Building2 } from "lucide-react"
import { Link } from "react-router"

import { LinesField } from "@/components/lines-field"
import { TextField } from "@/components/record-table"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
import { buttonVariants } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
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
import type { DocumentLanguage, OfficeProfile } from "@/lib/db"
import { displayText } from "@/lib/employees"
import {
  orderFileNumber,
  type IncrementOrderForm,
  type OrderErrors,
} from "@/lib/increment-order"

const languages: { value: DocumentLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "ml", label: "Malayalam" },
]

type SetOrder = <K extends keyof IncrementOrderForm>(
  key: K,
  value: IncrementOrderForm[K]
) => void

function PickField({
  id,
  label,
  items,
  value,
  error,
  placeholder,
  onChange,
}: {
  id: string
  label: string
  items: { value: string; label: string }[]
  value: string
  error?: string
  placeholder: string
  onChange: (value: string) => void
}) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        items={items}
        value={value || null}
        onValueChange={(next) => next && onChange(next)}
      >
        <SelectTrigger id={id} className="w-full" aria-invalid={!!error}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}

/** Language, office, officer, file number, date, subject, Read and Copy to. */
export function OrderDetails({
  form,
  set,
  onLanguageChange,
  profile,
  errors,
}: {
  form: IncrementOrderForm
  set: SetOrder
  onLanguageChange: (language: DocumentLanguage) => void
  profile: OfficeProfile | null
  errors: OrderErrors["order"]
}) {
  const offices = (profile?.offices ?? []).map((office) => ({
    value: office.id,
    label: displayText(office.name),
  }))
  const officers = (profile?.officers ?? []).map((officer) => ({
    value: officer.id,
    label: `${displayText(officer.name)}, ${displayText(officer.designation)}`,
  }))
  const fileNumber = orderFileNumber(form, profile)
  const lang = form.language

  return (
    <Frame>
      <FrameHeader>
        <FrameTitle>Order</FrameTitle>
        <FrameDescription>
          Office, officer and the default lists come from the office profile.
          Changes here are for this order only.
        </FrameDescription>
      </FrameHeader>
      <FramePanel>
        <FieldGroup>
          {(offices.length === 0 || officers.length === 0) && (
            <Alert variant="warning">
              <Building2 />
              <AlertTitle>Set up the office profile first</AlertTitle>
              <AlertDescription className="grid gap-2">
                <span>
                  An order needs the office it is issued from and the officer
                  who signs it.
                </span>
                <Link
                  to="/office"
                  className={buttonVariants({
                    variant: "outline",
                    size: "sm",
                    className: "w-fit",
                  })}
                >
                  Open office profile
                </Link>
              </AlertDescription>
            </Alert>
          )}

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

          <div className="grid gap-4 sm:grid-cols-2">
            <PickField
              id="order-office"
              label="Issued from"
              items={offices}
              value={form.officeId}
              error={errors.officeId}
              placeholder="Pick the office"
              onChange={(value) => set("officeId", value)}
            />
            <PickField
              id="order-officer"
              label="Signed by"
              items={officers}
              value={form.officerId}
              error={errors.officerId}
              placeholder="Pick the officer"
              onChange={(value) => set("officerId", value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_8rem_1fr]">
            <TextField
              id="order-file-no"
              label="File number"
              autoComplete="off"
              placeholder="1234"
              value={form.fileNo}
              error={errors.fileNo}
              description={
                fileNumber && (
                  <>
                    Prints as{" "}
                    <span className="font-medium text-foreground tabular-nums">
                      {fileNumber}
                    </span>
                  </>
                )
              }
              onChange={(event) => set("fileNo", event.target.value)}
            />
            <TextField
              id="order-file-year"
              label="Year"
              inputMode="numeric"
              autoComplete="off"
              placeholder="2026"
              value={form.fileYear}
              error={errors.fileYear}
              onChange={(event) => set("fileYear", event.target.value)}
            />
            <TextField
              id="order-date"
              label="Date of order"
              type="date"
              value={form.orderDate}
              error={errors.orderDate}
              onChange={(event) => set("orderDate", event.target.value)}
            />
          </div>

          <TextField
            id="order-subject"
            label="Subject"
            lang={lang}
            multiline
            rows={2}
            value={form.subject}
            error={errors.subject}
            onChange={(event) => set("subject", event.target.value)}
          />

          <LinesField
            label="Read"
            description="Orders and papers the proceedings refer to."
            lang={lang}
            lines={form.references}
            onChange={(lines) => set("references", lines)}
            error={errors.references}
            placeholder={lang === "ml" ? "ഉത്തരവ് / കത്ത്" : "Order or letter"}
            addLabel="Add reference"
          />

          <LinesField
            label="Copy to"
            lang={lang}
            lines={form.copyTo}
            onChange={(lines) => set("copyTo", lines)}
            error={errors.copyTo}
            addLabel="Add line"
          />
          {form.copyTo.length === 0 && !errors.copyTo && (
            <FieldDescription className="-mt-4">
              The office profile has no “Copy to” lines in this language.
            </FieldDescription>
          )}
        </FieldGroup>
      </FramePanel>
    </Frame>
  )
}
