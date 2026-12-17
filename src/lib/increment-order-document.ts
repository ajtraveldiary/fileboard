/**
 * The annual increment proceedings as document blocks, in English or
 * Malayalam, in the Manual of Office Procedure layout:
 *
 *   office heading → "Proceedings of the …" → (Present: …) → Sub → Read →
 *   No. / Dated → preamble → ORDER with the employee table → signature →
 *   Copy to.
 *
 * Whatever the clerk has not filled in yet shows as a "[gap]".
 */

import { formatDate, isIsoDate } from "@/lib/dates"
import type { DocumentLanguage, OfficeProfile } from "@/lib/db"
import {
  missing,
  orMissing,
  type DocBlock,
  type DocModel,
  type Inline,
  type InlineText,
  type TableColumn,
} from "@/lib/doc-blocks"
import {
  orderFileNumber,
  rowFigures,
  type IncrementOrderForm,
  type IncrementRowForm,
} from "@/lib/increment-order"
import { findOffice, findOfficer } from "@/lib/office-profile"
import { formatRupees, getScale } from "@/lib/pay-scales"

interface Wording {
  proceedingsOf: (designation: Inline, place: Inline) => InlineText
  present: (name: Inline) => InlineText
  sub: string
  read: string
  no: string
  dated: string
  preamble: (one: boolean, female: boolean) => string
  orderHeading: string
  order: (one: boolean, female: boolean) => string
  copyTo: string
  columns: TableColumn[]
  title: { male: string; female: string }
  stagnation: (n: number) => string
  postponed: (days: number) => string
  gaps: {
    office: string
    place: string
    officer: string
    designation: string
    fileNo: string
    date: string
    subject: string
    name: string
    pen: string
    scale: string
    pay: string
  }
}

const columnWidths = [6, 28, 13, 12, 15, 11, 15]

