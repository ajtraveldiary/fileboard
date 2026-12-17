import { createBrowserRouter } from "react-router"

import { AppLayout, type RouteHandle } from "@/components/app-layout"
import { DocumentPage } from "@/components/pages/document-page"
import { EmployeesPage } from "@/components/pages/employees-page"
import { HomePage } from "@/components/pages/home-page"
import { NotFoundPage } from "@/components/pages/not-found-page"
import { OfficeProfilePage } from "@/components/pages/office-profile-page"
import { PayCalculatorPage } from "@/components/pages/pay-calculator-page"
import { PrintCheckPage } from "@/components/pages/print-check-page"
import { RouteError } from "@/components/pages/route-error"
import { SavedDocumentsPage } from "@/components/pages/saved-documents-page"
import { SettingsPage } from "@/components/pages/settings-page"
import { getDocumentType } from "@/lib/document-types"

export const router = createBrowserRouter([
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
