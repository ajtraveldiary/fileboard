import Dexie, { type EntityTable } from "dexie"

export type DocumentLanguage = "en" | "ml"

/** The office's details, reused in every order. One record, id "default". */
export interface OfficeProfile {
  id: "default"
  officeName: string
  address: string
  place: string
  officerName: string
  officerDesignation: string
  updatedAt: number
}

/** An employee saved so a clerk can pick them instead of retyping. */
export interface Employee {
  id: string
  pen: string
  name: string
  designation: string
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

db.version(1).stores({
  officeProfile: "id",
  employees: "id, pen, name",
  documents: "id, type, updatedAt",
})
