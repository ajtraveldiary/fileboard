/**
 * The parts every proceeding prints the same way, in English or Malayalam,
 * in the Manual of Office Procedure layout:
 *
 *   "PROCEEDINGS OF THE MEDICAL OFFICER, / COMMUNITY HEALTH CENTRE,
 *   PALLICKAL" (in Malayalam the office first, then "… ഓഫീസറുടെ
 *   നടപടിക്രമം") → (Present: …) → Subject → Read → No. / Date between two
 *   rules → [the proceeding's own text] → signature → Copy to.
 *
 * Whatever the clerk has not filled in yet shows as a "[gap]".
 */

import { formatDate, isIsoDate } from "@/lib/dates"
import type { DocumentLanguage } from "@/lib/db"
import {
  missing,
  orMissing,
  type Align,
  type DocBlock,
  type Inline,
  type InlineText,
} from "@/lib/doc-blocks"
import { genitiveMl } from "@/lib/malayalam"
import { orderFileNumber, type ProceedingsForm } from "@/lib/proceedings"

interface ProceedingsWording {
  /** The two heading lines: whose proceedings, and the office. */
  heading: (designation: Inline, office: Inline) => [InlineText, InlineText]
  present: (name: Inline) => InlineText
  subject: string
  read: string
  no: string
  date: string
  copyTo: string
  /** Body text: Malayalam is left-aligned, since its long words leave wide
   * gaps in justified lines. */
  bodyAlign: Align
  gaps: {
    office: string
    officer: string
    designation: string
    fileNo: string
    date: string
    subject: string
  }
}

const wording: Record<DocumentLanguage, ProceedingsWording> = {
  en: {
    heading: (designation, office) => [
      ["PROCEEDINGS OF THE ", upper(designation), ","],
      [upper(office)],
    ],
    present: (name) => ["(Present: ", name, ")"],
    subject: "Subject:",
    read: "Read:",
    no: "No. ",
    date: "Date: ",
    copyTo: "Copy to:",
    bodyAlign: "justify",
    gaps: {
      office: "office name",
      officer: "officer's name",
      designation: "officer's designation",
      fileNo: "file number",
      date: "date",
      subject: "subject",
    },
  },
  ml: {
    heading: (designation, office) => [
      [office],
      [
        typeof designation === "string" ? genitiveMl(designation) : designation,
        " നടപടിക്രമം",
      ],
    ],
    present: (name) => ["(ഹാജർ: ", name, ")"],
    subject: "വിഷയം:",
    read: "സൂചന:",
    no: "നം. ",
    date: "തീയതി: ",
    copyTo: "പകർപ്പ്:",
    bodyAlign: "left",
    gaps: {
      office: "ഓഫീസിന്റെ പേര്",
      officer: "ഓഫീസറുടെ പേര്",
      designation: "ഓഫീസറുടെ തസ്തിക",
      fileNo: "ഫയൽ നമ്പർ",
      date: "തീയതി",
      subject: "വിഷയം",
    },
  },
}

/** Upper-cases text, leaving gaps as they are. */
function upper(part: Inline): Inline {
  return typeof part === "string" ? part.toUpperCase() : part
}

/** Text in italics, gaps included. */
function italic(content: InlineText): InlineText {
  return content.map((part) =>
    typeof part === "string"
      ? { text: part, italic: true }
      : { ...part, italic: true }
  )
}

/**
 * The office with its place, as the heading and the body name it:
 * "Community Health Centre, Pallickal", "പള്ളിക്കൽ സാമൂഹികാരോഗ്യ കേന്ദ്രം".
 * A name that already has the place in it is left as it is.
 */
export function officeWithPlace(form: ProceedingsForm): string {
  const { language, office } = form
  const name = office.name[language].trim()
  const place = office.place[language].trim()
  if (!name || !place || name.toLowerCase().includes(place.toLowerCase())) {
    return name
  }
  return language === "ml" ? `${place} ${name}` : `${name}, ${place}`
}

/** A date as printed ("05.03.2026"), or a gap. */
export function dateOrGap(iso: string, gap: string): Inline {
  return iso && isIsoDate(iso) ? formatDate(iso) : missing(gap)
}

/** The officer who signs: name and designation, or gaps. */
function signedBy(form: ProceedingsForm) {
  const { language, officer } = form
  const gaps = wording[language].gaps
  return {
    name: orMissing(officer.name[language], gaps.officer),
    designation: orMissing(officer.designation[language], gaps.designation),
  }
}

/**
 * The top of the order: the heading, the office's address (when it has
 * one), (Present: …), Subject, the `references` as the Read list (left out
 * when empty), and No. / Date.
 */
export function proceedingsHead(
  form: ProceedingsForm,
  references: string[]
): DocBlock[] {
  const { language, office } = form
  const words = wording[language]
  const { gaps } = words
  const officer = signedBy(form)

  const blocks: DocBlock[] = words
    .heading(officer.designation, orMissing(officeWithPlace(form), gaps.office))
    .map((content) => ({
      type: "paragraph",
      content,
      align: "center",
      bold: true,
    }))
  const address = office.address[language].trim()
  for (const line of address.split("\n").filter((text) => text.trim())) {
    blocks.push({ type: "paragraph", content: [line.trim()], align: "center" })
  }

  blocks.push(
    {
      type: "paragraph",
      content: italic(words.present(officer.name)),
      align: "center",
    },
    {
      type: "labelled",
      label: words.subject,
      items: [[orMissing(form.subject, gaps.subject)]],
      spaceBefore: 1,
    }
  )

  if (references.length > 0) {
    blocks.push({
      type: "labelled",
      label: words.read,
      items: references.map((line) => [line]),
      spaceBefore: 0.5,
    })
  }

  const fileNumber = form.fileNo.trim() ? orderFileNumber(form) : ""
  blocks.push({
    type: "split-line",
    left: [words.no, orMissing(fileNumber, gaps.fileNo)],
    right: [words.date, dateOrGap(form.orderDate, gaps.date)],
    spaceBefore: 1,
  })
  return blocks
}

/**
 * A paragraph of the order's body: the first line indented, unless
 * `indent` is false (a closing line after a table).
 */
export function bodyParagraph(
  language: DocumentLanguage,
  content: InlineText,
  spaceBefore: number,
  indent = true
): DocBlock {
  return {
    type: "paragraph",
    content,
    align: wording[language].bodyAlign,
    ...(indent && { indentFirstLine: true }),
    spaceBefore,
  }
}

/** The bottom of the order: the signature, then Copy to (when it has lines). */
export function proceedingsEnd(form: ProceedingsForm): DocBlock[] {
  const officer = signedBy(form)
  const blocks: DocBlock[] = [
    {
      type: "signature",
      lines: [[officer.name], [officer.designation]],
      spaceBefore: 3,
    },
  ]
  const copyTo = form.copyTo.map((line) => line.trim()).filter(Boolean)
  if (copyTo.length > 0) {
    blocks.push({
      type: "list",
      title: wording[form.language].copyTo,
      items: copyTo.map((line) => [line]),
      spaceBefore: 1,
    })
  }
  return blocks
}