const wording: Record<DocumentLanguage, Wording> = {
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
    preamble: (one) =>
      one
        ? "The employee of this office named below has completed the qualifying service for the annual increment in the scale of pay revised as per the Government Order read above."
        : "The employees of this office named below have completed the qualifying service for the annual increment in the scales of pay revised as per the Government Order read above.",
    orderHeading: "ORDER",
    order: (one) =>
      one
        ? "Sanction is hereby accorded to the employee named below to draw the annual increment as shown against the name, from the date noted."
        : "Sanction is hereby accorded to the employees named below to draw the annual increment as shown against each, from the dates noted.",
    copyTo: "Copy to:",
    columns: [
      { header: "Sl. No.", align: "center" },
      { header: "Name, designation and PEN" },
      { header: "Scale of pay (₹)", align: "center" },
      { header: "Present basic pay (₹)", align: "right" },
      { header: "Date of increment", align: "center" },
      { header: "Pay after increment (₹)", align: "right" },
      { header: "Date of next increment", align: "center" },
    ],
    title: { male: "Sri.", female: "Smt." },
    stagnation: (n) => `Stagnation increment No. ${n}`,
    postponed: (days) =>
      `Postponed by ${days} non-qualifying day${days === 1 ? "" : "s"}`,
    gaps: {
      office: "office name",
      place: "place",
      officer: "officer's name",
      designation: "officer's designation",
      fileNo: "file number",
      date: "date",
      subject: "subject",
      name: "name",
      pen: "PEN",
      scale: "scale",
      pay: "pay",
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
    preamble: (one, female) =>
      one
        ? `സൂചനയിലെ സർക്കാർ ഉത്തരവ് പ്രകാരം പരിഷ്കരിച്ച ശമ്പള സ്കെയിലിൽ, ഈ ഓഫീസിലെ താഴെ പേര് പറയുന്ന ${female ? "ജീവനക്കാരി" : "ജീവനക്കാരൻ"} വാർഷിക ഇൻക്രിമെന്റിനുള്ള യോഗ്യതാ സേവനം പൂർത്തിയാക്കിയിരിക്കുന്നു.`
        : "സൂചനയിലെ സർക്കാർ ഉത്തരവ് പ്രകാരം പരിഷ്കരിച്ച ശമ്പള സ്കെയിലുകളിൽ, ഈ ഓഫീസിലെ താഴെ പേര് പറയുന്ന ജീവനക്കാർ വാർഷിക ഇൻക്രിമെന്റിനുള്ള യോഗ്യതാ സേവനം പൂർത്തിയാക്കിയിരിക്കുന്നു.",
    orderHeading: "ഉത്തരവ്",
    order: (one, female) =>
      one
        ? `താഴെ പേര് പറയുന്ന ${female ? "ജീവനക്കാരിക്ക്" : "ജീവനക്കാരന്"} പേരിനു നേരെ കാണിച്ചിരിക്കുന്ന തീയതി മുതൽ വാർഷിക ഇൻക്രിമെന്റ് അനുവദിച്ച് ഉത്തരവാകുന്നു.`
        : "താഴെ പേര് പറയുന്ന ജീവനക്കാർക്ക് ഓരോരുത്തരുടെയും പേരിനു നേരെ കാണിച്ചിരിക്കുന്ന തീയതി മുതൽ വാർഷിക ഇൻക്രിമെന്റ് അനുവദിച്ച് ഉത്തരവാകുന്നു.",
    copyTo: "പകർപ്പ്:",
    columns: [
      { header: "ക്രമ നം.", align: "center" },
      { header: "പേര്, തസ്തിക, PEN" },
      { header: "ശമ്പള സ്കെയിൽ (₹)", align: "center" },
      { header: "നിലവിലെ ശമ്പളം (₹)", align: "right" },
      { header: "ഇൻക്രിമെന്റ് തീയതി", align: "center" },
      { header: "പുതിയ ശമ്പളം (₹)", align: "right" },
      { header: "അടുത്ത ഇൻക്രിമെന്റ് തീയതി", align: "center" },
    ],
    title: { male: "ശ്രീ.", female: "ശ്രീമതി." },
    stagnation: (n) => `${n}-ാം സ്റ്റാഗ്നേഷൻ ഇൻക്രിമെന്റ്`,
    postponed: (days) => `യോഗ്യതയില്ലാത്ത ${days} ദിവസം കാരണം മാറ്റിവച്ചു`,
    gaps: {
      office: "ഓഫീസിന്റെ പേര്",
      place: "സ്ഥലം",
      officer: "ഓഫീസറുടെ പേര്",
      designation: "ഓഫീസറുടെ തസ്തിക",
      fileNo: "ഫയൽ നമ്പർ",
      date: "തീയതി",
      subject: "വിഷയം",
      name: "പേര്",
      pen: "PEN",
      scale: "സ്കെയിൽ",
      pay: "ശമ്പളം",
    },
  },
}

/** Upper-cases text, leaving gaps as they are. */
function upper(part: Inline): Inline {
  return typeof part === "string" ? part.toUpperCase() : part
}

function dateOrGap(iso: string, gap: string): Inline {
  return iso && isIsoDate(iso) ? formatDate(iso) : missing(gap)
}

function payOrGap(text: string | number | null, gap: string): Inline {
  const value = typeof text === "number" ? text : Number(String(text).trim())
  return text !== null && String(text).trim() !== "" && Number.isInteger(value)
    ? formatRupees(value)
    : missing(gap)
}

/** Notes on the increment, shown in brackets under the employee's name. */
function remarks(row: IncrementRowForm, words: Wording): InlineText[] {
  const { calculation, overridden } = rowFigures(row)
  if (!calculation?.ok || overridden) return []
  const lines: InlineText[] = []
  if (calculation.kind === "stagnation" && calculation.stagnationNumber) {
    lines.push([`(${words.stagnation(calculation.stagnationNumber)})`])
  }
  const days = Number(row.nonQualifyingDays.trim() || 0)
  if (calculation.dateChanged && days > 0) {
    lines.push([`(${words.postponed(days)})`])
  }
  return lines
}

