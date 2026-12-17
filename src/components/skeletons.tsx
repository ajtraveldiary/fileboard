/**
 * Loading placeholders shaped like the screens they stand in for, built from
 * the free ReUI skeleton patterns (c-skeleton-2, -4, -5, -7).
 */
import { Frame, FrameHeader, FramePanel } from "@/components/reui/frame"
import { Skeleton } from "@/components/ui/skeleton"

function repeat(count: number) {
  return Array.from({ length: count }, (_, index) => index)
}

function LoadingRegion({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div role="status" aria-busy aria-label={label} className={className}>
      {children}
    </div>
  )
}

/** A frame title and description, as in `FrameHeader`. */
function FrameHeaderSkeleton() {
  return (
    <FrameHeader className="gap-2">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-4 w-3/4" />
    </FrameHeader>
  )
}

/** The office profile: readiness card, tabs and a table. */
export function OfficeProfileSkeleton({ rows = 3 }: { rows?: number }) {
  const cells = (
    <>
      <Skeleton className="h-4 flex-1" />
      <Skeleton className="hidden h-4 w-28 shrink-0 sm:block" />
      <Skeleton className="hidden h-4 w-36 shrink-0 md:block" />
    </>
  )

  return (
    <LoadingRegion label="Loading office profile" className="grid gap-4">
      <Frame spacing="sm">
        <FrameHeaderSkeleton />
        <FramePanel className="grid gap-3 sm:grid-cols-2">
          {repeat(2).map((index) => (
            <div key={index} className="flex items-center gap-2">
              <Skeleton className="size-4 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-40" />
            </div>
          ))}
        </FramePanel>
      </Frame>
      <div className="flex gap-4">
        {repeat(3).map((index) => (
          <Skeleton key={index} className="h-5 w-24" />
        ))}
      </div>
      <div className="space-y-4">
        <Skeleton className="h-8 w-full max-w-sm" />
        <div className="overflow-hidden rounded-lg border">
          <div className="flex items-center gap-6 border-b bg-muted/40 px-4 py-3">
            {cells}
          </div>
          {repeat(rows).map((index) => (
            <div
              key={index}
              className="flex items-center gap-6 border-b px-4 py-3 last:border-b-0"
            >
              {cells}
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  )
}

/** The employees screen: search box and a data grid with a header row. */
export function EmployeeTableSkeleton({ rows = 6 }: { rows?: number }) {
  const cells = (
    <>
      <Skeleton className="h-4 w-20 shrink-0" />
      <Skeleton className="h-4 flex-1" />
      <Skeleton className="hidden h-4 w-36 shrink-0 md:block" />
      <Skeleton className="hidden h-4 w-16 shrink-0 lg:block" />
      <Skeleton className="hidden h-4 w-20 shrink-0 lg:block" />
      <Skeleton className="hidden h-4 w-28 shrink-0 sm:block" />
      <Skeleton className="h-4 w-24 shrink-0" />
    </>
  )

  return (
    <LoadingRegion label="Loading employees" className="space-y-4">
      <Skeleton className="h-8 w-full max-w-sm" />
      <div className="overflow-hidden rounded-lg border">
        <div className="flex items-center gap-6 border-b bg-muted/40 px-4 py-3">
          {cells}
        </div>
        {repeat(rows).map((index) => (
          <div
            key={index}
            className="flex items-center gap-6 border-b px-4 py-3 last:border-b-0"
          >
            {cells}
          </div>
        ))}
      </div>
    </LoadingRegion>
  )
}

/** A list of small cards, one per saved document. */
export function DocumentListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <LoadingRegion label="Loading saved documents">
      <Frame spacing="sm" stacked className="w-full">
        {repeat(rows).map((index) => (
          <FramePanel key={index} className="space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3.5 w-2/3" />
          </FramePanel>
        ))}
      </Frame>
    </LoadingRegion>
  )
}
