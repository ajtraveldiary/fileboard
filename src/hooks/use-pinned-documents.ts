import { useCallback, useSyncExternalStore } from "react"

import { getDocumentType } from "@/lib/document-types"

// Pins are a preference of this browser, not office data, so they live in
// localStorage beside the sidebar's own state rather than in the database.
const STORAGE_KEY = "fileboard:pinned-document-types"

const listeners = new Set<() => void>()

function read(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "[]"
  } catch {
    return "[]"
  }
}

function parse(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    // Drop ids of document types that no longer exist.
    return value.filter(
      (id): id is string =>
        typeof id === "string" && getDocumentType(id) !== undefined
    )
  } catch {
    return []
  }
}

function write(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Storage full or blocked: the pin lasts until the page is reloaded.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Pins changed in another tab.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

/** Document type ids pinned to the sidebar, in the order they were pinned. */
export function usePinnedDocuments() {
  // The raw string is the snapshot: it compares equal while nothing changed.
  const raw = useSyncExternalStore(subscribe, read)
  const pinned = parse(raw)

  const togglePin = useCallback((id: string) => {
    const current = parse(read())
    write(
      current.includes(id)
        ? current.filter((pinnedId) => pinnedId !== id)
        : [...current, id]
    )
  }, [])

  return { pinned, togglePin }
}
