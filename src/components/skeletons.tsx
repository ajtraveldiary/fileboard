/**
 * Loading placeholders shaped like the screens they stand in for, built from
 * the free ReUI skeleton patterns (c-skeleton-2, -4, -5, -7).
 */
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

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

/** A card title and description, as in `CardHeader`. */
function CardHeaderSkeleton() {
  return (
    <CardHeader className="gap-2">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-4 w-3/4" />
    </CardHeader>
  )
}

/** A label above an input, side by side in English and Malayalam. */
function BilingualFieldSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-4 w-28" />
      <div className="grid gap-2 sm:grid-cols-2">
        {repeat(2).map((index) => (
          <Skeleton
            key={index}
            className={cn("w-full", tall ? "h-16" : "h-8")}
          />
        ))}
      </div>
    </div>
  )
}

/** The office profile form: readiness, office, officers, file number, copy to. */
export function OfficeProfileSkeleton() {
  return (
    <LoadingRegion label="Loading office profile" className="grid gap-4">
      <Card size="sm">
        <CardHeaderSkeleton />
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {repeat(4).map((index) => (
            <div key={index} className="flex items-center gap-2">
              <Skeleton className="size-4 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-40" />
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeaderSkeleton />
        <CardContent className="grid gap-5">
          {repeat(4).map((index) => (
            <BilingualFieldSkeleton key={index} tall={index === 3} />
          ))}
        </CardContent>
      </Card>
      {repeat(2).map((index) => (
        <Card key={index}>
          <CardHeaderSkeleton />
          <CardContent className="grid gap-5">
            <BilingualFieldSkeleton />
            <Skeleton className="h-8 w-32" />
          </CardContent>
        </Card>
      ))}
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
          <Skeleton className="h-4 w-14 shrink-0 opacity-0" />
        </div>
        {repeat(rows).map((index) => (
          <div
            key={index}
            className="flex items-center gap-6 border-b px-4 py-3 last:border-b-0"
          >
            {cells}
            <div className="flex w-14 shrink-0 justify-end gap-1">
              <Skeleton className="size-6 rounded-md" />
              <Skeleton className="size-6 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </LoadingRegion>
  )
}

/** A list of small cards, one per saved document. */
export function DocumentListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <LoadingRegion label="Loading saved documents" className="grid gap-3">
      {repeat(rows).map((index) => (
        <Card key={index} size="sm">
          <CardHeader className="gap-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3.5 w-2/3" />
          </CardHeader>
        </Card>
      ))}
    </LoadingRegion>
  )
}
