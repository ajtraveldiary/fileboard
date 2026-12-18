/**
 * The annual increment proceedings as document blocks, in English or
 * Malayalam, worded as the orders the office issues. The heading, Subject,
 * Read, No. / Date, signature and Copy to are the shared parts
 * (`proceedings-text.ts`); this adds the sanction, the employee table and
 * the line on the Service Book and SPARK.
 *
 * Whatever the clerk has not filled in yet shows as a "[gap]".
 */

import { formatDate, isIsoDate } from "@/lib/dates"
import type { DocumentLanguage } from "@/lib/db"
import {
  missing,
  orMissing,
  type DocModel,
  type Inline,
  type InlineText,
  type TableColumn,
} from "@/lib/doc-blocks"
import {
  citesBasisOrder,
  isAdditional,
  orderKinds,
  rowFigures,
  type CountedFrom,
  type IncrementKinds as Kinds,
  type IncrementOrderForm,
  type IncrementRowForm,
  type LeaveOnDue,
} from "@/lib/increment-order"
import { locativeMl } from "@/lib/malayalam"
import { ordinalInWords } from "@/lib/number-words"
import { formatRupees, getScale } from "@/lib/pay-scales"
import {
  bodyParagraph,
  dateOrGap,
  officeWithPlace,
  proceedingsEnd,
  proceedingsHead,
} from "@/lib/proceedings-text"

interface Wording {
  /**
   * The sanction, before the table: the employees of `office` have
   * completed the qualifying service, so the increment is sanctioned.
   */
  sanction: (
    one: boolean,
    female: boolean,
    office: Inline,
    kinds: Kinds
  ) => InlineText
  /** After the table: enter it in the Service Book and SPARK. */
  serviceBook: (one: boolean, female: boolean) => string
  columns: TableColumn[]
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
    designation: string
    date: string
    name: string
    pen: string
    scale: string
    pay: string
    office: string
  }
}

/**
 * Column shares, in percent. Each column is as wide as its longest word in
 * either language ("Increment", "ഇൻക്രിമെന്റിന്", an amount such as
 * "₹1,23,700/-", a date), so no word breaks in the middle; the name column
 * takes the rest.
 */
const columnWidths = [6, 20, 14, 13, 15, 17, 15]

const wording: Record<DocumentLanguage, Wording> = {
  en: {
    sanction: (one, _female, office, kinds) =>
      one
        ? [
            "The undermentioned employee working at ",
            office,
            ` has completed the requisite qualifying service for drawing ${drawEn[kinds]}. In the circumstances, sanction is hereby accorded for the release of ${releaseEn[kinds]} to the incumbent as detailed below:`,
          ]
        : [
            "The undermentioned employees working at ",
            office,
            ` have completed the requisite qualifying service for drawing ${drawEn[kinds]}. In the circumstances, sanction is hereby accorded for the release of ${releaseEn[kinds]} to the incumbents as detailed below:`,
          ],
    serviceBook: (one) =>
      one
        ? "Necessary entries in this regard shall be recorded in the Service Book of the incumbent and updated in SPARK forthwith."
        : "Necessary entries in this regard shall be recorded in the Service Books of the incumbents and updated in SPARK forthwith.",
    columns: [
      { header: "Sl. No." },
      { header: "Name of Employee, Designation & PEN" },
      { header: "Pay Scale" },
      { header: "Present Basic Pay" },
      { header: "Increment Date" },
      { header: "Basic Pay after Increment" },
      { header: "Next Increment Date" },
    ],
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
      designation: "designation",
      date: "date",
      name: "name",
      pen: "PEN",
      scale: "scale",
      pay: "pay",
      office: "office name",
    },
  },
  ml: {
    sanction: (one, female, office, kinds) => {
      const staff = one ? (female ? "ജീവനക്കാരി" : "ജീവനക്കാരൻ") : "ജീവനക്കാർ"
      const toStaff = one
        ? female
          ? "ജീവനക്കാരിക്ക്"
          : "ജീവനക്കാരന്"
        : "ജീവനക്കാർക്ക്"
      return [
        ...(typeof office === "string"
          ? [locativeMl(office)]
          : [office, "-ലെ"]),
        ` താഴെ പേര് പറയുന്ന ${staff} ${forIncrementMl[kinds]} യോഗ്യതാ സേവനം പൂർത്തിയാക്കിയിരിക്കുന്നു. ആയതിനാൽ ടി ${toStaff} താഴെ പറയുന്ന പ്രകാരം ${incrementMl[kinds]} അനുവദിച്ച് ഇതിനാൽ ഉത്തരവാകുന്നു.`,
      ]
    },
    serviceBook: (one, female) => {
      const book = one
        ? `${female ? "ജീവനക്കാരിയുടെ" : "ജീവനക്കാരന്റെ"} സർവ്വീസ് ബുക്കിൽ`
        : "ജീവനക്കാരുടെ സർവ്വീസ് ബുക്കുകളിൽ"
      return `പ്രസ്തുത ഇൻക്രിമെന്റ് വിവരങ്ങൾ ബന്ധപ്പെട്ട ${book} രേഖപ്പെടുത്തേണ്ടതും സ്പാർക്കിൽ അപ്\u200cഡേറ്റ് ചെയ്യേണ്ടതുമാണ്.`
    },
    columns: [
      { header: "ക്രമ നം." },
      { header: "ജീവനക്കാരന്റെ പേര്, തസ്തിക & PEN" },
      { header: "ശമ്പള സ്കെയിൽ" },
      { header: "നിലവിലെ അടിസ്ഥാന ശമ്പളം" },
      { header: "ഇൻക്രിമെന്റ് തീയതി" },
      { header: "ഇൻക്രിമെന്റിന് ശേഷമുള്ള അടിസ്ഥാന ശമ്പളം" },
      { header: "അടുത്ത ഇൻക്രിമെന്റ് തീയതി" },
    ],
    stagnation: (n) => `${ordinalInWords(n, "ml")} സ്റ്റാഗ്നേഷൻ ഇൻക്രിമെന്റ്`,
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
      designation: "തസ്തിക",
      date: "തീയതി",
      name: "പേര്",
      pen: "PEN",
      scale: "സ്കെയിൽ",
      pay: "ശമ്പളം",
      office: "ഓഫീസിന്റെ പേര്",
    },
  },
}

