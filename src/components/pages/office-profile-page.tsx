import { useLiveQuery } from "dexie-react-hooks"
import {
  ArrowDown,
  ArrowUp,
  CircleCheck,
  CircleX,
  Plus,
  Save,
  Trash2,
  UserPlus,
} from "lucide-react"
import { useState } from "react"
import { useBeforeUnload, useBlocker } from "react-router"

import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import type {
  BilingualText,
  DocumentLanguage,
  OfficeProfile,
  Officer,
} from "@/lib/db"
import {
  bilingualFields,
  emptyOfficeProfile,
  fileNumberPatternProblem,
  formatFileNumber,
  getOfficeProfile,
  missingProfileFields,
  newCopyToEntry,
  newOfficer,
  saveOfficeProfile,
  toProfileInput,
  type BilingualField,
  type OfficeProfileInput,
} from "@/lib/office-profile"

const languages: { code: DocumentLanguage; label: string }[] = [
  { code: "en", label: "English" },
  { code: "ml", label: "മലയാളം" },
]

const placeholders: Record<BilingualField, BilingualText> = {
  officeName: {
    en: "Office of the District Medical Officer (Health)",
    ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസ് (ആരോഗ്യം)",
  },
  address: {
    en: "Civil Station, Palakkad - 678001",
    ml: "സിവിൽ സ്റ്റേഷൻ, പാലക്കാട് - 678001",
  },
  place: { en: "Palakkad", ml: "പാലക്കാട്" },
}

const officerPlaceholders: Record<"name" | "designation", BilingualText> = {
  name: { en: "Dr. A. B. Kumar", ml: "ഡോ. എ. ബി. കുമാർ" },
  designation: {
    en: "District Medical Officer (Health)",
    ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസർ (ആരോഗ്യം)",
  },
}

function LanguageHeadings() {
  return (
    <div
      aria-hidden
      className="hidden gap-2 text-xs font-medium text-muted-foreground sm:grid sm:grid-cols-2"
    >
      {languages.map(({ code, label }) => (
        <span key={code} lang={code}>
          {label}
        </span>
      ))}
    </div>
  )
}

