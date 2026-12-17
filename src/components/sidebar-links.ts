import {
  Archive,
  Award,
  Building2,
  Calculator,
  ClipboardList,
  ScrollText,
  Settings,
  Users,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

import type { DocumentCategory } from "@/lib/document-types"

/** The icon each document category shows in the sidebar. */
export const categoryIcons: Record<DocumentCategory, LucideIcon> = {
  Proceedings: ScrollText,
  Forms: ClipboardList,
  Certificates: Award,
}

export interface PageLink {
  to: string
  label: string
  icon: LucideIcon
  /** More words the sidebar search finds the page by. */
  keywords: string
}

export const payCalculatorLink: PageLink = {
  to: "/pay-calculator",
  label: "Pay calculator",
  icon: Calculator,
  keywords: "tools pay fixation scale increment",
}

export const employeesLink: PageLink = {
  to: "/employees",
  label: "Employees",
  icon: Users,
  keywords: "staff PEN",
}

export const officeProfileLink: PageLink = {
  to: "/office",
  label: "Office profile",
  icon: Building2,
  keywords: "office officer copy to file number",
}

export const savedDocumentsLink: PageLink = {
  to: "/saved",
  label: "Saved documents",
  icon: Archive,
  keywords: "orders saved",
}

export const settingsLink: PageLink = {
  to: "/settings",
  label: "Settings",
  icon: Settings,
  keywords: "storage backup print check",
}

/** Pages the sidebar search can find. */
export const pageLinks: PageLink[] = [
  payCalculatorLink,
  employeesLink,
  officeProfileLink,
  savedDocumentsLink,
  settingsLink,
]
