import { Hammer } from "lucide-react"
import { Link, useParams } from "react-router"

import { NotFoundPage } from "@/components/pages/not-found-page"
import { PageHeader } from "@/components/page-header"
import { buttonVariants } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { getDocumentType } from "@/lib/document-types"

export function DocumentPage() {
  const { typeId } = useParams()
  const type = getDocumentType(typeId)

  if (!type?.available) return <NotFoundPage />

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={type.title} description={type.description} />
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Hammer />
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
