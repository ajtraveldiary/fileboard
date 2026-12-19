/**
 * What every proceeding shares, whatever it orders: the language, the
 * office it is issued from, the officer who signs, the file number and
 * date, the subject, the "Read" list, who the order is addressed "To" and
 * the "Copy to" list. A proceeding's own
 * form adds its fields to `ProceedingsForm` (the annual increment order adds
 * its employees).
 */

import { isIsoDate, todayIso } from "@/lib/dates"
import {
  db,
  type BilingualText,
  type DocumentLanguage,
  type Office,
  type Officer,
  type OfficeProfile,
  type SavedDocument,
} from "@/lib/db"
import {
  emptyOfficeForm,
  emptyOfficerForm,
  findOffice,
  findOfficer,
  formatFileNumber,
  getOfficeProfile,
  saveOffice,
  saveOfficer,
  toOfficeForm,
  toOfficerForm,
  type OfficeForm,
  type OfficerForm,
} from "@/lib/office-profile"

export interface ProceedingsForm {
  language: DocumentLanguage
  /**
   * The saved office last picked, or "". Its file number pattern applies
   * while `office` still has its name.
   */
  officeId: string
  /**
   * The office the order is issued from, kept with the order: picked from
   * the office profile or typed in. A typed office has no file number
   * pattern, so `fileNo` is then the whole file number.
   */
  office: OfficeForm
  /** The saved officer last picked, or "". */
  officerId: string
  /** The officer who signs the order, kept with the order. */
  officer: OfficerForm
  /** Add the typed office to the office profile when the order is saved. */
  officeToProfile: boolean
  /** Add the typed officer to the office profile when the order is saved. */
  officerToProfile: boolean
  /**
   * Fills `{no}` of the office's file number pattern; with no pattern, the
   * whole file number ("A1-1234/2026/DMO").
   */
  fileNo: string
  /** Fills `{year}`. */
  fileYear: string
  orderDate: string
  subject: string
  /** The "Read" list, in the order's language. */
  references: string[]
  /**
   * The main recipient (or recipients) of the order, printed as "To:" under
   * the signature, in the order's language.
   */
  to: string[]
  /** The "Copy to" list, in the order's language. */
  copyTo: string[]
}

/** The shared fields a problem can be marked on. */
export type ProceedingsField =
  | "officeName"
  | "officePlace"
  | "officerName"
  | "officerDesignation"
  | "fileNo"
  | "fileYear"
  | "orderDate"
  | "subject"
  | "references"
  | "to"
  | "copyTo"

export type ProceedingsErrors = Partial<Record<ProceedingsField, string>>

/** What a kind of proceeding starts with: its subject, "Read" and "To" lines. */
export interface ProceedingsDefaults {
  subject: Record<DocumentLanguage, string>
  references: Record<DocumentLanguage, string[]>
  to: Record<DocumentLanguage, string[]>
}

export const languageName: Record<DocumentLanguage, string> = {
  en: "English",
  ml: "Malayalam",
}

/** The usual main recipients, offered in the "To" list of every order. */
export const suggestedTo: BilingualText[] = [
  { en: "The employee concerned.", ml: "ബന്ധപ്പെട്ട ജീവനക്കാരൻ / ജീവനക്കാരി." },
  { en: "The employees concerned.", ml: "ബന്ധപ്പെട്ട ജീവനക്കാർ." },
]

// ---------------------------------------------------------------------------
// Office and officer.

/** The office profile's "Copy to" lines in `language`. */
export function profileCopyTo(
  profile: OfficeProfile | null,
  language: DocumentLanguage
) {
  return (profile?.copyTo ?? [])
    .map((entry) => entry[language].trim())
    .filter(Boolean)
}

/** An office picked from the office profile, copied into the order. */
export function pickedOffice(office: Office) {
  return { officeId: office.id, office: toOfficeForm(office) }
}

/** An officer picked from the office profile, copied into the order. */
export function pickedOfficer(officer: Officer) {
  return { officerId: officer.id, officer: toOfficerForm(officer) }
}

/**
 * The order's office after its name in the order's language is typed. The
 * office last picked stays remembered: while the name is still that office's
 * own (or it has none in this language), its file number pattern applies.
 * Any other name is an office typed in for this order, with no pattern, so a
 * typo fixed back brings the pattern back.
 */
export function typedOfficeName(
  form: ProceedingsForm,
  profile: OfficeProfile | null,
  name: string
): Pick<ProceedingsForm, "office"> {
  const lang = form.language
  const saved = profile?.offices.find((item) => item.id === form.officeId)
  const savedName = saved?.name[lang].trim() ?? ""
  const same = saved && (!savedName || savedName === name.trim())
  return {
    office: {
      ...form.office,
      name: { ...form.office.name, [lang]: name },
      fileNumberPattern: same ? saved.fileNumberPattern : "",
    },
  }
}

/**
 * Whether the order's office is not in the office profile: no saved office
 * has its name in the order's language. False while the name is empty.
 */