/** "For drawing …" in the sanction. */
const drawEn: Record<Kinds, string> = {
  annual: "the annual increment",
  additional: "the additional increment for years of service",
  both: "the annual or additional increment",
}

/** "For the release of …" in the sanction. */
const releaseEn: Record<Kinds, string> = {
  annual: "annual increment",
  additional: "additional increment",
  both: "annual or additional increment",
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

/** An amount as printed, "₹36,500/-", or a gap. */
function payOrGap(text: string | number | null, gap: string): Inline {
  const value = typeof text === "number" ? text : Number(String(text).trim())
  return text !== null && String(text).trim() !== "" && Number.isInteger(value)
    ? `₹${formatRupees(value)}/-`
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

/** The scale as printed: "₹35,600 - 75,400", and the part-time category. */
function scaleCell(row: IncrementRowForm, words: Wording): InlineText[] {
  const scale = getScale(row.scaleCode)
  if (!scale) return [[missing(words.gaps.scale)]]
  const lines: InlineText[] = [
    [`₹${formatRupees(scale.min)} - ${formatRupees(scale.max)}`],
  ]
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

  return [
    [[`${index + 1}`]],
    [
      [
        orMissing(row.name[language], words.gaps.name),
        ", ",
        orMissing(row.designation[language], words.gaps.designation),
        " (PEN: ",
        orMissing(row.pen, words.gaps.pen),
        ")",
      ],
      ...remarks(row, words, references),
    ],
    scaleCell(row, words),
    [[payOrGap(row.presentPay, words.gaps.pay)]],
    [[dateOrGap(figures.effectiveFrom, words.gaps.date)]],
    [[payOrGap(figures.newPay, words.gaps.pay)]],
    [[figures.nextDueFrom ? formatDate(figures.nextDueFrom) : "–"]],
  ]
}

/** The order as it will be printed. */
export function incrementOrderDocument(form: IncrementOrderForm): DocModel {
  const { language } = form
  const words = wording[language]
  const one = form.rows.length === 1
  const female = one && form.rows[0].gender === "female"
  const kinds = orderKinds(form)
  const references = readList(form)
  const office = orMissing(officeWithPlace(form), words.gaps.office)

  return {
    language,
    blocks: [
      ...proceedingsHead(form, references),
      bodyParagraph(language, words.sanction(one, female, office, kinds), 1),
      {
        type: "table",
        columns: words.columns.map((column, index) => ({
          ...column,
          width: columnWidths[index],
        })),
        rows: form.rows.map((row, index) =>
          employeeRow(row, index, language, references)
        ),
        spaceBefore: 1,
      },
      bodyParagraph(language, [words.serviceBook(one, female)], 1, false),
      ...proceedingsEnd(form),
    ],
  }
}
