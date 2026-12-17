import type { ComponentProps } from "react"

import { cn } from "@/lib/utils"

/**
 * A sheet of A4 paper. On screen it shows the page with its margins and
 * scrolls sideways in narrow windows; when printed, the margins come from
 * `@page` in index.css and only the sheet's content is printed.
 */
export function A4Page({ className, ...props }: ComponentProps<"article">) {
  return (
    <div className="overflow-x-auto pb-4 print:overflow-visible print:pb-0">
      <article className={cn("a4-page", className)} {...props} />
    </div>
  )
}
