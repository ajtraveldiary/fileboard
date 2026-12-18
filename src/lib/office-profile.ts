import {
  db,
  type BilingualText,
  type CopyToEntry,
  type DocumentLanguage,
  type Office,
  type OfficeProfile,
  type Officer,
} from "@/lib/db"

/** What the office form collects. */
export type OfficeForm = Omit<Office, "id">

/** What the officer form collects. */
export type OfficerForm = Omit<Officer, "id">

/** What a "Copy to" line form collects. */
export type CopyToForm = BilingualText

export type FormErrors<F> = Partial<Record<keyof F, string>>

export type SaveResult<T, F> =
  { ok: true; value: T } | { ok: false; errors: FormErrors<F> }

const blank = (): BilingualText => ({ en: "", ml: "" })

const trim = (text: BilingualText): BilingualText => ({
  en: text.en.trim(),
  ml: text.ml.trim(),
})

const isBlank = (text: BilingualText) => !text.en.trim() && !text.ml.trim()

const hasErrors = (errors: object) => Object.keys(errors).length > 0

export function emptyOfficeForm(): OfficeForm {
  return {
    name: blank(),
    address: blank(),
    place: blank(),
    fileNumberPattern: "",
  }
}

export function emptyOfficerForm(): OfficerForm {
  return { name: blank(), designation: blank() }
}

export function emptyCopyToForm(): CopyToForm {
  return blank()
}

export function toOfficeForm(office: Office): OfficeForm {
  return {
    name: office.name,
    address: office.address,
    place: office.place,
    fileNumberPattern: office.fileNumberPattern,
  }
}

export function toOfficerForm(officer: Officer): OfficerForm {
  return { name: officer.name, designation: officer.designation }
}

export function validateOffice(form: OfficeForm): FormErrors<OfficeForm> {
  const errors: FormErrors<OfficeForm> = {}
  if (isBlank(form.name)) errors.name = "Enter the office name."
  const problem = fileNumberPatternProblem(form.fileNumberPattern)
  if (problem) errors.fileNumberPattern = problem
  return errors
}

export function validateOfficer(form: OfficerForm): FormErrors<OfficerForm> {
  const errors: FormErrors<OfficerForm> = {}
  if (isBlank(form.name)) errors.name = "Enter the officer's name."
  if (isBlank(form.designation)) errors.designation = "Enter the designation."
  return errors
}

export function validateCopyTo(form: CopyToForm): FormErrors<CopyToForm> {
  return isBlank(form) ? { en: "Enter the line in English or Malayalam." } : {}
}

/** The saved profile, or null when the office has not saved one yet. */
export async function getOfficeProfile(): Promise<OfficeProfile | null> {
  return (await db.officeProfile.get("default")) ?? null
}

function emptyProfile(): OfficeProfile {
  return {
    id: "default",
    offices: [],
    defaultOfficeId: "",
    officers: [],
    defaultOfficerId: "",
    copyTo: [],
    updatedAt: 0,
  }
}

/** Reads the profile (or a new one), changes it and saves it, in one go. */
function changeProfile(change: (profile: OfficeProfile) => OfficeProfile) {
  return db.transaction("rw", db.officeProfile, async () => {
    const current = (await getOfficeProfile()) ?? emptyProfile()
    const next = { ...change(current), updatedAt: Date.now() }
    await db.officeProfile.put(next)
    return next
  })
}

/** Keeps `id` as the default if it is still in `items`, else the first one. */
function keepDefault(items: { id: string }[], id: string) {
  return items.some((item) => item.id === id) ? id : (items[0]?.id ?? "")
}

/** Puts `item` in place of the one with its id, or adds it at the end. */
function upsert<T extends { id: string }>(items: T[], item: T) {
  return items.some((current) => current.id === item.id)
    ? items.map((current) => (current.id === item.id ? item : current))
    : [...items, item]
}

// ---------------------------------------------------------------------------
// Offices.

/**
 * Adds an office, or changes the one with `id`. The first office becomes the
 * default.
 */
export async function saveOffice(
  form: OfficeForm,
  id?: string
): Promise<SaveResult<Office, OfficeForm>> {
  const errors = validateOffice(form)
  if (hasErrors(errors)) return { ok: false, errors }

  const office: Office = {
    id: id ?? crypto.randomUUID(),
    name: trim(form.name),
    address: trim(form.address),
    place: trim(form.place),
    fileNumberPattern: form.fileNumberPattern.trim(),
  }
  await changeProfile((profile) => {
    const offices = upsert(profile.offices, office)
    return {
      ...profile,
      offices,
      defaultOfficeId: keepDefault(offices, profile.defaultOfficeId),
    }
  })
  return { ok: true, value: office }
}

/** Removes an office. If it was the default, the first one left becomes it. */
export async function deleteOffice(id: string) {
  await changeProfile((profile) => {
    const offices = profile.offices.filter((office) => office.id !== id)
    return {
      ...profile,
      offices,
      defaultOfficeId: keepDefault(offices, profile.defaultOfficeId),
    }
  })
}

export async function setDefaultOffice(id: string) {
  await changeProfile((profile) => ({ ...profile, defaultOfficeId: id }))
}

/** The office an order picks: `id` if it is in the list, else the default. */
export function findOffice(profile: OfficeProfile, id?: string) {
  return (
    profile.offices.find((office) => office.id === id) ??
    profile.offices.find((office) => office.id === profile.defaultOfficeId)
  )
}

// ---------------------------------------------------------------------------
// Officers.

/**
 * Adds an officer, or changes the one with `id`. The first officer becomes
 * the default.
 */
