import { useLiveQuery } from "dexie-react-hooks"
import { Archive } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { DocumentListSkeleton } from "@/components/skeletons"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { getDocumentType } from "@/lib/document-types"
import { listDocuments } from "@/lib/storage"

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
})

export function SavedDocumentsPage() {
  const documents = useLiveQuery(listDocuments)

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Saved documents"
        description="Documents you make are kept in this browser on this device."
      />

      {documents === undefined ? (
        <DocumentListSkeleton />
      ) : documents.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Archive />
            </EmptyMedia>
            <EmptyTitle>No saved documents yet</EmptyTitle>
            <EmptyDescription>
              Documents you make will be listed here.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-3">
          {documents.map((document) => (
            <Card key={document.id} size="sm">
              <CardHeader>
                <CardTitle>{document.title}</CardTitle>
                <CardDescription>
                  {getDocumentType(document.type)?.title ?? document.type} ·{" "}
                  {document.language === "ml" ? "Malayalam" : "English"} ·{" "}
                  {dateFormat.format(document.updatedAt)}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
