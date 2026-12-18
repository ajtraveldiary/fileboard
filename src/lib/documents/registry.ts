/**
 * Every kind of document the app can make. A new document adds its
 * definition here, its form page in `document-page.tsx`, and sets
 * `available` in `document-types.ts`.
 */

import { annualIncrement } from "@/lib/documents/annual-increment"
import type { DocumentKind } from "@/lib/documents/definition"

export const documentKinds: DocumentKind[] = [annualIncrement]

/** The kind of document `typeId` names, or undefined when there is none. */
export function getDocumentKind(typeId: string | undefined) {
  return documentKinds.find((kind) => kind.typeId === typeId)
}
