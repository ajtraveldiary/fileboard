import { Hammer } from "lucide-react"
import type { ComponentType } from "react"
import { Link, useParams } from "react-router"

import { IncrementOrderPage } from "@/components/increment-order/increment-order-page"
import { NotFoundPage } from "@/components/pages/not-found-page"
import { PageHeader } from "@/components/page-header"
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
import { getDocumentType } from "@/lib/document-types"
import { incrementOrderType } from "@/lib/increment-order"

/**
 * The form page of each kind of document, by type id. A document listed in
 * `documents/registry.ts` adds its page here.
 */
const formPages: Record<string, ComponentType> = {
  [incrementOrderType]: IncrementOrderPage,
}

export function DocumentPage() {
  const { typeId } = useParams()
  const type = getDocumentType(typeId)

  if (!type?.available) return <NotFoundPage />
  const FormPage = formPages[type.id]
  if (FormPage) return <FormPage />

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
