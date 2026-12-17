export type DocumentCategory = "Proceedings" | "Applications"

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
    category: "Applications",
    available: false,
  },
]

export const documentCategories: DocumentCategory[] = [
  "Proceedings",
  "Applications",
]

export function getDocumentType(id: string | undefined) {
  return documentTypes.find((type) => type.id === id)
}
