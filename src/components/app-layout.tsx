import { Fragment, Suspense } from "react"
import { Link, Outlet, useMatches } from "react-router"
import type { Params, UIMatch } from "react-router"

import { AppSidebar } from "@/components/app-sidebar"
import { PageSkeleton } from "@/components/skeletons"
import { ThemeMenu } from "@/components/theme-menu"
import { UpdateNotice } from "@/components/update-notice"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"

/** Set on a route's `handle` to show it in the breadcrumb. */
export interface RouteHandle {
  crumb: string | ((params: Params) => string)
}

function hasCrumb(match: UIMatch): match is UIMatch<unknown, RouteHandle> {
  const handle = match.handle as Partial<RouteHandle> | undefined
  return handle?.crumb !== undefined
}

function AppBreadcrumb() {
  const crumbs = useMatches()
    .filter(hasCrumb)
    .map((match) => ({
      path: match.pathname,
      label:
        typeof match.handle.crumb === "function"
          ? match.handle.crumb(match.params)
          : match.handle.crumb,
    }))

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => (
          <Fragment key={crumb.path}>
            {index > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem>
              {index === crumbs.length - 1 ? (
                <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink render={<Link to={crumb.path} />}>
                  {crumb.label}
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

export function AppLayout() {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="min-w-0">
          <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4 print:hidden">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <AppBreadcrumb />
            <div className="ml-auto">
              <ThemeMenu />
            </div>
          </header>
          <div className="flex-1 p-6 print:p-0">
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </div>
        </SidebarInset>
      </SidebarProvider>
      <UpdateNotice />
    </TooltipProvider>
  )
}
