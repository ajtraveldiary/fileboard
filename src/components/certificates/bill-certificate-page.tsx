import { CertificateEditor } from "@/components/certificates/certificate-editor"
import { NotFoundPage } from "@/components/pages/not-found-page"
import { OfficeProfileSkeleton } from "@/components/skeletons"
import { useProceedingsSource } from "@/hooks/use-proceedings-source"
import {
  billCertificateTypeId,
  copyCertificate,
  newCertificate,
  toCertificateForm,
} from "@/lib/certificates/bill-certificate"

/**
 * The bill certificate: a new one at /documents/bill-certificate, a saved
 * one at /documents/bill-certificate/:id, a copy at ?copy=<id>.
 */
export function BillCertificatePage() {
  const source = useProceedingsSource(billCertificateTypeId)

  if (source.status === "not-found") return <NotFoundPage />
  if (source.status === "loading") {
    return (
      <div className="mx-auto max-w-7xl">
        <OfficeProfileSkeleton />
      </div>
    )
  }

  const { profile, documentId, saved, copy, startFrom } = source
  const initial = copy
    ? copyCertificate(toCertificateForm(copy.document.data, profile))
    : saved
      ? toCertificateForm(saved.data, profile)
      : startFrom
        ? toCertificateForm(startFrom, profile)
        : newCertificate(profile)

  return (
    <CertificateEditor
      key={copy ? `copy-${copy.id}` : (documentId ?? "new")}
      initial={initial}
      documentId={documentId}
      edited={saved?.edited}
      isCopy={copy !== undefined}
      profile={profile}
    />
  )
}