function employeeRow(
  row: IncrementRowForm,
  index: number,
  language: DocumentLanguage
): InlineText[][] {
  const words = wording[language]
  const figures = rowFigures(row)
  const scale = getScale(row.scaleCode)
  const title = row.gender ? `${words.title[row.gender]} ` : ""

  return [
    [[`${index + 1}`]],
    [
      [title, boldOrMissing(row.name[language], words.gaps.name)],
      [orMissing(row.designation[language], words.gaps.designation)],
      ["PEN: ", orMissing(row.pen, words.gaps.pen)],
      ...remarks(row, words),
    ],
    [[scale ? `${scale.min}-${scale.max}` : missing(words.gaps.scale)]],
    [[payOrGap(row.presentPay, words.gaps.pay)]],
    [[dateOrGap(figures.effectiveFrom, words.gaps.date)]],
    [[payOrGap(figures.newPay, words.gaps.pay)]],
    [[figures.nextDueFrom ? formatDate(figures.nextDueFrom) : "–"]],
  ]
}

/** A name in bold, or a gap. */
function boldOrMissing(value: string, what: string) {
  return value.trim()
    ? { text: value.trim(), bold: true }
    : { ...missing(what), bold: true }
}

/** The order as it will be printed. */
export function incrementOrderDocument(
  form: IncrementOrderForm,
  profile: OfficeProfile | null
): DocModel {
  const { language } = form
  const words = wording[language]
  const gaps = words.gaps
  const office = profile ? findOffice(profile, form.officeId) : undefined
  const officer = profile ? findOfficer(profile, form.officerId) : undefined
  const one = form.rows.length === 1
  const female = one && form.rows[0].gender === "female"

  const officeName = orMissing(office?.name[language] ?? "", gaps.office)
  const place = orMissing(office?.place[language] ?? "", gaps.place)
  const officerName = orMissing(officer?.name[language] ?? "", gaps.officer)
  const designation = orMissing(
    officer?.designation[language] ?? "",
    gaps.designation
  )

  const blocks: DocBlock[] = [
    {
      type: "paragraph",
      content: [upper(officeName)],
      align: "center",
      bold: true,
    },
  ]
  const address = office?.address[language].trim()
  if (address) {
    for (const line of address.split("\n").filter((text) => text.trim())) {
      blocks.push({
        type: "paragraph",
        content: [line.trim()],
        align: "center",
      })
    }
  }

  blocks.push(
    {
      type: "paragraph",
      content: words.proceedingsOf(designation, place),
      align: "center",
      bold: true,
      spaceBefore: 1,
    },
    {
      type: "paragraph",
      content: words.present(officerName),
      align: "center",
    },
    {
      type: "labelled",
      label: words.sub,
      items: [[orMissing(form.subject, gaps.subject)]],
      spaceBefore: 1,
    }
  )

  const references = form.references.map((line) => line.trim()).filter(Boolean)
  if (references.length > 0) {
    blocks.push({
      type: "labelled",
      label: words.read,
      items: references.map((line) => [line]),
      spaceBefore: 0.5,
    })
  }

  const fileNumber = form.fileNo.trim() ? orderFileNumber(form, profile) : ""
  blocks.push(
    {
      type: "split-line",
      left: [words.no, orMissing(fileNumber, gaps.fileNo)],
      right: [words.dated, dateOrGap(form.orderDate, gaps.date)],
      spaceBefore: 1,
    },
    {
      type: "paragraph",
      content: [words.preamble(one, female)],
      align: "justify",
      indentFirstLine: true,
      spaceBefore: 1,
    },
    {
      type: "paragraph",
      content: [words.orderHeading],
      align: "center",
      bold: true,
      underline: true,
      spaceBefore: 1,
    },
    {
      type: "paragraph",
      content: [words.order(one, female)],
      align: "justify",
      indentFirstLine: true,
      spaceBefore: 0.5,
    }
  )

  blocks.push({
    type: "table",
    columns: words.columns.map((column, index) => ({
      ...column,
      width: columnWidths[index],
    })),
    rows: form.rows.map((row, index) => employeeRow(row, index, language)),
    spaceBefore: 0.5,
  })

  blocks.push({
    type: "signature",
    lines: [[officerName], [designation]],
    spaceBefore: 3,
  })

  const copyTo = form.copyTo.map((line) => line.trim()).filter(Boolean)
  if (copyTo.length > 0) {
    blocks.push({
      type: "list",
      title: words.copyTo,
      items: copyTo.map((line) => [line]),
      spaceBefore: 1,
    })
  }

  return { language, blocks }
}
