import { lazy, Suspense } from "react"
import { createBrowserRouter } from "react-router"

import { AppLayout, type RouteHandle } from "@/components/app-layout"
import { HomePage } from "@/components/pages/home-page"
import { RouteError } from "@/components/pages/route-error"
import { PageSkeleton } from "@/components/skeletons"
import { getDocumentType } from "@/lib/document-types"
import { loadPage } from "@/lib/load-page"

// The home page ships with the app. Every other page downloads the first
// time it is opened, so the first visit loads only what the home page needs.
// A download that stalls fails after 15 seconds instead of loading forever.
const DocumentPage = lazy(() =>
  loadPage(() => import("@/components/pages/document-page")).then((m) => ({
    default: m.DocumentPage,
  }))
)
const EditDocumentPage = lazy(() =>
  loadPage(() => import("@/components/pages/edit-document-page")).then((m) => ({
    default: m.EditDocumentPage,
  }))
)
const EmployeesPage = lazy(() =>
  loadPage(() => import("@/components/pages/employees-page")).then((m) => ({
    default: m.EmployeesPage,
  }))
)
const NotFoundPage = lazy(() =>
  loadPage(() => import("@/components/pages/not-found-page")).then((m) => ({
    default: m.NotFoundPage,
  }))
)
const OfficeProfilePage = lazy(() =>
  loadPage(() => import("@/components/pages/office-profile-page")).then(
    (m) => ({
      default: m.OfficeProfilePage,
    })
  )
)
const PayCalculatorPage = lazy(() =>
  loadPage(() => import("@/components/pages/pay-calculator-page")).then(
    (m) => ({
      default: m.PayCalculatorPage,
    })
  )
)
const PrintCheckPage = lazy(() =>
  loadPage(() => import("@/components/pages/print-check-page")).then((m) => ({
    default: m.PrintCheckPage,
  }))
)
const SavedDocumentsPage = lazy(() =>
  loadPage(() => import("@/components/pages/saved-documents-page")).then(
    (m) => ({
      default: m.SavedDocumentsPage,
    })
  )
)
const SettingsPage = lazy(() =>
  loadPage(() => import("@/components/pages/settings-page")).then((m) => ({
    default: m.SettingsPage,
  }))
)

export const router = createBrowserRouter([
  {
    // The text editor fills the window: no sidebar or breadcrumb.
    path: "/documents/:typeId/:documentId/edit",
    element: (
      <Suspense fallback={<PageSkeleton />}>
        <EditDocumentPage />
      </Suspense>
    ),
    errorElement: <RouteError />,
  },
  {
    path: "/",
    element: <AppLayout />,
    errorElement: <RouteError />,
    handle: { crumb: "Documents" } satisfies RouteHandle,
    children: [
      { index: true, element: <HomePage /> },
      {
        // A new document, or with :documentId a saved one.
        path: "documents/:typeId/:documentId?",
        element: <DocumentPage />,
        handle: {
          crumb: (params) =>
            getDocumentType(params.typeId)?.title ?? "Not found",
        } satisfies RouteHandle,
      },
      {
        path: "office",
        element: <OfficeProfilePage />,
        handle: { crumb: "Office profile" } satisfies RouteHandle,
      },
      {
        path: "employees",
        element: <EmployeesPage />,
        handle: { crumb: "Employees" } satisfies RouteHandle,
      },
      {
        path: "pay-calculator",
        element: <PayCalculatorPage />,
        handle: { crumb: "Pay calculator" } satisfies RouteHandle,
      },
      {
        path: "saved",
        element: <SavedDocumentsPage />,
        handle: { crumb: "Saved documents" } satisfies RouteHandle,
      },
      {
        path: "settings",
        handle: { crumb: "Settings" } satisfies RouteHandle,
        children: [
          { index: true, element: <SettingsPage /> },
          {
            path: "print-check",
            element: <PrintCheckPage />,
            handle: { crumb: "Print check" } satisfies RouteHandle,
          },
        ],
      },
      {
        path: "*",
        element: <NotFoundPage />,
        handle: { crumb: "Not found" } satisfies RouteHandle,
      },
    ],
  },
])