export function isNewOffice(
  form: ProceedingsForm,
  profile: OfficeProfile | null
) {
  const name = form.office.name[form.language].trim()
  return (
    name !== "" &&
    !(profile?.offices ?? []).some(
      (office) => office.name[form.language].trim() === name
    )
  )
}

/** Whether the order's officer is not in the office profile, by name. */
export function isNewOfficer(
  form: ProceedingsForm,
  profile: OfficeProfile | null
) {
  const name = form.officer.name[form.language].trim()
  return (
    name !== "" &&
    !(profile?.officers ?? []).some(
      (officer) => officer.name[form.language].trim() === name
    )
  )
}

/** The profile's office and officer `ids` point to (else its defaults). */
function profileOfficeAndOfficer(
  profile: OfficeProfile | null,
  ids: { officeId?: string; officerId?: string } = {}
) {
  const office = profile && findOffice(profile, ids.officeId)
  const officer = profile && findOfficer(profile, ids.officerId)
  return {
    ...(office
      ? pickedOffice(office)
      : { officeId: "", office: emptyOfficeForm() }),
    ...(officer
      ? pickedOfficer(officer)
      : { officerId: "", officer: emptyOfficerForm() }),
  }
}

// ---------------------------------------------------------------------------
// New, saved, start over, language.

/** The shared part of a new order, with the profile's office and officer. */
export function newProceedings(
  profile: OfficeProfile | null,
  defaults: ProceedingsDefaults,
  language: DocumentLanguage = "en",
  today = todayIso()
): ProceedingsForm {
  return {
    language,
    ...profileOfficeAndOfficer(profile),
    officeToProfile: false,
    officerToProfile: false,
    fileNo: "",
    fileYear: today.slice(0, 4),
    orderDate: today,
    subject: defaults.subject[language],
    references: defaults.references[language],
    to: defaults.to[language],
    copyTo: profileCopyTo(profile, language),
  }
}

/**
 * The office and officer of a saved order. Orders saved before they kept
 * their own get them from `profile`, by the ids they saved; otherwise
 * nothing is added.
 */
export function savedOfficeAndOfficer(
  saved: Partial<ProceedingsForm>,
  profile: OfficeProfile | null
): Partial<ProceedingsForm> {
  const fromProfile = profileOfficeAndOfficer(profile, saved)
  return {
    ...(!saved.office && {
      officeId: fromProfile.officeId,
      office: fromProfile.office,
    }),
    ...(!saved.officer && {
      officerId: fromProfile.officerId,
      officer: fromProfile.officer,
    }),
  }
}

/**
 * What "Start over" keeps: the office, the officer and the "Copy to" lines,
 * which stay the same from order to order.
 */
export function keptOnStartOver(form: ProceedingsForm) {
  return {
    officeId: form.officeId,
    office: form.office,
    officerId: form.officerId,
    officer: form.officer,
    copyTo: form.copyTo,
  } satisfies Partial<ProceedingsForm>
}

/**
 * What an order takes to another preset: everything but its subject and
 * "Read" list, which belong to the preset. "To" goes along only when the
 * clerk changed it. From a saved order the file number is cleared and the
 * date is today, since it becomes a new order.
 */
export function carriedToPreset(
  form: ProceedingsForm,
  defaults: ProceedingsDefaults,
  fromSaved: boolean,
  today = todayIso()
): Partial<ProceedingsForm> {
  const ownTo = !sameLines(form.to, defaults.to[form.language])
  return {
    language: form.language,
    officeId: form.officeId,
    office: form.office,
    officerId: form.officerId,
    officer: form.officer,
    officeToProfile: form.officeToProfile,
    officerToProfile: form.officerToProfile,
    fileNo: fromSaved ? "" : form.fileNo,
    fileYear: fromSaved ? today.slice(0, 4) : form.fileYear,
    orderDate: fromSaved ? today : form.orderDate,
    ...(ownTo && { to: form.to }),
    copyTo: form.copyTo,
  }
}

/**
 * `next` with its subject written again by `autoSubject`, while the clerk
 * has not changed the subject of `previous` by hand.
 */
export function followAutoSubject<Form extends ProceedingsForm>(
  autoSubject: (form: Form) => string
) {
  return (previous: Form, next: Form): Form => {
    const following =
      next.subject === previous.subject &&
      previous.subject === autoSubject(previous)
    return following ? { ...next, subject: autoSubject(next) } : next
  }
}

export const sameLines = (a: string[], b: string[]) =>
  a.length === b.length && a.every((line, index) => line === b[index])

/**
 * Switches the order's language. The subject, "Read", "To" and "Copy to" lists
 * follow along while they are still the defaults; text the clerk changed
 * is kept.
 */
export function switchLanguage<Form extends ProceedingsForm>(
  form: Form,
  profile: OfficeProfile | null,
  language: DocumentLanguage,
  defaults: ProceedingsDefaults
): Form {
  const from = form.language
  if (from === language) return form
  return {
    ...form,
    language,
    subject:
      form.subject === defaults.subject[from]
        ? defaults.subject[language]
        : form.subject,
    references: sameLines(form.references, defaults.references[from])
      ? defaults.references[language]
      : form.references,
    to: sameLines(form.to, defaults.to[from]) ? defaults.to[language] : form.to,
    copyTo: sameLines(form.copyTo, profileCopyTo(profile, from))
      ? profileCopyTo(profile, language)
      : form.copyTo,
  }
}

