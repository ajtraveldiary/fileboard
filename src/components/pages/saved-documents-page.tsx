import { useLiveQuery } from "dexie-react-hooks"
import { Archive } from "lucide-react"
import { Link } from "react-router"

import { PageHeader } from "@/components/page-header"
import { DocumentListSkeleton } from "@/components/skeletons"
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
import { FileType } from "@/components/reui/file-type"
import { IconTile } from "@/components/reui/icon-tile"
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
        description="Documents you make are kept in this browser on this device. Click one to open it."
      />

      {documents === undefined ? (
        <DocumentListSkeleton />
      ) : documents.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia>
              <IconTile variant="frame" size="lg" aria-hidden="true">
                <Archive />
              </IconTile>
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
            <FramePanel key={document.id} className="p-0">
              <Link
                to={`/documents/${document.type}/${document.id}`}
                className="flex items-center gap-3 rounded-[inherit] p-4 transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <FileType type="document" aria-hidden="true" />
                <div className="min-w-0 space-y-1">
                  <FrameTitle>{document.title}</FrameTitle>
                  <FrameDescription>
                    {getDocumentType(document.type)?.title ?? document.type} ·{" "}
                    {document.language === "ml" ? "Malayalam" : "English"} ·{" "}
                    {dateFormat.format(document.updatedAt)}
                  </FrameDescription>
                </div>
              </Link>
            </FramePanel>
          ))}
        </Frame>
      )}
    </div>
  )
}
