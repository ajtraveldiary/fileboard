import Dexie, { type EntityTable } from "dexie"

import type { DocModel } from "@/lib/doc-blocks"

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

/** An office an order can be issued from: its heading and file numbers. */
export interface Office {
  id: string
  name: BilingualText
  address: BilingualText
  place: BilingualText
  /** File/order number with `{no}` and `{year}` placeholders, e.g. "A1-{no}/{year}/DMO". */
  fileNumberPattern: string
}

/** Offices, officers and "Copy to" lines, reused in every order. One record, id "default". */
export interface OfficeProfile {
  id: "default"
  /** Offices orders can be issued from; each order picks one. */
  offices: Office[]
  /** The office picked on a new order, unless the clerk picks another. */
  defaultOfficeId: string
  /** Officers who can issue orders; each order picks one. */
  officers: Officer[]
  /** The officer picked on a new order, unless the clerk picks another. */
  defaultOfficerId: string
  copyTo: CopyToEntry[]
  updatedAt: number
}

/** Decides "Sri" or "Smt" before the name in orders. */
export type Gender = "male" | "female"

/**
 * An employee saved so a clerk can pick them instead of retyping. Adding one
 * asks only general details; the pay details and the Malayalam name and
 * designation are filled in later, by hand or by the modules that need them.
 */
export interface Employee {
  id: string
  /** Permanent Employee Number (SPARK), digits only. */
  pen: string
  name: BilingualText
  designation: BilingualText
  /** "" until entered (employees saved before v4). */
  gender: Gender | ""
  /** ISO date, or "" until entered (employees saved before v4). */
  dateOfBirth: string
  /** Scale code of the current pay revision, e.g. "S7"; "" until entered. */
  scaleCode: string
  /** 0 until entered. */
  presentPay: number
  /** ISO date the last increment was drawn from, or of joining or promotion; "" until entered. */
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
  /**
   * The text as edited by hand in the editor. When set, the preview, PDF
   * and Word file use it instead of the text made from `data`.
   */
  edited?: DocModel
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

// v4: employees got gender and date of birth; pay details became optional.
db.version(4)
  .stores({ ...stores, employees: "id, pen" })
  .upgrade((tx) =>
    tx
      .table("employees")
      .toCollection()
      .modify((employee) => {
        employee.gender ??= ""
        employee.dateOfBirth ??= ""
      })
  )

// v5: the one office became a list of offices, each with its own file
// number pattern.
db.version(5)
  .stores({ ...stores, employees: "id, pen" })
  .upgrade((tx) =>
    tx
      .table("officeProfile")
      .toCollection()
      .modify((profile) => {
        if (profile.offices) return
        const blank = { en: "", ml: "" }
        const office: Office = {
          id: crypto.randomUUID(),
          name: profile.officeName ?? blank,
          address: profile.address ?? blank,
          place: profile.place ?? blank,
          fileNumberPattern: profile.fileNumberPattern ?? "",
        }
        const filled =
          [office.name, office.address, office.place].some(
            (text) => text.en || text.ml
          ) || office.fileNumberPattern !== ""
        profile.offices = filled ? [office] : []
        profile.defaultOfficeId = filled ? office.id : ""
        delete profile.officeName
        delete profile.address
        delete profile.place
        delete profile.fileNumberPattern
      })
  )
