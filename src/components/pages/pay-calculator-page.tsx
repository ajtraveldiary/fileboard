import { CircleAlert, TriangleAlert } from "lucide-react"
import { useState } from "react"

import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
  scaleText,
} from "@/lib/pay-scales"

const scaleItems = getScales().map((scale) => ({
  value: scale.code,
  label: `${scale.code} · ${formatRupees(scale.min)} – ${formatRupees(scale.max)}`,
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
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          Result
          <Badge variant={result.kind === "regular" ? "secondary" : "info"}>
            {result.kind === "regular"
              ? "Regular increment"
              : `Stagnation increment ${result.stagnationNumber} of 5`}
          </Badge>
          {result.dateChanged && (
            <Badge variant="warning">Increment date changed</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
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
      </CardContent>
    </Card>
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
    <Card size="sm">
      <CardHeader>
        <CardTitle>Stages of {scale.code}</CardTitle>
        <CardDescription className="break-all">
          {scaleText(scale)}
        </CardDescription>
      </CardHeader>
      <CardContent>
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
      </CardContent>
    </Card>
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
        <Card>
          <CardHeader>
            <CardTitle>Employee</CardTitle>
            <CardDescription>
              The new pay and dates update as you type.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="scale">Scale of pay</FieldLabel>
                <Select
                  items={scaleItems}
                  value={form.scaleCode}
                  onValueChange={(value) => value && set("scaleCode", value)}
                >
                  <SelectTrigger id="scale" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {scaleItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="present-pay">Present basic pay</FieldLabel>
                <Input
                  id="present-pay"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={100}
                  placeholder="23000"
                  value={form.presentPay}
                  onChange={(event) => set("presentPay", event.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="last-increment">
                  Date of last increment
                </FieldLabel>
                <Input
                  id="last-increment"
                  type="date"
                  value={form.lastIncrementDate}
                  onChange={(event) =>
                    set("lastIncrementDate", event.target.value)
                  }
                />
                <FieldDescription>
                  For a first increment, the date of joining or promotion.
                </FieldDescription>
              </Field>

              <Field>
                <FieldLabel htmlFor="non-qualifying">
                  Non-qualifying days
                </FieldLabel>
                <Input
                  id="non-qualifying"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="0"
                  value={form.nonQualifyingDays}
                  onChange={(event) =>
                    set("nonQualifyingDays", event.target.value)
                  }
                />
                <FieldDescription>
                  Days since the last increment that do not count, such as LWA.
                </FieldDescription>
              </Field>

              <Field>
                <FieldLabel htmlFor="bar">
                  Anything barring the increment
                </FieldLabel>
                <Select
                  items={incrementBars}
                  value={form.bar}
                  onValueChange={(value) => value && set("bar", value)}
                >
                  <SelectTrigger id="bar" className="w-full">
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
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <div className="space-y-6">
          {result === null && (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Enter the present pay and the date of the last increment.
              </CardContent>
            </Card>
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
