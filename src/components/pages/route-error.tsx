import { TriangleAlert } from "lucide-react"
import { isRouteErrorResponse, useRouteError } from "react-router"

import { Button } from "@/components/ui/button"
import { IconTile } from "@/components/reui/icon-tile"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { pageErrorText } from "@/lib/app-errors"

function describeError(error: unknown) {
  if (isRouteErrorResponse(error)) {
    return {
      title: "Something went wrong",
      description: `${error.status} ${error.statusText}`,
    }
  }
  return pageErrorText(error)
}

export function RouteError() {
  const error = useRouteError()
  const { title, description } = describeError(error)

  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <IconTile variant="frame" size="lg" aria-hidden="true">
              <TriangleAlert />
            </IconTile>
          </EmptyMedia>
          <EmptyTitle>{title}</EmptyTitle>
          <EmptyDescription>{description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => window.location.reload()}>
              Reload this page
            </Button>
            <Button
              variant="outline"
              onClick={() => window.location.assign("/")}
            >
              Go to documents
            </Button>
          </div>
        </EmptyContent>
      </Empty>
    </div>
  )
}
