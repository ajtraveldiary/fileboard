/**
 * The preset the proceedings builder opens on: the one used last in this
 * browser, else General. A preference of this browser, kept in localStorage
 * like the sidebar pins.
 */

import { getDocumentType } from "@/lib/document-types"

const STORAGE_KEY = "fileboard:last-preset"
const firstPreset = "general-proceeding"

export function lastPreset(): string {
  try {
    const id = localStorage.getItem(STORAGE_KEY)
    const type = getDocumentType(id ?? undefined)
    if (type?.preset && type.available) return type.id
  } catch {
    // Storage blocked: start on General.
  }
  return firstPreset
}

export function rememberPreset(id: string) {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    // Storage full or blocked: the builder opens on General next time.
  }
}