function ReadinessCard({ profile }: { profile: OfficeProfileInput }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Ready for orders</CardTitle>
        <CardDescription>
          An order can be made in a language once its required fields are
          filled.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        {languages.map(({ code, label }) => {
          const missing = missingProfileFields(profile, code)
          return (
            <div key={code} className="flex items-start gap-2 text-sm">
              {missing.length === 0 ? (
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" />
              ) : (
                <CircleX className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}
              <div>
                <p className="font-medium">{label}</p>
                <p className="text-muted-foreground">
                  {missing.length === 0
                    ? "Ready"
                    : `Missing: ${missing.join(", ")}`}
                </p>
              </div>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}

interface BilingualRowProps {
  id: string
  label: string
  required?: boolean
  placeholder: BilingualText
  value: BilingualText
  multiline?: boolean
  onChange: (value: BilingualText) => void
}

function BilingualRow({
  id,
  label,
  required = true,
  placeholder,
  value,
  multiline,
  onChange,
}: BilingualRowProps) {
  const Control = multiline ? Textarea : Input

  return (
    <div className="grid gap-2">
      <p className="text-sm font-medium">
        {label}
        {!required && (
          <span className="font-normal text-muted-foreground"> (optional)</span>
        )}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {languages.map(({ code, label: languageLabel }) => (
          <Control
            key={code}
            id={`${id}-${code}`}
            lang={code}
            aria-label={`${label}, ${languageLabel}`}
            placeholder={placeholder[code]}
            value={value[code]}
            onChange={(event) =>
              onChange({ ...value, [code]: event.target.value })
            }
          />
        ))}
      </div>
    </div>
  )
}

function OfficeCard({
  profile,
  onChange,
}: {
  profile: OfficeProfileInput
  onChange: (profile: OfficeProfileInput) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Office</CardTitle>
        <CardDescription>
          Used in the heading of every order. Fill both columns to make orders
          in both languages.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        <LanguageHeadings />
        {bilingualFields.map(({ key, label, required }) => (
          <BilingualRow
            key={key}
            id={key}
            label={label}
            required={required}
            placeholder={placeholders[key]}
            multiline={key === "address"}
            value={profile[key]}
            onChange={(value) => onChange({ ...profile, [key]: value })}
          />
        ))}
      </CardContent>
    </Card>
  )
}

function OfficersCard({
  officers,
  defaultOfficerId,
  onChange,
}: {
  officers: Officer[]
  defaultOfficerId: string
  onChange: (value: { officers: Officer[]; defaultOfficerId: string }) => void
}) {
  function update(index: number, officer: Officer) {
    onChange({
      officers: officers.map((item, i) => (i === index ? officer : item)),
      defaultOfficerId,
    })
  }

  function remove(index: number) {
    const rest = officers.filter((_, i) => i !== index)
    const keepsDefault = rest.some((o) => o.id === defaultOfficerId)
    onChange({
      officers: rest,
      defaultOfficerId: keepsDefault ? defaultOfficerId : (rest[0]?.id ?? ""),
    })
  }

  function add() {
    const officer = newOfficer()
    onChange({
      officers: [...officers, officer],
      defaultOfficerId: defaultOfficerId || officer.id,
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Issuing officers</CardTitle>
        <CardDescription>
          Officers who can sign orders, for the signature block. Each order lets
          you pick one; the default is picked for you.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {officers.length === 0 ? (
          <p className="text-sm text-muted-foreground">No officers yet.</p>
        ) : (
          <RadioGroup
            aria-label="Default issuing officer"
            value={defaultOfficerId}
            onValueChange={(value) =>
              onChange({ officers, defaultOfficerId: String(value) })
            }
            className="gap-3"
          >
            {officers.map((officer, index) => {
              const radioId = `officer-default-${officer.id}`
              const isDefault = officer.id === defaultOfficerId
              const title =
                officer.name.en.trim() ||
                officer.name.ml.trim() ||
                `Officer ${index + 1}`
              return (
                <div
                  key={officer.id}
                  className="grid gap-4 rounded-lg border p-4 data-[default=true]:border-primary/40"
                  data-default={isDefault}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-medium">{title}</span>
                      {isDefault && (
                        <Badge variant="primary-light">Default</Badge>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <div className="flex items-center gap-2">
                        <RadioGroupItem
                          id={radioId}
                          value={officer.id}
                          aria-label={`Make ${title} the default`}
                        />
                        <Label htmlFor={radioId} className="font-normal">
                          Default
                        </Label>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove ${title}`}
                        onClick={() => remove(index)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                  <LanguageHeadings />
                  <BilingualRow
                    id={`officer-name-${officer.id}`}
                    label="Name"
                    placeholder={officerPlaceholders.name}
                    value={officer.name}
                    onChange={(name) => update(index, { ...officer, name })}
                  />
                  <BilingualRow
                    id={`officer-designation-${officer.id}`}
                    label="Designation"
                    placeholder={officerPlaceholders.designation}
                    value={officer.designation}
                    onChange={(designation) =>
                      update(index, { ...officer, designation })
                    }
                  />
                </div>
              )
            })}
          </RadioGroup>
        )}
      </CardContent>
      <CardFooter>
        <Button variant="outline" onClick={add}>
          <UserPlus />
          Add officer
        </Button>
      </CardFooter>
    </Card>
  )
}

function FileNumberCard({
  pattern,
  onChange,
}: {
  pattern: string
  onChange: (pattern: string) => void
}) {
  const problem = fileNumberPatternProblem(pattern)
  const example =
    pattern.trim() && !problem
      ? formatFileNumber(pattern.trim(), {
          no: 1234,
          year: new Date().getFullYear(),
        })
      : undefined

  return (
    <Card>
      <CardHeader>
        <CardTitle>File number</CardTitle>
        <CardDescription>
          How this office writes its file/order numbers. The number itself is
          typed on each order.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Field data-invalid={problem ? true : undefined}>
          <FieldLabel htmlFor="file-number-pattern">Pattern</FieldLabel>
          <Input
            id="file-number-pattern"
            placeholder="A1-{no}/{year}/DMO"
            className="font-mono"
            value={pattern}
            aria-invalid={problem ? true : undefined}
            onChange={(event) => onChange(event.target.value)}
          />
          {problem ? (
            <FieldError>{problem}</FieldError>
          ) : (
            <FieldDescription>
              {example ? (
                <>
                  Looks like:{" "}
                  <span className="font-mono text-foreground">{example}</span>
                </>
              ) : (
                <>
                  Write <code>{"{no}"}</code> where the file number goes and{" "}
                  <code>{"{year}"}</code> for the year.
                </>
              )}
            </FieldDescription>
          )}
        </Field>
      </CardContent>
    </Card>
  )
}

function CopyToCard({
  entries,
  onChange,
}: {
  entries: OfficeProfileInput["copyTo"]
  onChange: (entries: OfficeProfileInput["copyTo"]) => void
}) {
  function update(index: number, value: BilingualText) {
    onChange(
      entries.map((entry, i) => (i === index ? { ...entry, ...value } : entry))
    )
  }

  function move(index: number, by: -1 | 1) {
    const next = [...entries]
    ;[next[index], next[index + by]] = [next[index + by], next[index]]
    onChange(next)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Copy to</CardTitle>
        <CardDescription>
          The default list at the end of each order. You can still change it on
          a single order. Empty lines are dropped when you save.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">No lines yet.</p>
        ) : (
          <ol className="grid gap-3">
            {entries.map((entry, index) => (
              <li key={entry.id} className="flex items-start gap-2">
                <span className="w-5 pt-1.5 text-right text-sm text-muted-foreground tabular-nums">
                  {index + 1}.
                </span>
                <div className="grid flex-1 gap-2 sm:grid-cols-2">
                  {languages.map(({ code, label }) => (
                    <Input
                      key={code}
                      lang={code}
                      aria-label={`Copy to line ${index + 1}, ${label}`}
                      value={entry[code]}
                      onChange={(event) =>
                        update(index, { ...entry, [code]: event.target.value })
                      }
                    />
                  ))}
                </div>
                <div className="flex">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Move line ${index + 1} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Move line ${index + 1} down`}
                    disabled={index === entries.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove line ${index + 1}`}
                    onClick={() =>
                      onChange(entries.filter((_, i) => i !== index))
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
      <CardFooter>
        <Button
          variant="outline"
          onClick={() => onChange([...entries, newCopyToEntry()])}
        >
          <Plus />
          Add line
        </Button>
      </CardFooter>
    </Card>
  )
}

function UnsavedChangesDialog({ dirty }: { dirty: boolean }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname
  )
  useBeforeUnload((event) => {
    if (dirty) event.preventDefault()
  })

  return (
    <Dialog
      open={blocker.state === "blocked"}
      onOpenChange={(open) => {
        if (!open && blocker.state === "blocked") blocker.reset()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Leave without saving?</DialogTitle>
          <DialogDescription>
            Your changes to the office profile will be lost.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Stay on this page
          </DialogClose>
          <Button
            variant="destructive"
            onClick={() => blocker.state === "blocked" && blocker.proceed()}
          >
            Leave
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function OfficeProfileForm({ saved }: { saved: OfficeProfile | null }) {
  const [baseline, setBaseline] = useState(() =>
    saved ? toProfileInput(saved) : emptyOfficeProfile()
  )
  const [draft, setDraft] = useState(baseline)
  const [savedAt, setSavedAt] = useState(saved?.updatedAt)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline)
  const patternProblem = fileNumberPatternProblem(draft.fileNumberPattern)

  async function save() {
    setSaving(true)
    setError(undefined)
    try {
      const profile = await saveOfficeProfile(draft)
      const input = toProfileInput(profile)
      setBaseline(input)
      setDraft(input)
      setSavedAt(profile.updatedAt)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (dirty && !patternProblem) save()
      }}
    >
      <ReadinessCard profile={draft} />
      <OfficeCard profile={draft} onChange={setDraft} />
      <OfficersCard
        officers={draft.officers}
        defaultOfficerId={draft.defaultOfficerId}
        onChange={(value) => setDraft({ ...draft, ...value })}
      />
      <FileNumberCard
        pattern={draft.fileNumberPattern}
        onChange={(fileNumberPattern) =>
          setDraft({ ...draft, fileNumberPattern })
        }
      />
      <CopyToCard
        entries={draft.copyTo}
        onChange={(copyTo) => setDraft({ ...draft, copyTo })}
      />

      {error && (
        <Alert variant="destructive">
          <CircleX />
          <AlertTitle>Could not save</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="sticky bottom-4 flex items-center justify-end gap-3 rounded-xl border bg-background/95 px-4 py-3 shadow-sm backdrop-blur">
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {dirty ? (
            <Badge variant="warning-light">Unsaved changes</Badge>
          ) : savedAt ? (
            `Saved ${new Date(savedAt).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            })}`
          ) : (
            "Not saved yet"
          )}
        </span>
        <Button type="submit" disabled={!dirty || saving || !!patternProblem}>
          {saving ? <Spinner /> : <Save />}
          Save profile
        </Button>
      </div>

      <UnsavedChangesDialog dirty={dirty} />
    </form>
  )
}

export function OfficeProfilePage() {
  const saved = useLiveQuery(getOfficeProfile)

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Office profile"
        description="Saved once and used in every order, in English and Malayalam."
      />
      {saved === undefined ? (
        <div className="grid gap-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-96" />
        </div>
      ) : (
        <OfficeProfileForm saved={saved} />
      )}
    </div>
  )
}
