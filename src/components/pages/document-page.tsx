import { Hammer } from "lucide-react"
import type { ComponentType } from "react"
import { Link, Navigate, useParams } from "react-router"

import { BillCertificatePage } from "@/components/certificates/bill-certificate-page"
import { NotFoundPage } from "@/components/pages/not-found-page"
import { PageHeader } from "@/components/page-header"
import { presetPages } from "@/components/proceedings/presets"
import { buttonVariants } from "@/components/ui/button"
import { IconTile } from "@/components/reui/icon-tile"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { billCertificateTypeId } from "@/lib/certificates/bill-certificate"
import { getDocumentType, proceedingsBuilderId } from "@/lib/document-types"
import { lastPreset } from "@/lib/last-preset"

/**
 * The form page of each kind of document, by type id. Every proceeding is
 * a preset of the proceedings builder (`proceedings/presets.tsx`); forms and
 * certificates add their pages here.
 */
const formPages: Record<string, ComponentType> = {
  ...presetPages,
  [billCertificateTypeId]: BillCertificatePage,
}

export function DocumentPage() {
  const { typeId, documentId } = useParams()
  const type = getDocumentType(typeId)

  if (!type?.available) return <NotFoundPage />
  // The builder itself opens on the preset used last.
  if (type.id === proceedingsBuilderId && !documentId) {
    return <Navigate to={`/documents/${lastPreset()}`} replace />
  }
  const FormPage = formPages[type.id]
  // Keyed by type: each preset starts its own order.
  if (FormPage) return <FormPage key={type.id} />

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={type.title} description={type.description} />
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia>
            <IconTile variant="frame" size="lg" aria-hidden="true">
              <Hammer />
            </IconTile>
          </EmptyMedia>
          <EmptyTitle>This form is being built</EmptyTitle>
          <EmptyDescription>
            The {type.title.toLowerCase()} form arrives in the next update.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link to="/" className={buttonVariants({ variant: "outline" })}>
            Back to documents
          </Link>
        </EmptyContent>
      </Empty>
    </div>
  )
}
