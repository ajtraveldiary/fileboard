/** The annual increment order as a document definition. */

import { defineDocument } from "@/lib/documents/definition"
import { exportFileName } from "@/lib/export-document"
import {
  incrementOrderType,
  toIncrementOrderForm,
  type IncrementOrderForm,
} from "@/lib/increment-order"
import { orderFileNumber } from "@/lib/proceedings"
import { incrementOrderDocument } from "@/lib/increment-order-document"

/** "Annual increment order A1-12-2026-DMO", the name of the PDF and Word files. */
export function incrementOrderFileName(form: IncrementOrderForm) {
  const number = form.fileNo.trim() ? orderFileNumber(form) : ""
  return exportFileName("Annual increment order", number)
}

export const annualIncrement = defineDocument<IncrementOrderForm>({
  typeId: incrementOrderType,
  canEditText: true,
  toForm: toIncrementOrderForm,
  toText: incrementOrderDocument,
  fileName: incrementOrderFileName,
  summary: (form) => ({
    reference: orderFileNumber(form) || form.fileNo,
    date: form.orderDate,
    people: form.rows.map(
      (row) => row.name[form.language] || row.name.en || row.name.ml || row.pen
    ),
    keywords: [
      ...form.rows.flatMap((row) => [row.pen, row.name.en, row.name.ml]),
      form.subject,
    ],
  }),
})
