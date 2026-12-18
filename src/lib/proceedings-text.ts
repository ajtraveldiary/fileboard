/**
 * The parts every proceeding prints the same way, in English or Malayalam,
 * in the Manual of Office Procedure layout:
 *
 *   office heading → "Proceedings of the …" → (Present: …) → Sub → Read →
 *   No. / Dated → [the proceeding's own preamble] → ORDER → [its own order
 *   text] → signature → Copy to.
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
import { orderFileNumber, type ProceedingsForm } from "@/lib/proceedings"

interface ProceedingsWording {
  proceedingsOf: (designation: Inline, place: Inline) => InlineText
  present: (name: Inline) => InlineText
  sub: string
  read: string
  no: string
  dated: string
  orderHeading: string
  copyTo: string
  /** Body text: Malayalam is left-aligned, since its long words leave wide
   * gaps in justified lines. */
  bodyAlign: Align
  gaps: {
    office: string
    place: string
    officer: string
    designation: string
    fileNo: string
    date: string
    subject: string
  }
}

const wording: Record<DocumentLanguage, ProceedingsWording> = {
  en: {
    proceedingsOf: (designation, place) => [
      "PROCEEDINGS OF THE ",
      upper(designation),
      ", ",
      upper(place),
    ],
    present: (name) => ["(Present: ", name, ")"],
    sub: "Sub:",
    read: "Read:",
    no: "No. ",
    dated: "Dated: ",
    orderHeading: "ORDER",
    copyTo: "Copy to:",
    bodyAlign: "justify",
    gaps: {
      office: "office name",
      place: "place",
      officer: "officer's name",
      designation: "officer's designation",
      fileNo: "file number",
      date: "date",
      subject: "subject",
    },
  },
  ml: {
    proceedingsOf: (designation, place) => [
      designation,
      ", ",
      place,
      " അവർകളുടെ നടപടിക്രമം",
    ],
    present: (name) => ["(ഹാജർ: ", name, ")"],
    sub: "വിഷയം:",
    read: "സൂചന:",
    no: "നം. ",
    dated: "തീയതി: ",
    orderHeading: "ഉത്തരവ്",
    copyTo: "പകർപ്പ്:",
    bodyAlign: "left",
    gaps: {
      office: "ഓഫീസിന്റെ പേര്",
      place: "സ്ഥലം",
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
 * The top of the order: office heading and address, "Proceedings of the …",
 * (Present: …), Sub, the `references` as the Read list (left out when
 * empty), and No. / Dated.
 */
export function proceedingsHead(
  form: ProceedingsForm,
  references: string[]
): DocBlock[] {
  const { language, office } = form
  const words = wording[language]
  const { gaps } = words
  const officer = signedBy(form)

  const blocks: DocBlock[] = [
    {
      type: "paragraph",
      content: [upper(orMissing(office.name[language], gaps.office))],
      align: "center",
      bold: true,
    },
  ]
  const address = office.address[language].trim()
  for (const line of address.split("\n").filter((text) => text.trim())) {
    blocks.push({ type: "paragraph", content: [line.trim()], align: "center" })
  }

  blocks.push(
    {
      type: "paragraph",
      content: words.proceedingsOf(
        officer.designation,
        orMissing(office.place[language], gaps.place)
      ),
      align: "center",
      bold: true,
      spaceBefore: 1,
    },
    {
      type: "paragraph",
      content: words.present(officer.name),
      align: "center",
    },
    {
      type: "labelled",
      label: words.sub,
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
    right: [words.dated, dateOrGap(form.orderDate, gaps.date)],
    spaceBefore: 1,
  })
  return blocks
}

/** A paragraph of the order's body, first line indented. */
export function bodyParagraph(
  language: DocumentLanguage,
  text: string,
  spaceBefore: number
): DocBlock {
  return {
    type: "paragraph",
    content: [text],
    align: wording[language].bodyAlign,
    indentFirstLine: true,
    spaceBefore,
  }
}

/** "ORDER", centred, between the preamble and what is ordered. */
export function orderHeading(language: DocumentLanguage): DocBlock {
  return {
    type: "paragraph",
    content: [wording[language].orderHeading],
    align: "center",
    bold: true,
    underline: true,
    spaceBefore: 1,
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
