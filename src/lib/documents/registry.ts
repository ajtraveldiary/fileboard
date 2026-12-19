/**
 * Every kind of document the app can make. Each proceeding is a preset of
 * the proceedings builder (`proceedings-preset.ts`): a new one adds its
 * preset here and to `presetPages` in `components/proceedings/presets.tsx`,
 * and sets `available` in `document-types.ts`. Other documents (the bill
 * certificate) add their kind here and their page in `document-page.tsx`.
 */

import { billCertificate } from "@/lib/certificates/bill-certificate"
import type { DocumentKind } from "@/lib/documents/definition"
import { annualIncrement } from "@/lib/presets/annual-increment"
import { generalProceeding } from "@/lib/presets/general"

export const documentKinds: DocumentKind[] = [
  annualIncrement.kind,
  generalProceeding.kind,
  billCertificate,
]

/** The kind of document `typeId` names, or undefined when there is none. */
export function getDocumentKind(typeId: string | undefined) {
  return documentKinds.find((kind) => kind.typeId === typeId)
}