export async function saveOfficer(
  form: OfficerForm,
  id?: string
): Promise<SaveResult<Officer, OfficerForm>> {
  const errors = validateOfficer(form)
  if (hasErrors(errors)) return { ok: false, errors }

  const officer: Officer = {
    id: id ?? crypto.randomUUID(),
    name: trim(form.name),
    designation: trim(form.designation),
  }
  await changeProfile((profile) => {
    const officers = upsert(profile.officers, officer)
    return {
      ...profile,
      officers,
      defaultOfficerId: keepDefault(officers, profile.defaultOfficerId),
    }
  })
  return { ok: true, value: officer }
}

/** Removes an officer. If it was the default, the first one left becomes it. */
export async function deleteOfficer(id: string) {
  await changeProfile((profile) => {
    const officers = profile.officers.filter((officer) => officer.id !== id)
    return {
      ...profile,
      officers,
      defaultOfficerId: keepDefault(officers, profile.defaultOfficerId),
    }
  })
}

export async function setDefaultOfficer(id: string) {
  await changeProfile((profile) => ({ ...profile, defaultOfficerId: id }))
}

/** The officer an order picks: `id` if it is in the list, else the default. */
export function findOfficer(profile: OfficeProfile, id?: string) {
  return (
    profile.officers.find((officer) => officer.id === id) ??
    profile.officers.find((officer) => officer.id === profile.defaultOfficerId)
  )
}

// ---------------------------------------------------------------------------
// "Copy to" lines.

/** Usual "Copy to" lines, offered while the list is empty. The office edits them. */
export const suggestedCopyTo: BilingualText[] = [
  { en: "Concerned Employee.", ml: "ബന്ധപ്പെട്ട ജീവനക്കാരൻ / ജീവനക്കാരി." },
  {
    en: "The Bill Section / SPARK Section (for necessary action).",
    ml: "ബിൽ സെക്ഷൻ / സ്പാർക്ക് സെക്ഷൻ (തുടർനടപടികൾക്കായി).",
  },
  { en: "Stock File / Office Copy.", ml: "സ്റ്റോക്ക് ഫയൽ / ഓഫീസ് കോപ്പി." },
]

/** Adds a line at the end of the list, or changes the one with `id`. */
export async function saveCopyToLine(
  form: CopyToForm,
  id?: string
): Promise<SaveResult<CopyToEntry, CopyToForm>> {
  const errors = validateCopyTo(form)
  if (hasErrors(errors)) return { ok: false, errors }

  const entry: CopyToEntry = { id: id ?? crypto.randomUUID(), ...trim(form) }
  await changeProfile((profile) => ({
    ...profile,
    copyTo: upsert(profile.copyTo, entry),
  }))
  return { ok: true, value: entry }
}

/** Adds the suggested lines at the end of the list. */
export async function addSuggestedCopyTo() {
  await changeProfile((profile) => ({
    ...profile,
    copyTo: [
      ...profile.copyTo,
      ...suggestedCopyTo.map((text) => ({ id: crypto.randomUUID(), ...text })),
    ],
  }))
}

export async function deleteCopyToLine(id: string) {
  await changeProfile((profile) => ({
    ...profile,
    copyTo: profile.copyTo.filter((entry) => entry.id !== id),
  }))
}

/** Moves a line one place up (-1) or down (1). */
export async function moveCopyToLine(id: string, by: -1 | 1) {
  await changeProfile((profile) => {
    const copyTo = [...profile.copyTo]
    const from = copyTo.findIndex((entry) => entry.id === id)
    const to = from + by
    if (from < 0 || to < 0 || to >= copyTo.length) return profile
    ;[copyTo[from], copyTo[to]] = [copyTo[to], copyTo[from]]
    return { ...profile, copyTo }
  })
}

// ---------------------------------------------------------------------------
// Readiness.

/**
 * What an order in `language` still needs from the profile, as short labels.
 * Checks the default office and officer; empty when the profile is ready.
 */
export function missingProfileFields(
  profile: OfficeProfile | null,
  language: DocumentLanguage
) {
  const missing: string[] = []
  const office = profile && findOffice(profile)
  if (!office) {
    missing.push("Office")
  } else {
    if (!office.name[language]) missing.push("Office name")
    if (!office.place[language]) missing.push("Place")
    if (!office.fileNumberPattern) missing.push("File number pattern")
  }

  const officer = profile && findOfficer(profile)
  if (!officer) {
    missing.push("Issuing officer")
  } else if (!officer.name[language] || !officer.designation[language]) {
    missing.push("Officer's name or designation")
  }

  const copyTo = profile?.copyTo ?? []
  if (copyTo.length === 0 || copyTo.some((entry) => !entry[language])) {
    missing.push("Copy to list")
  }
  return missing
}

// ---------------------------------------------------------------------------
// File numbers.

/** Fills `{no}` and `{year}` in a file number pattern. */
export function formatFileNumber(
  pattern: string,
  values: { no: string | number; year: number }
) {
  return pattern
    .replaceAll("{no}", String(values.no))
    .replaceAll("{year}", String(values.year))
}

/** A short problem with the pattern, or undefined when it looks fine. */
export function fileNumberPatternProblem(pattern: string) {
  if (!pattern.trim()) return undefined
  if (!pattern.includes("{no}")) {
    return "Add {no} where the file number goes."
  }
  const unknown = pattern.match(/\{(?!no\}|year\})[^}]*\}/)
  if (unknown) return `${unknown[0]} is not a placeholder. Use {no} and {year}.`
  return undefined
}
