import { useLiveQuery } from "dexie-react-hooks"
import { Archive } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { DocumentListSkeleton } from "@/components/skeletons"
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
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
        <Frame spacing="sm" stacked className="w-full">
          <FrameHeader>
            <FrameTitle>All documents</FrameTitle>
            <FrameDescription>
              {documents.length} document{documents.length === 1 ? "" : "s"},
              most recently changed first
            </FrameDescription>
          </FrameHeader>
          {documents.map((document) => (
            <FramePanel key={document.id} className="space-y-1">
              <FrameTitle>{document.title}</FrameTitle>
              <FrameDescription>
                {getDocumentType(document.type)?.title ?? document.type} ·{" "}
                {document.language === "ml" ? "Malayalam" : "English"} ·{" "}
                {dateFormat.format(document.updatedAt)}
              </FrameDescription>
            </FramePanel>
          ))}
        </Frame>
      )}
    </div>
  )
}
