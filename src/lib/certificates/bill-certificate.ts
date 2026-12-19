/**
 * The bill certificate: the page of "Certified that…" statements a DDO
 * attaches to a salary or claim bill. The office heading and DDO code, a
 * "CERTIFICATES" title, the ticked statements numbered, then the place,
 * date and the officer who signs. English only.
 *
 * A preset (`bill-certificate-presets.ts`) gives only the statements; the
 * clerk ticks, edits, reorders or adds to them. Each "......" of a statement
 * is a blank with a box of its own: what is typed there prints in its place,
 * and an empty blank prints as a dotted line to fill by hand.
 */

import { formatDate, isIsoDate, todayIso } from "@/lib/dates"
import { db, type Office, type OfficeProfile, type Officer } from "@/lib/db"
import {
  orMissing,
  type DocBlock,
  type DocModel,
  type InlineText,
} from "@/lib/doc-blocks"
import { defineDocument } from "@/lib/documents/definition"
import { exportFileName } from "@/lib/export-document"
import { findOffice, findOfficer } from "@/lib/office-profile"
import { getCertificatePreset } from "@/lib/certificates/bill-certificate-presets"

export const billCertificateTypeId = "bill-certificate"

/** The preset a new certificate starts with. */
export const defaultCertificatePreset = "salary-bill"

/** One statement of the certificate, as the clerk has it. */
export interface CertificateLine {
  /** Keeps the line's place while it is dragged; not printed. */
  id: string
  text: string
  /** Printed only when ticked. */
  on: boolean
  /** What each blank ("......") of the text asks for, from the preset. */
  labels: string[]
  /** What is typed in each blank, in order; "" while empty. */
  blanks: string[]
}

export interface BillCertificateForm {
  presetId: string
  /** The saved office last picked, or "". */
  officeId: string
  officeName: string
  ddoCode: string
  place: string
  date: string
  /** The saved officer last picked, or "". */
  officerId: string
  officerName: string
  officerDesignation: string
  lines: CertificateLine[]
}

export type CertificateField =
  "officeName" | "officerName" | "officerDesignation" | "date" | "lines"

export type CertificateErrors = Partial<Record<CertificateField, string>>

const newLineId = () => crypto.randomUUID()

/**
 * A blank in a statement: "......" as the presets write it, or any run of
 * four dots or more the clerk types ("..." stays an ellipsis).
 */
const blankPattern = /\.{4,}/g

/** What prints for a blank left empty: a dotted line to fill by hand. */
export const emptyBlank = "............"

/** How many blanks `text` has. */
export function countBlanks(text: string) {
  return text.match(blankPattern)?.length ?? 0
}

/** What blank `index` of `line` asks for: its preset label, or "Blank 2". */
export function blankLabel(line: CertificateLine, index: number) {
  return line.labels[index]?.trim() || `Blank ${index + 1}`
}

/** A new line for a statement of the clerk's own. */
export function newCertificateLine(text = ""): CertificateLine {
  return { id: newLineId(), text, on: true, labels: [], blanks: [] }
}

/** The statements of preset `presetId`, ticked as the preset has them. */
export function presetLines(presetId: string): CertificateLine[] {
  return (getCertificatePreset(presetId)?.statements ?? []).map(
    (statement) => ({
      id: newLineId(),
      text: statement.text,
      on: statement.on,
      labels: statement.blanks ?? [],
      blanks: [],
    })
  )
}

/**
 * The statement as it prints: each blank replaced by what is typed in it,
 * or by a dotted line marked as a gap while it is empty.
 */
export function statementText(line: CertificateLine): InlineText {
  const text = line.text.trim()
  const parts = text.split(blankPattern)
  const content: InlineText = []
  parts.forEach((part, index) => {
    if (part) content.push(part)
    if (index === parts.length - 1) return
    const value = line.blanks[index]?.trim()
    content.push(value ? value : { text: emptyBlank, missing: true })
  })
  return content
}

