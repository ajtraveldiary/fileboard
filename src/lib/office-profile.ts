import {
  db,
  type BilingualText,
  type CopyToEntry,
  type DocumentLanguage,
  type OfficeProfile,
  type Officer,
} from "@/lib/db"

export type OfficeProfileInput = Omit<OfficeProfile, "id" | "updatedAt">

/** Text fields of the profile that come in English and Malayalam. */
export type BilingualField = "officeName" | "address" | "place"

export const bilingualFields: {
  key: BilingualField
  label: string
  required: boolean
}[] = [
  { key: "officeName", label: "Office name", required: true },
  { key: "address", label: "Address", required: false },
  { key: "place", label: "Place", required: true },
]

const blank = (): BilingualText => ({ en: "", ml: "" })

export function newOfficer(): Officer {
  return { id: crypto.randomUUID(), name: blank(), designation: blank() }
}

function isBlankOfficer(officer: Officer) {
  return [officer.name, officer.designation].every(
    (text) => !text.en.trim() && !text.ml.trim()
  )
}

/** The officer an order picks: `id` if it is in the list, else the default. */
export function findOfficer(profile: OfficeProfileInput, id?: string) {
  return (
    profile.officers.find((officer) => officer.id === id) ??
    profile.officers.find((officer) => officer.id === profile.defaultOfficerId)
  )
}

export function newCopyToEntry(text: BilingualText = { en: "", ml: "" }) {
  return { id: crypto.randomUUID(), ...text } satisfies CopyToEntry
}

/** Starting "Copy to" lines for a new profile. Drafts: the office edits them. */
export const suggestedCopyTo: BilingualText[] = [
  {
    en: "The Sub Treasury Officer concerned",
    ml: "ബന്ധപ്പെട്ട സബ് ട്രഷറി ഓഫീസർ",
  },
  {
    en: "The employee concerned",
    ml: "ബന്ധപ്പെട്ട ജീവനക്കാരൻ/ജീവനക്കാരി",
  },
  { en: "Stock file / Office copy", ml: "സ്റ്റോക്ക് ഫയൽ / ഓഫീസ് കോപ്പി" },
]

export function emptyOfficeProfile(): OfficeProfileInput {
  const officer = newOfficer()
  return {
    officeName: blank(),
    address: blank(),
    place: blank(),
    officers: [officer],
    defaultOfficerId: officer.id,
    fileNumberPattern: "",
    copyTo: suggestedCopyTo.map((text) => newCopyToEntry(text)),
  }
}

export function toProfileInput(profile: OfficeProfile): OfficeProfileInput {
  return {
    officeName: profile.officeName,
    address: profile.address,
    place: profile.place,
    officers: profile.officers,
    defaultOfficerId: profile.defaultOfficerId,
    fileNumberPattern: profile.fileNumberPattern,
    copyTo: profile.copyTo,
  }
}

/** The saved profile, or null when the office has not saved one yet. */
export async function getOfficeProfile(): Promise<OfficeProfile | null> {
  return (await db.officeProfile.get("default")) ?? null
}

/**
 * Saves the profile, trimming spaces and dropping empty officers and "Copy to"
 * lines. If the default officer was dropped, the first officer becomes default.
 */
export async function saveOfficeProfile(input: OfficeProfileInput) {
  const trim = (text: BilingualText) => ({
    en: text.en.trim(),
    ml: text.ml.trim(),
  })

  const officers = input.officers
    .map((officer) => ({
      id: officer.id,
      name: trim(officer.name),
      designation: trim(officer.designation),
    }))
    .filter((officer) => !isBlankOfficer(officer))
  const defaultOfficerId = officers.some(
    (officer) => officer.id === input.defaultOfficerId
  )
    ? input.defaultOfficerId
    : (officers[0]?.id ?? "")

  const profile: OfficeProfile = {
    id: "default",
    officeName: trim(input.officeName),
    address: trim(input.address),
    place: trim(input.place),
    officers,
    defaultOfficerId,
    fileNumberPattern: input.fileNumberPattern.trim(),
    copyTo: input.copyTo
      .map((entry) => ({ id: entry.id, ...trim(entry) }))
      .filter((entry) => entry.en || entry.ml),
    updatedAt: Date.now(),
  }
  await db.officeProfile.put(profile)
  return profile
}

/**
 * What an order in `language` still needs from the profile, as field labels.
 * Empty when the profile is ready for that language.
 */
export function missingProfileFields(
  profile: OfficeProfileInput,
  language: DocumentLanguage
) {
  const missing = bilingualFields
    .filter(({ key, required }) => required && !profile[key][language].trim())
    .map(({ label }) => label)

  const officers = profile.officers.filter((o) => !isBlankOfficer(o))
  const incomplete = (officer: Officer) =>
    !officer.name[language].trim() || !officer.designation[language].trim()
  if (officers.length === 0 || officers.some(incomplete)) {
    missing.push("Issuing officers")
  }

  if (!profile.fileNumberPattern.trim()) missing.push("File number pattern")

  const copyTo = profile.copyTo.filter(
    (entry) => entry.en.trim() || entry.ml.trim()
  )
  if (copyTo.length === 0 || copyTo.some((entry) => !entry[language].trim())) {
    missing.push("Copy to list")
  }
  return missing
}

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
