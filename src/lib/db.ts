import Dexie, { type EntityTable } from "dexie"

export type DocumentLanguage = "en" | "ml"

/** The same text in English and Malayalam. */
export interface BilingualText {
  en: string
  ml: string
}

/** One line of the "Copy to" list at the end of an order. */
export interface CopyToEntry extends BilingualText {
  id: string
}

/** An officer who can issue (sign) orders. */
export interface Officer {
  id: string
  name: BilingualText
  designation: BilingualText
}

/** The office's details, reused in every order. One record, id "default". */
export interface OfficeProfile {
  id: "default"
  officeName: BilingualText
  address: BilingualText
  place: BilingualText
  /** Officers who can issue orders; each order picks one. */
  officers: Officer[]
  /** The officer picked on a new order, unless the clerk picks another. */
  defaultOfficerId: string
  /** File/order number with `{no}` and `{year}` placeholders, e.g. "A1-{no}/{year}/DMO". */
  fileNumberPattern: string
  copyTo: CopyToEntry[]
  updatedAt: number
}

/** An employee saved so a clerk can pick them instead of retyping. */
export interface Employee {
  id: string
  /** Permanent Employee Number (SPARK), digits only. */
  pen: string
  name: BilingualText
  designation: BilingualText
  /** Scale code of the current pay revision, e.g. "S7". */
  scaleCode: string
  presentPay: number
  /** ISO date the last increment was drawn from, or of joining or promotion. */
  lastIncrementDate: string
  createdAt: number
  updatedAt: number
}

/** A generated proceeding or form. `data` holds the values its form collected. */
export interface SavedDocument {
  id: string
  type: string
  title: string
  language: DocumentLanguage
  data: unknown
  createdAt: number
  updatedAt: number
}

export const db = new Dexie("fileboard") as Dexie & {
  officeProfile: EntityTable<OfficeProfile, "id">
  employees: EntityTable<Employee, "id">
  documents: EntityTable<SavedDocument, "id">
}

const stores = {
  officeProfile: "id",
  employees: "id, pen, name",
  documents: "id, type, updatedAt",
}

db.version(1).stores(stores)

// v2: one issuing officer became a list of officers.
db.version(2)
  .stores(stores)
  .upgrade((tx) =>
    tx
      .table("officeProfile")
      .toCollection()
      .modify((profile) => {
        if (profile.officers) return
        const officer: Officer = {
          id: crypto.randomUUID(),
          name: profile.officerName ?? { en: "", ml: "" },
          designation: profile.officerDesignation ?? { en: "", ml: "" },
        }
        const filled = [officer.name, officer.designation].some(
          (text) => text.en || text.ml
        )
        profile.officers = filled ? [officer] : []
        profile.defaultOfficerId = filled ? officer.id : ""
        delete profile.officerName
        delete profile.officerDesignation
      })
  )

// v3: employees got English and Malayalam name and designation, and pay
// details. Name is no longer indexed: an object cannot be an index key.
db.version(3)
  .stores({ ...stores, employees: "id, pen" })
  .upgrade((tx) =>
    tx
      .table("employees")
      .toCollection()
      .modify((employee) => {
        const bilingual = (value: unknown): BilingualText =>
          typeof value === "string"
            ? { en: value, ml: "" }
            : (value as BilingualText)
        employee.name = bilingual(employee.name ?? "")
        employee.designation = bilingual(employee.designation ?? "")
        employee.scaleCode ??= ""
        employee.presentPay ??= 0
        employee.lastIncrementDate ??= ""
      })
  )