/** The office and officer fields from a saved office and officer. */
export function pickedCertificateOffice(office: Office) {
  return {
    officeId: office.id,
    officeName: office.name.en,
    place: office.place.en,
  }
}

export function pickedCertificateOfficer(officer: Officer) {
  return {
    officerId: officer.id,
    officerName: officer.name.en,
    officerDesignation: officer.designation.en,
  }
}

function profileDefaults(profile: OfficeProfile | null) {
  const office = profile && findOffice(profile)
  const officer = profile && findOfficer(profile)
  return {
    ...(office
      ? pickedCertificateOffice(office)
      : { officeId: "", officeName: "", place: "" }),
    ...(officer
      ? pickedCertificateOfficer(officer)
      : { officerId: "", officerName: "", officerDesignation: "" }),
  }
}

/** A new certificate with the profile's default office and officer. */
export function newCertificate(
  profile: OfficeProfile | null,
  presetId = defaultCertificatePreset,
  today = todayIso()
): BillCertificateForm {
  return {
    presetId,
    ...profileDefaults(profile),
    ddoCode: "",
    date: today,
    lines: presetLines(presetId),
  }
}

/** A saved (or carried) certificate with anything missing filled in. */
export function toCertificateForm(
  data: unknown,
  profile: OfficeProfile | null = null
): BillCertificateForm {
  const saved = (data ?? {}) as Partial<BillCertificateForm>
  const presetId = getCertificatePreset(saved.presetId)
    ? (saved.presetId as string)
    : defaultCertificatePreset
  const fresh = newCertificate(profile, presetId)
  return {
    ...fresh,
    ...saved,
    presetId,
    lines: Array.isArray(saved.lines)
      ? saved.lines.map((line) => ({
          id: line.id || newLineId(),
          text: line.text ?? "",
          on: line.on !== false,
          labels: Array.isArray(line.labels) ? line.labels : [],
          blanks: Array.isArray(line.blanks) ? line.blanks : [],
        }))
      : fresh.lines,
  }
}

/** The same certificate with another preset's statements. */
export function withPreset(
  form: BillCertificateForm,
  presetId: string
): BillCertificateForm {
  return { ...form, presetId, lines: presetLines(presetId) }
}

/**
 * Whether picking another preset loses something: a statement changed,
 * added, removed, moved, ticked differently from the preset, or a blank
 * filled in.
 */
export function linesChanged(form: BillCertificateForm) {
  const strip = (lines: CertificateLine[]) =>
    JSON.stringify(lines.map(({ text, on }) => ({ text: text.trim(), on })))
  return (
    strip(form.lines) !== strip(presetLines(form.presetId)) ||
    form.lines.some((line) => line.blanks.some((value) => value.trim()))
  )
}

/** A new certificate keeping the office, DDO code, officer and preset. */
export function startOverCertificate(
  form: BillCertificateForm,
  today = todayIso()
): BillCertificateForm {
  return {
    ...form,
    date: today,
    lines: presetLines(form.presetId),
  }
}

/** A copy of a saved certificate, dated today. */
export function copyCertificate(
  form: BillCertificateForm,
  today = todayIso()
): BillCertificateForm {
  return {
    ...form,
    date: today,
    lines: form.lines.map((line) => ({ ...line, id: newLineId() })),
  }
}

/** The statements that print: ticked and not empty. */
export function printedLines(form: BillCertificateForm) {
  return form.lines
    .filter((line) => line.on && line.text.trim())
    .map(statementText)
}

export function validateCertificate(
  form: BillCertificateForm
): CertificateErrors {
  const errors: CertificateErrors = {}
  if (!form.officeName.trim()) errors.officeName = "Enter the office name."
  if (!form.officerName.trim()) {
    errors.officerName = "Enter the name of the officer who signs."
  }
  if (!form.officerDesignation.trim()) {
    errors.officerDesignation = "Enter the officer's designation."
  }
  if (!isIsoDate(form.date)) errors.date = "Enter the date."
  if (printedLines(form).length === 0) {
    errors.lines = "Tick at least one statement with text."
  } else if (form.lines.some((line) => line.on && !line.text.trim())) {
    errors.lines = "A ticked statement is empty. Type it, or untick it."
  }
  return errors
}

