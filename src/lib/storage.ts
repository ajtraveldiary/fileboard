import { db, type SavedDocument } from "@/lib/db"

export type NewDocument = Pick<
  SavedDocument,
  "type" | "title" | "language" | "data"
>

export async function createDocument(input: NewDocument) {
  const now = Date.now()
  const document: SavedDocument = {
    ...input,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  }
  await db.documents.add(document)
  return document
}

export function getDocument(id: string) {
  return db.documents.get(id)
}

/** Saved documents, most recently changed first. */
export function listDocuments() {
  return db.documents.orderBy("updatedAt").reverse().toArray()
}

export function deleteDocument(id: string) {
  return db.documents.delete(id)
}

export async function getStorageCounts() {
  const [officeProfile, employees, documents] = await Promise.all([
    db.officeProfile.count(),
    db.employees.count(),
    db.documents.count(),
  ])
  return { officeProfile, employees, documents }
}

const STORAGE_CHECK_TYPE = "storage-check"

export type StorageCheckResult =
  { ok: true; milliseconds: number } | { ok: false; error: string }

/** Writes a test record, reads it back, compares it and removes it. */
export async function runStorageCheck(): Promise<StorageCheckResult> {
  const started = performance.now()
  const payload = { text: "സംഭരണ പരിശോധന · storage check", at: Date.now() }
  let id: string | undefined

  try {
    const saved = await createDocument({
      type: STORAGE_CHECK_TYPE,
      title: "Storage check",
      language: "en",
      data: payload,
    })
    id = saved.id

    const loaded = await getDocument(id)
    if (JSON.stringify(loaded?.data) !== JSON.stringify(payload)) {
      return { ok: false, error: "The record read back did not match." }
    }
    return { ok: true, milliseconds: performance.now() - started }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }
  } finally {
    if (id) await deleteDocument(id)
  }
}

export type PersistenceState = "persisted" | "not-persisted" | "unsupported"

/** Whether the browser has promised not to clear this site's data on its own. */
export async function getPersistence(): Promise<PersistenceState> {
  if (!navigator.storage?.persisted) return "unsupported"
  return (await navigator.storage.persisted()) ? "persisted" : "not-persisted"
}

export async function requestPersistence(): Promise<PersistenceState> {
  if (!navigator.storage?.persist) return "unsupported"
  return (await navigator.storage.persist()) ? "persisted" : "not-persisted"
}
