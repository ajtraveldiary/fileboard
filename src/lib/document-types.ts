export type DocumentCategory = "Proceedings" | "Forms" | "Certificates"

export interface DocumentType {
  id: string
  title: string
  description: string
  category: DocumentCategory
  available: boolean
  /** A preset of the proceedings builder, offered in its Preset list. */
  preset?: boolean
}

/** The proceedings builder: opens on the preset used last. */
export const proceedingsBuilderId = "proceedings"

export const documentTypes: DocumentType[] = [
  {
    id: proceedingsBuilderId,
    title: "Proceedings Builder",
    description:
      "Any proceeding: pick a preset and the order fills in, or type your own.",
    category: "Proceedings",
    available: true,
  },
  {
    id: "annual-increment",
    title: "Annual Increment",
    description:
      "Sanction of annual increment for one or many employees in one order.",
    category: "Proceedings",
    available: true,
    preset: true,
  },
  {
    id: "general-proceeding",
    title: "General Proceeding",
    description: "Any other order: type the subject, Read and body yourself.",
    category: "Proceedings",
    available: true,
    preset: true,
  },
  {
    id: "leave-sanction",
    title: "Leave Sanction",
    description: "Earned leave, half pay leave, commuted leave or LWA.",
    category: "Proceedings",
    available: false,
    preset: true,
  },
  {
    id: "el-surrender",
    title: "Earned Leave Surrender",
    description: "Sanction of surrender of earned leave.",
    category: "Proceedings",
    available: false,
    preset: true,
  },
  {
    id: "probation-declaration",
    title: "Probation Declaration",
    description: "Declaration of satisfactory completion of probation.",
    category: "Proceedings",
    available: false,
    preset: true,
  },
  {
    id: "leave-application",
    title: "Leave Application",
    description: "An employee's own application for leave.",
    category: "Forms",
    available: false,
  },
  {
    id: "bill-certificate",
    title: "Bill Certificate",
    description:
      "The certificates for a salary or claim bill: pick the kind of bill and tick the statements.",
    category: "Certificates",
    available: true,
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

/** The presets of the proceedings builder, finished or coming soon. */
export const proceedingsPresets = documentTypes.filter((type) => type.preset)

export function getDocumentType(id: string | undefined) {
  return documentTypes.find((type) => type.id === id)
}
