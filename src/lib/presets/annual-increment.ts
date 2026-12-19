/**
 * The annual increment order as a preset of the proceedings builder: its
 * employees, the subject written from them, their checks, the sanction and
 * table it prints, the copy that moves everyone on to the next increment,
 * and the employee details written back when it is saved.
 */

import { db } from "@/lib/db"
import { listEmployees } from "@/lib/employees"
import {
  countErrors,
  defaultReferences,
  duplicateIncrementOrder,
  emptyRow,
  incrementOrderType,
  incrementSubject,
  keepIncrementRows,
  validateOrder,
  type IncrementOrderForm,
  type OrderErrors,
} from "@/lib/increment-order"
import { incrementOrderBody, readList } from "@/lib/increment-order-document"
import { orderFileNumber, suggestedTo } from "@/lib/proceedings"
import { definePreset } from "@/lib/proceedings-preset"

export const annualIncrement = definePreset<IncrementOrderForm, OrderErrors>({
  typeId: incrementOrderType,
  orderTitle: "Annual increment order",
  defaults: {
    // Written from the office and employees by `incrementSubject`.
    subject: { en: "", ml: "" },
    references: { en: defaultReferences("en"), ml: defaultReferences("ml") },
    to: { en: [suggestedTo[0].en], ml: [suggestedTo[0].ml] },
  },
  content: () => ({ rows: [] }),
  readContent: (saved) => ({
    rows: (saved.rows ?? []).map((row) => ({ ...emptyRow(), ...row })),
  }),
  autoSubject: incrementSubject,
  validate: validateOrder,
  countErrors,
  readList,
  body: incrementOrderBody,
  copy: async (form, today) =>
    duplicateIncrementOrder(form, await listEmployees(), today),
  keep: { tables: [db.employees], run: keepIncrementRows },
  savedTitle: (form) => {
    const count = form.rows.length
    return `Annual increment ${orderFileNumber(form)} · ${count} employee${count === 1 ? "" : "s"}`
  },
  people: (form) =>
    form.rows.map(
      (row) => row.name[form.language] || row.name.en || row.name.ml || row.pen
    ),
  keywords: (form) =>
    form.rows.flatMap((row) => [row.pen, row.name.en, row.name.ml]),
})
