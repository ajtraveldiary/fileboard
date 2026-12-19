/**
 * The general preset of the proceedings builder: any order there is no
 * preset for yet. The clerk types the subject, the "Read" list and the body;
 * each line of the body prints as a paragraph.
 */

import type { DocumentLanguage } from "@/lib/db"
import { missing, type DocBlock } from "@/lib/doc-blocks"
import {
  orderFileNumber,
  suggestedTo,
  validateProceedings,
  type ProceedingsErrors,
  type ProceedingsForm,
} from "@/lib/proceedings"
import { definePreset } from "@/lib/proceedings-preset"
import { bodyParagraph } from "@/lib/proceedings-text"

export const generalProceedingType = "general-proceeding"

export interface GeneralProceedingForm extends ProceedingsForm {
  /** The body of the order; each line is a paragraph. */
  body: string
}

export interface GeneralProceedingErrors {
  order: ProceedingsErrors & { body?: string }
}

const bodyGap: Record<DocumentLanguage, string> = {
  en: "body of the order",
  ml: "ഉത്തരവിന്റെ ഉള്ളടക്കം",
}

/** The body's paragraphs: its lines, trimmed, blank ones left out. */
export function bodyLines(body: string) {
  return body
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
}

export function generalProceedingBody(form: GeneralProceedingForm): DocBlock[] {
  const lines = bodyLines(form.body)
  const paragraphs =
    lines.length > 0 ? lines : [missing(bodyGap[form.language])]
  return paragraphs.map((line) => bodyParagraph(form.language, [line], 1))
}

export function validateGeneralProceeding(
  form: GeneralProceedingForm
): GeneralProceedingErrors {
  const order: GeneralProceedingErrors["order"] = validateProceedings(form)
  if (bodyLines(form.body).length === 0) {
    order.body = "Type the body of the order."
  }
  return { order }
}

export const generalProceeding = definePreset<
  GeneralProceedingForm,
  GeneralProceedingErrors
>({
  typeId: generalProceedingType,
  orderTitle: "Proceedings",
  defaults: {
    subject: { en: "", ml: "" },
    references: { en: [], ml: [] },
    to: { en: [suggestedTo[0].en], ml: [suggestedTo[0].ml] },
  },
  content: () => ({ body: "" }),
  readContent: (saved) => ({ body: saved.body ?? "" }),
  validate: validateGeneralProceeding,
  countErrors: (errors) => Object.keys(errors.order).length,
  body: generalProceedingBody,
  savedTitle: (form) => `Proceedings ${orderFileNumber(form)}`,
})
