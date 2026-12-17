export type DocumentCategory = "Proceedings" | "Forms" | "Certificates"

export interface DocumentType {
  id: string
  title: string
  description: string
  category: DocumentCategory
  available: boolean
}

export const documentTypes: DocumentType[] = [
  {
    id: "annual-increment",
    title: "Annual Increment",
    description:
      "Sanction of annual increment for one or many employees in one order.",
    category: "Proceedings",
    available: true,
  },
  {
    id: "leave-sanction",
    title: "Leave Sanction",
    description: "Earned leave, half pay leave, commuted leave or LWA.",
    category: "Proceedings",
    available: false,
  },
  {
    id: "el-surrender",
    title: "Earned Leave Surrender",
    description: "Sanction of surrender of earned leave.",
    category: "Proceedings",
    available: false,
  },
  {
    id: "probation-declaration",
    title: "Probation Declaration",
    description: "Declaration of satisfactory completion of probation.",
    category: "Proceedings",
    available: false,
  },
  {
    id: "leave-application",
    title: "Leave Application",
    description: "An employee's own application for leave.",
    category: "Forms",
    available: false,
  },
  {
    id: "service-certificate",
    title: "Service Certificate",
    description: "Posts held and periods of service of an employee.",
    category: "Certificates",
    available: false,
  },
  {
    id: "salary-certificate",
    title: "Salary Certificate",
    description: "Pay, allowances and deductions of an employee for a month.",
    category: "Certificates",
    available: false,
  },
]

export const documentCategories: DocumentCategory[] = [
  "Proceedings",
  "Forms",
  "Certificates",
]

/** Finished document types, shown under Featured in the sidebar. */
export const featuredDocumentTypes = documentTypes.filter(
  (type) => type.available
)

export function getDocumentType(id: string | undefined) {
  return documentTypes.find((type) => type.id === id)
}