export const countCertificateErrors = (errors: CertificateErrors) =>
  Object.keys(errors).length

/** The certificate as it prints. */
export function certificateText(form: BillCertificateForm): DocModel {
  const statements = printedLines(form)
  const blocks: DocBlock[] = [
    {
      type: "paragraph",
      align: "center",
      bold: true,
      content: [orMissing(form.officeName.toUpperCase(), "office name")],
    },
  ]
  if (form.ddoCode.trim()) {
    blocks.push({
      type: "paragraph",
      align: "center",
      content: [`DDO Code: ${form.ddoCode.trim()}`],
    })
  }
  blocks.push(
    {
      type: "paragraph",
      align: "center",
      bold: true,
      underline: true,
      spaceBefore: 1,
      content: [statements.length === 1 ? "CERTIFICATE" : "CERTIFICATES"],
    },
    {
      type: "list",
      title: "",
      items: statements,
      spaceBefore: 1,
    },
    {
      type: "paragraph",
      spaceBefore: 2,
      content: ["Place: ", form.place.trim()],
    },
    {
      type: "paragraph",
      content: ["Date: ", isIsoDate(form.date) ? formatDate(form.date) : ""],
    },
    {
      type: "signature",
      spaceBefore: 1,
      lines: [
        [orMissing(form.officerName, "officer's name")],
        [orMissing(form.officerDesignation, "designation")],
      ],
    }
  )
  return { language: "en", blocks }
}

export function presetTitle(presetId: string) {
  return getCertificatePreset(presetId)?.title ?? "Bill certificate"
}

/** "Bill certificate Monthly salary bill 19.12.2026". */
export function certificateFileName(form: BillCertificateForm) {
  return exportFileName(
    "Bill certificate",
    presetTitle(form.presetId),
    isIsoDate(form.date) ? formatDate(form.date) : ""
  )
}

/** What the Saved documents list shows as its title. */
export function certificateTitle(form: BillCertificateForm) {
  return `Bill certificate · ${presetTitle(form.presetId)}`
}

export const billCertificate = defineDocument<BillCertificateForm>({
  typeId: billCertificateTypeId,
  canEditText: true,
  toForm: toCertificateForm,
  toText: certificateText,
  fileName: certificateFileName,
  // No file number: the Saved documents list shows the title instead.
  summary: (form) => ({
    reference: "",
    date: form.date,
    people: [],
    keywords: [
      presetTitle(form.presetId),
      form.officeName,
      form.ddoCode,
      "certificate",
    ],
  }),
})

export type CertificateSaveResult =
  { ok: true; id: string } | { ok: false; errors: CertificateErrors }

/** Saves the certificate as a new saved document, or over saved one `id`. */
export function saveCertificate(
  input: BillCertificateForm,
  id?: string
): Promise<CertificateSaveResult> {
  return db.transaction("rw", db.documents, async () => {
    const errors = validateCertificate(input)
    if (countCertificateErrors(errors) > 0)
      return { ok: false as const, errors }
    const now = Date.now()
    const existing = id ? await db.documents.get(id) : undefined
    const form: BillCertificateForm = {
      ...input,
      lines: input.lines.map((line) => ({
        ...line,
        // Only as many blanks as the text has, without stray spaces.
        blanks: line.blanks
          .slice(0, countBlanks(line.text))
          .map((value) => value.trim()),
      })),
      officeName: input.officeName.trim(),
      ddoCode: input.ddoCode.trim(),
      place: input.place.trim(),
      officerName: input.officerName.trim(),
      officerDesignation: input.officerDesignation.trim(),
    }
    const document = {
      id: existing?.id ?? crypto.randomUUID(),
      type: billCertificateTypeId,
      title: certificateTitle(form),
      language: "en" as const,
      data: form,
      ...(existing?.edited && { edited: existing.edited }),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await db.documents.put(document)
    return { ok: true as const, id: document.id }
  })
}