// ---------------------------------------------------------------------------
// File number and checks.

/** Whether the file number has a year box: its pattern has `{year}`. */
export function usesFileYear(form: ProceedingsForm) {
  return form.office.fileNumberPattern.includes("{year}")
}

/**
 * The order's file number, e.g. "A1-1234/2026/DMO": the office's pattern
 * filled in ("…" for a number not entered yet), or with no pattern the
 * number as typed.
 */
export function orderFileNumber(form: ProceedingsForm) {
  const pattern = form.office.fileNumberPattern
  if (!pattern) return form.fileNo.trim()
  return formatFileNumber(pattern, {
    no: form.fileNo.trim() || "…",
    year: Number(form.fileYear) || new Date().getFullYear(),
  })
}

/** Problems with the shared fields, by field. */
export function validateProceedings(form: ProceedingsForm): ProceedingsErrors {
  const errors: ProceedingsErrors = {}
  const inLanguage = languageName[form.language]
  const lang = form.language

  if (!form.office.name[lang].trim()) {
    errors.officeName = `Enter the office name in ${inLanguage}.`
  }
  if (!form.office.place[lang].trim()) {
    errors.officePlace = `Enter the place in ${inLanguage}.`
  }
  if (!form.officer.name[lang].trim()) {
    errors.officerName = `Enter the officer's name in ${inLanguage}.`
  }
  if (!form.officer.designation[lang].trim()) {
    errors.officerDesignation = `Enter the designation in ${inLanguage}.`
  }

  if (!form.fileNo.trim()) errors.fileNo = "Enter the file number."
  if (usesFileYear(form) && !/^\d{4}$/.test(form.fileYear.trim())) {
    errors.fileYear = "Enter the year, e.g. 2026."
  }
  if (!isIsoDate(form.orderDate)) errors.orderDate = "Enter the date of order."
  if (!form.subject.trim()) errors.subject = "Enter the subject."
  if (!form.to.some((line) => line.trim())) {
    errors.to = "Add who the order is addressed to."
  }
  if (!form.copyTo.some((line) => line.trim())) {
    errors.copyTo = "Add at least one line."
  }
  return errors
}

// ---------------------------------------------------------------------------
// Saving.

export const trimText = (text: BilingualText) => ({
  en: text.en.trim(),
  ml: text.ml.trim(),
})

const cleanLines = (lines: string[]) =>
  lines.map((line) => line.trim()).filter(Boolean)

/**
 * The shared fields as they are saved: trimmed, with a typed office and
 * officer added to the office profile when ticked. Runs inside the save's
 * transaction, which must include `db.officeProfile`.
 */
export async function keepProceedings(input: ProceedingsForm): Promise<{
  fields: ProceedingsForm
  /** Typed office and officer added to the office profile (0 to 2). */
  addedToProfile: number
}> {
  const office: OfficeForm = {
    name: trimText(input.office.name),
    address: trimText(input.office.address),
    place: trimText(input.office.place),
    fileNumberPattern: input.office.fileNumberPattern,
  }
  const officer: OfficerForm = {
    name: trimText(input.officer.name),
    designation: trimText(input.officer.designation),
  }
  const profile = await getOfficeProfile()
  let { officeId, officerId } = input
  let addedToProfile = 0
  if (input.officeToProfile && isNewOffice(input, profile)) {
    const saved = await saveOffice(office)
    if (saved.ok) {
      officeId = saved.value.id
      addedToProfile++
    }
  }
  if (input.officerToProfile && isNewOfficer(input, profile)) {
    const saved = await saveOfficer(officer)
    if (saved.ok) {
      officerId = saved.value.id
      addedToProfile++
    }
  }
  return {
    fields: {
      language: input.language,
      officeId,
      office,
      officerId,
      officer,
      officeToProfile: false,
      officerToProfile: false,
      fileNo: input.fileNo.trim(),
      fileYear: input.fileYear.trim(),
      orderDate: input.orderDate,
      subject: input.subject.trim(),
      references: cleanLines(input.references),
      to: cleanLines(input.to),
      copyTo: cleanLines(input.copyTo),
    },
    addedToProfile,
  }
}

/**
 * Stores order `form` as a saved document: a new one, or document `id`
 * updated. Text edited by hand stays until it is rebuilt from the form.
 * Runs inside the save's transaction, which must include `db.documents`.
 */
export async function putProceedings(
  type: string,
  title: string,
  form: ProceedingsForm,
  id: string | undefined,
  now = Date.now()
): Promise<SavedDocument> {
  const existing = id ? await db.documents.get(id) : undefined
  const document: SavedDocument = {
    id: existing?.id ?? crypto.randomUUID(),
    type,
    title,
    language: form.language,
    data: form,
    ...(existing?.edited && { edited: existing.edited }),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }
  await db.documents.put(document)
  return document
}
