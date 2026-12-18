import { CircleAlert, TriangleAlert } from "lucide-react"
import { useState } from "react"

import { NumberInput } from "@/components/number-input"
import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
import { SelectField } from "@/components/select-field"
import {
  FieldHelp,
  FieldTitle,
  helpId,
  TextField,
} from "@/components/text-field"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { formatDate } from "@/lib/dates"
import {
  calculateIncrement,
  incrementBars,
  type IncrementBar,
  type IncrementResult,
} from "@/lib/increment"
import {
  currentPayRevision,
  formatRupees,
  getScale,
  getScales,
  scaleLabel,
  scaleText,
} from "@/lib/pay-scales"

const scaleItems = getScales().map((scale) => ({
  value: scale.code,
  label: scaleLabel(scale),
}))

interface FormState {
  scaleCode: string
  presentPay: string
  lastIncrementDate: string
  nonQualifyingDays: string
  bar: IncrementBar
}

function ResultCard({ result }: { result: IncrementResult }) {
  const rows: [string, string][] = [
    ["Increment", `Rs ${formatRupees(result.amount)}`],
    ["New basic pay", `Rs ${formatRupees(result.newPay)}`],
    ["Date of increment", formatDate(result.effectiveFrom)],
    [
      "Next increment due",
      result.nextDueFrom ? formatDate(result.nextDueFrom) : "None",
    ],
  ]

  return (
    <Frame>
      <FrameHeader>
        <FrameTitle
          role="heading"
          aria-level={2}
          className="flex flex-wrap items-center gap-2"
        >
          Result
          <Badge variant={result.kind === "regular" ? "secondary" : "info"}>
            {result.kind === "regular"
              ? "Regular increment"
              : `Stagnation increment ${result.stagnationNumber} of ${result.maxStagnation}`}
          </Badge>
          {result.dateChanged && (
            <Badge variant="warning">Increment date changed</Badge>
          )}
        </FrameTitle>
      </FrameHeader>
      <FramePanel className="space-y-4">
        <dl className="grid gap-4 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-lg font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {result.needsDecision && (
          <Alert variant="warning">
            <TriangleAlert />
            <AlertTitle>Needs your decision</AlertTitle>
            <AlertDescription>
              The figures assume the increment is allowed.
            </AlertDescription>
          </Alert>
        )}
        {result.notes.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {result.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}
      </FramePanel>
    </Frame>
  )
}

function StagesCard({
  scaleCode,
  presentPay,
  newPay,
}: {
  scaleCode: string
  presentPay?: number
  newPay?: number
}) {
  const scale = getScale(scaleCode)
  if (!scale) return null

  return (
    <Frame spacing="sm">
      <FrameHeader>
        <FrameTitle role="heading" aria-level={2}>
          Stages of {scale.name}
        </FrameTitle>
        <FrameDescription className="break-all">
          {scaleText(scale)}
        </FrameDescription>
      </FrameHeader>
      <FramePanel>
        <ul className="flex flex-wrap gap-1.5">
          {scale.stages.map((stage) => (
            <li key={stage}>
              <Badge
                variant={
                  stage === newPay
                    ? "success"
                    : stage === presentPay
                      ? "default"
                      : "outline"
                }
                className="tabular-nums"
              >
                {formatRupees(stage)}
              </Badge>
            </li>
          ))}
        </ul>
      </FramePanel>
    </Frame>
  )
}

export function PayCalculatorPage() {
  const [form, setForm] = useState<FormState>({
    scaleCode: "S1",
    presentPay: "",
    lastIncrementDate: "",
    nonQualifyingDays: "",
    bar: "none",
  })

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const presentPay = Number(form.presentPay)
  const ready = form.presentPay !== "" && form.lastIncrementDate !== ""
  const result = ready
    ? calculateIncrement({
        scaleCode: form.scaleCode,
        presentPay,
        lastIncrementDate: form.lastIncrementDate,
        nonQualifyingDays: Number(form.nonQualifyingDays || 0),
        bar: form.bar,
      })
    : null

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Pay calculator"
        description={`Annual increment under the ${currentPayRevision.name} (${currentPayRevision.order}).`}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <Frame>
          <FrameHeader>
            <FrameTitle role="heading" aria-level={2}>
              Employee
            </FrameTitle>
            <FrameDescription>
              The new pay and dates update as you type.
            </FrameDescription>
          </FrameHeader>
          <FramePanel>
            <FieldGroup>
              <SelectField
                id="scale"
                label="Scale of pay"
                required
                items={scaleItems}
                value={form.scaleCode}
                onValueChange={(value) => value && set("scaleCode", value)}
              />

              <Field>
                <FieldLabel htmlFor="present-pay">
                  <FieldTitle required>Present basic pay (Rs)</FieldTitle>
                </FieldLabel>
                <NumberInput
                  id="present-pay"
                  step={100}
                  placeholder="23,000"
                  value={form.presentPay}
                  onValueChange={(value) => set("presentPay", value)}
                />
              </Field>

              <TextField
                id="last-increment"
                label="Date of last increment"
                required
                type="date"
                value={form.lastIncrementDate}
                description="For a first increment, the date of joining or promotion."
                onChange={(event) =>
                  set("lastIncrementDate", event.target.value)
                }
              />

              <Field>
                <FieldLabel htmlFor="non-qualifying">
                  Non-qualifying days
                </FieldLabel>
                <NumberInput
                  id="non-qualifying"
                  placeholder="0"
                  value={form.nonQualifyingDays}
                  aria-describedby={helpId("non-qualifying")}
                  onValueChange={(value) => set("nonQualifyingDays", value)}
                />
                <FieldHelp
                  id="non-qualifying"
                  description="Days since the last increment that do not count, such as LWA."
                />
              </Field>

              <SelectField
                id="bar"
                label="Anything barring the increment"
                items={incrementBars}
                value={form.bar}
                onValueChange={(value) => value && set("bar", value)}
              />
            </FieldGroup>
          </FramePanel>
        </Frame>

        <div className="space-y-6">
          {result === null && (
            <Frame>
              <FramePanel className="py-10 text-center text-sm text-muted-foreground">
                Enter the present pay and the date of the last increment.
              </FramePanel>
            </Frame>
          )}
          {result && !result.ok && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertTitle>No increment worked out</AlertTitle>
              <AlertDescription>{result.message}</AlertDescription>
            </Alert>
          )}
          {result?.ok && <ResultCard result={result} />}
          <StagesCard
            scaleCode={form.scaleCode}
            presentPay={ready ? presentPay : undefined}
            newPay={result?.ok ? result.newPay : undefined}
          />
        </div>
      </div>
    </div>
  )
}
