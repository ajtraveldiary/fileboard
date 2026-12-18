import { useLiveQuery } from "dexie-react-hooks"
import { useLocation, useParams, useSearchParams } from "react-router"

import type { OfficeProfile, SavedDocument } from "@/lib/db"
import { getOfficeProfile } from "@/lib/office-profile"
import { getDocument } from "@/lib/storage"

/**
 * Router state of a proceeding's page: a new order carries a notice after
 * its first save, and "Start over" from a saved order carries the new
 * order's form.
 */
export interface ProceedingsRouteState {
  notice?: string
  startFrom?: unknown
}

export type ProceedingsSource =
  | { status: "loading" }
  | { status: "not-found" }
  | {
      status: "ready"
      profile: OfficeProfile | null
      /** The id in the address, for a saved order. */
      documentId?: string
      /** The saved order at `documentId`. */
      saved?: SavedDocument
      /** The saved order a new one copies (?copy=<id>), and its id. */
      copy?: { id: string; document: SavedDocument }
      /** The form "Start over" carried from a saved order. */
      startFrom?: unknown
    }

/**
 * What a proceeding's page opens with: the office profile, and the saved
 * order of type `typeId` at /documents/<typeId>/:documentId or the one
 * ?copy=<id> starts from. Not found when that id is not such an order.
 */
export function useProceedingsSource(typeId: string): ProceedingsSource {
  const { documentId } = useParams()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const startFrom = (location.state as ProceedingsRouteState | null)?.startFrom
  const copyId = documentId
    ? undefined
    : (searchParams.get("copy") ?? undefined)
  const readId = documentId ?? copyId
  const profile = useLiveQuery(getOfficeProfile)
  // Tagged with the id it was read for: after the address changes, the last
  // result is still returned until the new one is read.
  const loaded = useLiveQuery(
    async () => ({
      readId,
      document: readId ? await getDocument(readId) : undefined,
    }),
    [readId]
  )

  if (
    profile === undefined ||
    loaded === undefined ||
    loaded.readId !== readId
  ) {
    return { status: "loading" }
  }
  const document = loaded.document
  if (readId && document?.type !== typeId) return { status: "not-found" }
  return {
    status: "ready",
    profile,
    documentId,
    saved: documentId ? document : undefined,
    copy: copyId && document ? { id: copyId, document } : undefined,
    startFrom,
  }
}
