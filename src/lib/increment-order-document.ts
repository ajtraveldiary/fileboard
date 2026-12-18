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
import type { DocumentLanguage } from "@/lib/db"
import {
  missing,
  orMissing,
  type Align,
  type DocBlock,
  type DocModel,
  type Inline,
  type InlineText,
  type TableColumn,
} from "@/lib/doc-blocks"
import {
  citesBasisOrder,
  defaultReferences,
  isAdditional,
  orderFileNumber,
  rowFigures,
  type CountedFrom,
  type IncrementOrderForm,
  type IncrementRowForm,
  type LeaveOnDue,
} from "@/lib/increment-order"
import { formatRupees, getScale } from "@/lib/pay-scales"

/**
 * Which increments the order sanctions: annual ones, part-time additional
 * ones (8, 15, 22, 27 years), or both.
 */
type Kinds = "annual" | "additional" | "both"

interface Wording {
  proceedingsOf: (designation: Inline, place: Inline) => InlineText
  present: (name: Inline) => InlineText
  sub: string
  read: string
  no: string
  dated: string
  /**
   * `paper` is the number of the pay revision order in the "Read" list, or
   * null when it is the only paper (or not in the list).
   */
  preamble: (
    one: boolean,
    female: boolean,
    paper: number | null,
    kinds: Kinds
  ) => string
  orderHeading: string
  order: (one: boolean, female: boolean, kinds: Kinds) => string
  copyTo: string
  /** Body text: Malayalam is left-aligned, since its long words leave wide
   * gaps in justified lines. */
  bodyAlign: Align
  columns: TableColumn[]
  title: { male: string; female: string }
  stagnation: (n: number) => string
  /** A part-time additional increment for `years` of qualifying service. */
  additional: (years: number) => string
  postponed: (days: number) => string
  /**
   * The first increment after joining, promotion or re-fixation on `date`;
   * `cite` points to the order that fixed the pay in the "Read" list.
   */
  countedFrom: Record<
    Exclude<CountedFrom, "increment" | "higherGrade">,
    (date: string, cite: Cite | null) => string
  >
  /**
   * A Time Bound Higher Grade from `date`. `oneYear`: the fixation gave more
   * than two increments, so the increment comes a year after the grade;
   * otherwise the increment date in the lower scale stays (Annexure VI
   * para 14).
   */
  higherGrade: (date: string, cite: Cite | null, oneYear: boolean) => string
  leave: Record<Exclude<LeaveOnDue, "none">, string>
  /** "Part-time Cat. I", under a part-time scale. */
  partTime: (category: string) => string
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

/**
 * Column shares, in percent. Each column is as wide as its longest word in
 * either language ("increment", "ഇൻക്രിമെന്റ്", a scale such as
 * "14800-22970", a date), so no word breaks in the middle; the name column
 * takes the rest.
 */
const columnWidths = [6, 24, 15, 12, 15, 13, 15]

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
    preamble: (one, _female, paper, kinds) => {
      const read = paper ? `read as paper ${paper} above` : "read above"
      const increment = incrementEn[kinds]
      return one
        ? `The employee of this office named below has completed the qualifying service for ${increment} in the scale of pay revised as per the Government Order ${read}.`
        : `The employees of this office named below have completed the qualifying service for ${increment} in the scales of pay revised as per the Government Order ${read}.`
    },
    orderHeading: "ORDER",
    order: (one, _female, kinds) =>
      one
        ? `Sanction is hereby accorded to the employee named below to draw ${incrementEn[kinds]} as shown against the name, from the date noted.`
        : `Sanction is hereby accorded to the employees named below to draw ${incrementEn[kinds]} as shown against each, from the dates noted.`,
    copyTo: "Copy to:",
    bodyAlign: "justify",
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
    additional: (years) =>
      `Additional increment on completing ${years} years of qualifying service; the date of annual increment is unchanged`,
    postponed: (days) =>
      `Postponed by ${days} non-qualifying day${days === 1 ? "" : "s"}`,
    countedFrom: {
      joining: (date) => `First increment after joining service on ${date}`,
      promotion: (date, cite) =>
        `First increment after promotion on ${date}${videEn(cite)}`,
      refixation: (date, cite) =>
        `First increment after re-fixation of pay on ${date} under Rule 28A, Part I KSR${videEn(cite)}`,
    },
    higherGrade: (date, cite, oneYear) =>
      `Time Bound Higher Grade from ${date}${videEn(cite)}; ${
        oneYear
          ? "increment after one year in the grade"
          : "increment date unchanged"
      }`,
    leave: {
      leave: "Falls due during leave; to be drawn in the leave salary",
      lwa: "On leave without allowances; the increased pay to be drawn from the date of rejoining duty",
    },
    partTime: (category) => `Part-time Cat. ${category}`,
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
    preamble: (one, female, paper, kinds) => {
      const read = paper ? `സൂചന (${paper})-ലെ` : "സൂചനയിലെ"
      const increment = forIncrementMl[kinds]
      return one
        ? `${read} സർക്കാർ ഉത്തരവ് പ്രകാരം പരിഷ്കരിച്ച ശമ്പള സ്കെയിലിൽ, ഈ ഓഫീസിലെ താഴെ പേര് പറയുന്ന ${female ? "ജീവനക്കാരി" : "ജീവനക്കാരൻ"} ${increment} യോഗ്യതാ സേവനം പൂർത്തിയാക്കിയിരിക്കുന്നു.`
        : `${read} സർക്കാർ ഉത്തരവ് പ്രകാരം പരിഷ്കരിച്ച ശമ്പള സ്കെയിലുകളിൽ, ഈ ഓഫീസിലെ താഴെ പേര് പറയുന്ന ജീവനക്കാർ ${increment} യോഗ്യതാ സേവനം പൂർത്തിയാക്കിയിരിക്കുന്നു.`
    },
    orderHeading: "ഉത്തരവ്",
    order: (one, female, kinds) =>
      one
        ? `താഴെ പേര് പറയുന്ന ${female ? "ജീവനക്കാരിക്ക്" : "ജീവനക്കാരന്"} പേരിനു നേരെ കാണിച്ചിരിക്കുന്ന തീയതി മുതൽ ${incrementMl[kinds]} അനുവദിച്ച് ഉത്തരവാകുന്നു.`
        : `താഴെ പേര് പറയുന്ന ജീവനക്കാർക്ക് ഓരോരുത്തരുടെയും പേരിനു നേരെ കാണിച്ചിരിക്കുന്ന തീയതി മുതൽ ${incrementMl[kinds]} അനുവദിച്ച് ഉത്തരവാകുന്നു.`,
    copyTo: "പകർപ്പ്:",
    bodyAlign: "left",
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
    // "1-ാം" puts the vowel sign after a hyphen, which prints as a dotted
    // circle: the ordinal is written in words.
    stagnation: (n) => `${mlOrdinals[n - 1] ?? `${n}-ആം`} സ്റ്റാഗ്നേഷൻ ഇൻക്രിമെന്റ്`,
    additional: (years) =>
      `${years} വർഷത്തെ യോഗ്യതാ സേവനം പൂർത്തിയാക്കിയതിനുള്ള അധിക ഇൻക്രിമെന്റ്; വാർഷിക ഇൻക്രിമെന്റ് തീയതിക്ക് മാറ്റമില്ല`,
    postponed: (days) => `യോഗ്യതയില്ലാത്ത ${days} ദിവസം കാരണം മാറ്റിവച്ചു`,
    countedFrom: {
      joining: (date) => `${date}-ൽ സർവീസിൽ പ്രവേശിച്ച ശേഷമുള്ള ആദ്യ ഇൻക്രിമെന്റ്`,
      promotion: (date, cite) =>
        `${videMl(cite)}${date}-ലെ സ്ഥാനക്കയറ്റത്തിന് ശേഷമുള്ള ആദ്യ ഇൻക്രിമെന്റ്`,
      refixation: (date, cite) =>
        `${videMl(cite)}കെ.എസ്.ആർ. ഭാഗം I ചട്ടം 28A അനുസരിച്ച് ${date}-ൽ ശമ്പളം പുനർനിർണ്ണയിച്ച ശേഷമുള്ള ആദ്യ ഇൻക്രിമെന്റ്`,
    },
    higherGrade: (date, cite, oneYear) =>
      `${videMl(cite)}${date} മുതൽ സമയബന്ധിത ഹയർ ഗ്രേഡ്; ${
        oneYear
          ? "ഗ്രേഡിൽ ഒരു വർഷത്തിനു ശേഷം ഇൻക്രിമെന്റ്"
          : "ഇൻക്രിമെന്റ് തീയതിക്ക് മാറ്റമില്ല"
      }`,
    leave: {
      leave: "അവധിക്കാലത്ത് അർഹമാകുന്നത്; അവധി ശമ്പളത്തിൽ ലഭിക്കും",
      lwa: "ശൂന്യവേതനാവധിയിൽ; വർദ്ധിച്ച ശമ്പളം ജോലിയിൽ പുനഃപ്രവേശിക്കുന്ന തീയതി മുതൽ ലഭിക്കും",
    },
    partTime: (category) => `പാർട്ട് ടൈം കാറ്റഗറി ${category}`,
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

const incrementEn: Record<Kinds, string> = {
  annual: "the annual increment",
  additional: "the additional increment for years of service",
  both: "the annual or additional increment",
}

const incrementMl: Record<Kinds, string> = {
  annual: "വാർഷിക ഇൻക്രിമെന്റ്",
  additional: "അധിക ഇൻക്രിമെന്റ്",
  both: "വാർഷിക / അധിക ഇൻക്രിമെന്റ്",
}

/** "For the increment", in the preamble. */
const forIncrementMl: Record<Kinds, string> = {
  annual: "വാർഷിക ഇൻക്രിമെന്റിനുള്ള",
  additional: "അധിക ഇൻക്രിമെന്റിനുള്ള",
  both: "വാർഷിക / അധിക ഇൻക്രിമെന്റിനുള്ള",
}

/** Which increments the order's rows sanction. */
function orderKinds(form: IncrementOrderForm): Kinds {
  const additional = form.rows.filter(isAdditional).length
  if (additional === 0) return "annual"
  return additional === form.rows.length ? "additional" : "both"
}

/** Where the order that fixed the pay is in the "Read" list. */
interface Cite {
  /** Its number in the list, from 1. */
  paper: number
  /** How many papers the list has. */
  of: number
}

/** ", vide paper 2 read above", after the note. */
function videEn(cite: Cite | null) {
  if (!cite) return ""
  return cite.of > 1
    ? `, vide paper ${cite.paper} read above`
    : ", vide the order read above"
}

/** "സൂചന (2) പ്രകാരം ", before the note. */
function videMl(cite: Cite | null) {
  if (!cite) return ""
  return cite.of > 1 ? `സൂചന (${cite.paper}) പ്രകാരം ` : "സൂചന പ്രകാരം "
}

/** "First" to "fifth": at most five stagnation increments are allowed. */
const mlOrdinals = ["ഒന്നാം", "രണ്ടാം", "മൂന്നാം", "നാലാം", "അഞ്ചാം"]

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

/**
 * Notes on the increment, shown in brackets under the employee's name. The
 * worked-out ones (stagnation, postponement) are left out once the clerk
 * changes the figures; the case ones (promotion, leave) always show.
 */
function remarks(
  row: IncrementRowForm,
  words: Wording,
  references: string[]
): InlineText[] {
  const { calculation, overridden } = rowFigures(row)
  const lines: InlineText[] = []
  if (isAdditional(row) && row.serviceYears) {
    lines.push([`(${words.additional(Number(row.serviceYears))})`])
  }
  if (calculation?.ok && !overridden) {
    if (calculation.kind === "stagnation" && calculation.stagnationNumber) {
      lines.push([`(${words.stagnation(calculation.stagnationNumber)})`])
    }
    const days = Number(row.nonQualifyingDays.trim() || 0)
    if (calculation.dateChanged && days > 0) {
      lines.push([`(${words.postponed(days)})`])
    }
  }
  const index = citesBasisOrder(row.countedFrom)
    ? references.indexOf(row.basisOrder.trim())
    : -1
  const cite = index >= 0 ? { paper: index + 1, of: references.length } : null
  if (isAdditional(row) || row.countedFrom === "increment") {
    // Nothing to note: a plain year from the last increment.
  } else if (row.countedFrom === "higherGrade") {
    if (isIsoDate(row.higherGradeDate)) {
      const date = formatDate(row.higherGradeDate)
      lines.push([`(${words.higherGrade(date, cite, row.higherGradeOneYear)})`])
    }
  } else if (isIsoDate(row.lastIncrementDate)) {
    const date = formatDate(row.lastIncrementDate)
    lines.push([`(${words.countedFrom[row.countedFrom](date, cite)})`])
  }
  if (row.leave !== "none") lines.push([`(${words.leave[row.leave]})`])
  return lines
}

/** The scale as printed: "11500-18940", and the part-time category. */
function scaleCell(row: IncrementRowForm, words: Wording): InlineText[] {
  const scale = getScale(row.scaleCode)
  if (!scale) return [[missing(words.gaps.scale)]]
  const lines: InlineText[] = [[`${scale.min}-${scale.max}`]]
  if (scale.partTime) {
    lines.push([`(${words.partTime(scale.category)})`])
  }
  return lines
}

/**
 * The "Read" list: the order's own lines, then the orders that fixed the
 * pay of promoted, re-fixed or higher grade employees, each once.
 */
export function readList(form: IncrementOrderForm): string[] {
  const lines: string[] = []
  const add = (line: string) => {
    const text = line.trim()
    if (text && !lines.includes(text)) lines.push(text)
  }
  form.references.forEach(add)
  for (const row of form.rows) {
    if (!isAdditional(row) && citesBasisOrder(row.countedFrom)) {
      add(row.basisOrder)
    }
  }
  return lines
}

function employeeRow(
  row: IncrementRowForm,
  index: number,
  language: DocumentLanguage,
  references: string[]
): InlineText[][] {
  const words = wording[language]
  const figures = rowFigures(row)
  const title = row.gender ? `${words.title[row.gender]} ` : ""

  return [
    [[`${index + 1}`]],
    [
      [title, boldOrMissing(row.name[language], words.gaps.name)],
      [orMissing(row.designation[language], words.gaps.designation)],
      ["PEN: ", orMissing(row.pen, words.gaps.pen)],
      ...remarks(row, words, references),
    ],
    scaleCell(row, words),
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
export function incrementOrderDocument(form: IncrementOrderForm): DocModel {
  const { language } = form
  const words = wording[language]
  const gaps = words.gaps
  const { office, officer } = form
  const one = form.rows.length === 1
  const female = one && form.rows[0].gender === "female"
  const kinds = orderKinds(form)

  const officeName = orMissing(office.name[language], gaps.office)
  const place = orMissing(office.place[language], gaps.place)
  const officerName = orMissing(officer.name[language], gaps.officer)
  const designation = orMissing(officer.designation[language], gaps.designation)

  const blocks: DocBlock[] = [
    {
      type: "paragraph",
      content: [upper(officeName)],
      align: "center",
      bold: true,
    },
  ]
  const address = office.address[language].trim()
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

  const references = readList(form)
  const payRevisionPaper = references.indexOf(defaultReferences(language)[0])
  const paper =
    references.length > 1 && payRevisionPaper >= 0 ? payRevisionPaper + 1 : null
  if (references.length > 0) {
    blocks.push({
      type: "labelled",
      label: words.read,
      items: references.map((line) => [line]),
      spaceBefore: 0.5,
    })
  }

  const fileNumber = form.fileNo.trim() ? orderFileNumber(form) : ""
  blocks.push(
    {
      type: "split-line",
      left: [words.no, orMissing(fileNumber, gaps.fileNo)],
      right: [words.dated, dateOrGap(form.orderDate, gaps.date)],
      spaceBefore: 1,
    },
    {
      type: "paragraph",
      content: [words.preamble(one, female, paper, kinds)],
      align: words.bodyAlign,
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
      content: [words.order(one, female, kinds)],
      align: words.bodyAlign,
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
    rows: form.rows.map((row, index) =>
      employeeRow(row, index, language, references)
    ),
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
