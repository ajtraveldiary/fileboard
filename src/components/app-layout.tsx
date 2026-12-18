import { Fragment, Suspense, useEffect, useRef, useState } from "react"
import {
  Link,
  Outlet,
  useLocation,
  useMatches,
  useNavigationType,
} from "react-router"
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
import { usePageTitle } from "@/hooks/use-page-title"

/** Set on a route's `handle` to show it in the breadcrumb. */
export interface RouteHandle {
  crumb: string | ((params: Params) => string)
}

function hasCrumb(match: UIMatch): match is UIMatch<unknown, RouteHandle> {
  const handle = match.handle as Partial<RouteHandle> | undefined
  return handle?.crumb !== undefined
}

/** The breadcrumb of the page open: "Documents", "Annual Increment". */
function useCrumbs() {
  return useMatches()
    .filter(hasCrumb)
    .map((match) => ({
      path: match.pathname,
      label:
        typeof match.handle.crumb === "function"
          ? match.handle.crumb(match.params)
          : match.handle.crumb,
    }))
}

const contentId = "content"

/** Moves the keyboard to the page itself, past the sidebar. */
function focusContent() {
  document.getElementById(contentId)?.focus({ preventScroll: true })
}

/**
 * After a link opens another page, the keyboard starts on that page, as it
 * would after a full page load, instead of staying in the sidebar.
 */
function useFocusOnNavigate() {
  const { pathname } = useLocation()
  const type = useNavigationType()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (type === "PUSH") focusContent()
  }, [pathname, type])
}

/** The first thing Tab reaches: a jump past the sidebar to the page. */
function SkipLink() {
  return (
    <a
      href={`#${contentId}`}
      onClick={(event) => {
        event.preventDefault()
        focusContent()
      }}
      className="sr-only rounded-md bg-background px-3 py-2 text-sm font-medium shadow-md ring-2 ring-ring focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
    >
      Skip to content
    </a>
  )
}

function AppBreadcrumb({ crumbs }: { crumbs: ReturnType<typeof useCrumbs> }) {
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

/**
 * The sidebar as it was last left (the sidebar keeps that in a cookie), or
 * at first open only where the screen has room for it beside the page:
 * tablets start with the icons alone.
 */
function sidebarStartsOpen() {
  const saved = document.cookie.match(/(?:^|; )sidebar_state=(true|false)/)
  if (saved) return saved[1] === "true"
  return window.matchMedia("(min-width: 1024px)").matches
}

export function AppLayout() {
  const [startsOpen] = useState(sidebarStartsOpen)
  const crumbs = useCrumbs()
  // The home page is the app itself: its tab is just "FileBoard".
  usePageTitle(crumbs.length > 1 ? crumbs.at(-1)?.label : undefined)
  useFocusOnNavigate()
  return (
    <TooltipProvider>
      <SkipLink />
      <SidebarProvider defaultOpen={startsOpen}>
        <AppSidebar />
        <SidebarInset className="min-w-0">
          <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4 print:hidden">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <AppBreadcrumb crumbs={crumbs} />
            <div className="ml-auto">
              <ThemeMenu />
            </div>
          </header>
          <div
            id={contentId}
            tabIndex={-1}
            className="flex-1 p-4 outline-none sm:p-6 print:p-0"
          >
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
