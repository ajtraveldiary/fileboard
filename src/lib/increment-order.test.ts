import { beforeEach, describe, expect, it } from "vitest"

import { db, type Employee, type OfficeProfile } from "@/lib/db"
import { saveEmployee } from "@/lib/employees"
import {
  countErrors,
  defaultSubject,
  duplicateIncrementOrder,
  emptyRow,
  employeeUpdate,
  isDueBy,
  newIncrementOrder,
  orderFileNumber,
  rowFigures,
  rowFromEmployee,
  saveIncrementOrder,
  switchLanguage,
  toIncrementOrderForm,
  validateOrder,
  validateRow,
  type IncrementOrderForm,
  type IncrementRowForm,
} from "@/lib/increment-order"
import {
  getOfficeProfile,
  saveCopyToLine,
  saveOffice,
  saveOfficer,
} from "@/lib/office-profile"

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

const profile: OfficeProfile = {
  id: "default",
  offices: [
    {
      id: "office-1",
      name: {
        en: "District Medical Office (Health)",
        ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസ് (ആരോഗ്യം)",
      },
      address: { en: "Palakkad", ml: "പാലക്കാട്" },
      place: { en: "Palakkad", ml: "പാലക്കാട്" },
      fileNumberPattern: "A1-{no}/{year}/DMO",
    },
  ],
  defaultOfficeId: "office-1",
  officers: [
    {
      id: "officer-1",
      name: { en: "Dr. A. B. Kumar", ml: "" },
      designation: { en: "District Medical Officer (Health)", ml: "" },
    },
  ],
  defaultOfficerId: "officer-1",
  copyTo: [
    {
      id: "c1",
      en: "The Sub Treasury Officer concerned",
      ml: "ബന്ധപ്പെട്ട സബ് ട്രഷറി ഓഫീസർ",
    },
    { id: "c2", en: "Stock file", ml: "" },
  ],
  updatedAt: 0,
}

function row(overrides: Partial<IncrementRowForm> = {}): IncrementRowForm {
  return {
    ...emptyRow(),
    pen: "123456",
    name: { en: "Anitha K. R.", ml: "" },
    designation: { en: "Junior Health Inspector Gr. I", ml: "" },
    gender: "female",
    scaleCode: "S7",
    presentPay: "31100",
    lastIncrementDate: "2025-06-01",
    ...overrides,
  }
}

function order(
  overrides: Partial<IncrementOrderForm> = {}
): IncrementOrderForm {
  return {
    ...newIncrementOrder(profile, "en", "2026-06-10"),
    fileNo: "1234",
    rows: [row()],
    ...overrides,
  }
}

describe("a new order", () => {
  it("starts from the profile's defaults in the chosen language", () => {
    const form = newIncrementOrder(profile, "ml", "2026-12-17")
    expect(form.officeId).toBe("office-1")
    expect(form.officerId).toBe("officer-1")
    expect(form.fileYear).toBe("2026")
    expect(form.orderDate).toBe("2026-12-17")
    expect(form.subject).toBe(defaultSubject.ml)
    // A line with no Malayalam is left out.
    expect(form.copyTo).toEqual(["ബന്ധപ്പെട്ട സബ് ട്രഷറി ഓഫീസർ"])
  })

  it("switches default text with the language but keeps the clerk's own", () => {
    const form = newIncrementOrder(profile, "en")
    const switched = switchLanguage(form, profile, "ml")
    expect(switched.subject).toBe(defaultSubject.ml)
    expect(switched.references[0]).toMatch(/^സ.ഉ.\(പി\)/)

    const edited = switchLanguage(
      { ...form, subject: "Own subject", copyTo: ["Own line"] },
      profile,
      "ml"
    )
    expect(edited.subject).toBe("Own subject")
    expect(edited.copyTo).toEqual(["Own line"])
  })

  it("fills the file number pattern", () => {
    expect(orderFileNumber(order(), profile)).toBe("A1-1234/2026/DMO")
    expect(orderFileNumber(order({ fileNo: "" }), profile)).toBe(
      "A1-…/2026/DMO"
    )
  })

  it("reads an older saved order with missing fields", () => {
    const form = toIncrementOrderForm({
      fileNo: "9",
      rows: [{ pen: "123456" }],
    })
    expect(form.fileNo).toBe("9")
    expect(form.rows[0].bar).toBe("none")
    expect(form.rows[0].pen).toBe("123456")
  })
})

describe("row figures", () => {
  it("works out the next stage and dates", () => {
    const figures = rowFigures(row())
    expect(figures.newPay).toBe(32000)
    expect(figures.effectiveFrom).toBe("2026-06-01")
    expect(figures.nextDueFrom).toBe("2027-06-01")
    expect(figures.overridden).toBe(false)
  })

  it("waits for scale, pay and date", () => {
    const figures = rowFigures(row({ presentPay: "" }))
    expect(figures.calculation).toBeNull()
    expect(figures.newPay).toBeNull()
  })

  it("moves the next increment with an overridden date", () => {
    const figures = rowFigures(row({ effectiveFromOverride: "2026-07-01" }))
    expect(figures.effectiveFrom).toBe("2026-07-01")
    expect(figures.nextDueFrom).toBe("2027-07-01")
    expect(figures.overridden).toBe(true)
  })
})

describe("validateRow", () => {
  it("accepts a complete row", () => {
    expect(validateRow(row(), "en")).toEqual({})
  })

  it("asks for the Malayalam name and designation in a Malayalam order", () => {
    const errors = validateRow(row(), "ml")
    expect(errors.name).toBe("Enter the name in Malayalam.")
    expect(errors.designation).toBe("Enter the designation in Malayalam.")
  })

  it("refuses the same PEN twice", () => {
    const first = row()
    const second = row({ pen: "123 456" })
    expect(validateRow(second, "en", [first, second]).pen).toMatch(/already/)
  })

  it("puts the engine's error on the pay", () => {
    expect(validateRow(row({ presentPay: "31200" }), "en").presentPay).toMatch(
      /not a stage of S7/
    )
  })

  it("holds a barred increment until the clerk decides", () => {
    expect(validateRow(row({ bar: "probation" }), "en").bar).toMatch(/Decide/)
    expect(
      validateRow(row({ bar: "probation", barCleared: true }), "en").bar
    ).toBeUndefined()
  })

  it("checks an overridden new pay is a stage above the present pay", () => {
    expect(
      validateRow(row({ newPayOverride: "31000" }), "en").newPayOverride
    ).toMatch(/more than the present pay/)
    expect(
      validateRow(row({ newPayOverride: "32500" }), "en").newPayOverride
    ).toBe("Not a stage of S7.")
    expect(validateRow(row({ newPayOverride: "32900" }), "en")).toEqual({})
  })
})

describe("validateOrder", () => {
  it("accepts a complete order", () => {
    expect(countErrors(validateOrder(order(), profile))).toBe(0)
  })

  it("names what the office profile lacks for a Malayalam order", () => {
    const errors = validateOrder(order({ language: "ml", rows: [] }), profile)
    expect(errors.order.officerId).toMatch(/in Malayalam/)
    expect(errors.order.officeId).toBeUndefined()
    expect(errors.order.rows).toBe("Add at least one employee.")
  })

  it("needs an office and officer", () => {
    const errors = validateOrder(order(), null)
    expect(errors.order.officeId).toBeDefined()
    expect(errors.order.officerId).toBeDefined()
  })
})

const employee: Employee = {
  id: "e1",
  pen: "123456",
  name: { en: "Anitha K. R.", ml: "" },
  designation: { en: "Junior Health Inspector Gr. I", ml: "" },
  gender: "female",
  dateOfBirth: "1985-06-02",
  scaleCode: "",
  presentPay: 0,
  lastIncrementDate: "",
  createdAt: 1,
  updatedAt: 1,
}

describe("employeeUpdate", () => {
  it("fills missing details and moves pay to the sanctioned increment", () => {
    const update = employeeUpdate(
      employee,
      row({ name: { en: "Changed", ml: "അനിത കെ. ആർ." } }),
      5
    )
    expect(update?.name).toEqual({ en: "Anitha K. R.", ml: "അനിത കെ. ആർ." })
    expect(update?.scaleCode).toBe("S7")
    expect(update?.presentPay).toBe(32000)
    expect(update?.lastIncrementDate).toBe("2026-06-01")
    expect(update?.updatedAt).toBe(5)
  })

  it("leaves a later saved increment alone", () => {
    const later = {
      ...employee,
      scaleCode: "S7",
      presentPay: 32900,
      lastIncrementDate: "2027-06-01",
    }
    expect(employeeUpdate(later, row())).toBeNull()
  })
})

describe("isDueBy", () => {
  it("is true when the next increment is drawn by the end of the month", () => {
    const withPay = {
      ...employee,
      scaleCode: "S7",
      presentPay: 31100,
      lastIncrementDate: "2025-06-01",
    }
    expect(isDueBy(withPay, "2026-06-20")).toBe(true)
    expect(isDueBy(withPay, "2026-05-31")).toBe(false)
    expect(isDueBy(employee, "2026-06-20")).toBe(false)
  })
})

describe("saveIncrementOrder", () => {
  async function saveProfile() {
    const office = await saveOffice({
      name: profile.offices[0].name,
      address: profile.offices[0].address,
      place: profile.offices[0].place,
      fileNumberPattern: "A1-{no}/{year}/DMO",
    })
    const officer = await saveOfficer({
      name: profile.officers[0].name,
      designation: profile.officers[0].designation,
    })
    await saveCopyToLine({ en: "Stock file", ml: "" })
    if (!office.ok || !officer.ok) throw new Error("profile not saved")
    return (await getOfficeProfile())!
  }

  it("refuses an order with problems and saves nothing", async () => {
    const saved = await saveProfile()
    const result = await saveIncrementOrder({
      ...newIncrementOrder(saved, "en"),
      fileNo: "",
    })
    expect(result.ok).toBe(false)
    expect(await db.documents.count()).toBe(0)
  })

  it("saves the order and writes the details back to the employee", async () => {
    const saved = await saveProfile()
    const added = await saveEmployee({
      pen: "123456",
      name: { en: "Anitha K. R.", ml: "" },
      designation: { en: "Junior Health Inspector Gr. I", ml: "" },
      gender: "female",
      dateOfBirth: "1985-06-02",
      scaleCode: "",
      presentPay: "",
      lastIncrementDate: "",
    })
    if (!added.ok) throw new Error("employee not saved")

    // Typed in, not picked: the PEN links it to the saved employee.
    const typed = row({ pen: "123 456" })
    const result = await saveIncrementOrder({
      ...newIncrementOrder(saved, "en", "2026-06-10"),
      fileNo: " 1234 ",
      references: ["G.O. one", "  "],
      rows: [typed],
    })
    if (!result.ok) throw new Error(JSON.stringify(result.errors))

    expect(result.updatedEmployees).toBe(1)
    expect(result.document.title).toBe(
      "Annual increment A1-1234/2026/DMO · 1 employee"
    )
    const data = result.document.data as IncrementOrderForm
    expect(data.fileNo).toBe("1234")
    expect(data.references).toEqual(["G.O. one"])
    expect(data.rows[0].employeeId).toBe(added.employee.id)
    expect(data.rows[0].pen).toBe("123456")

    const updated = await db.employees.get(added.employee.id)
    expect(updated?.presentPay).toBe(32000)
    expect(updated?.lastIncrementDate).toBe("2026-06-01")

    // Saving again changes the same document and nothing else.
    const again = await saveIncrementOrder(data, result.document.id)
    expect(again.ok && again.document.id).toBe(result.document.id)
    expect(again.ok && again.updatedEmployees).toBe(0)
    expect(await db.documents.count()).toBe(1)
  })

  it("makes a row from a saved employee", () => {
    const made = rowFromEmployee({ ...employee, presentPay: 31100 })
    expect(made.employeeId).toBe("e1")
    expect(made.presentPay).toBe("31100")
    expect(made.bar).toBe("none")
  })
})

describe("duplicateIncrementOrder", () => {
  const source = () =>
    order({
      subject: "Changed subject",
      rows: [
        row({ nonQualifyingDays: "10", newPayOverride: "", bar: "none" }),
        row({
          key: "r2",
          pen: "654321",
          name: { en: "Rajesh P.", ml: "" },
          presentPay: "",
        }),
      ],
    })

  it("keeps the order's wording, clears the number and dates it today", () => {
    const copy = duplicateIncrementOrder(source(), [], "2027-06-05")
    expect(copy.subject).toBe("Changed subject")
    expect(copy.officeId).toBe("office-1")
    expect(copy.copyTo).toEqual(source().copyTo)
    expect(copy.fileNo).toBe("")
    expect(copy.fileYear).toBe("2027")
    expect(copy.orderDate).toBe("2027-06-05")
  })

  it("moves each employee on to the increment just sanctioned", () => {
    const original = source()
    const sanctioned = rowFigures(original.rows[0])
    const [first, second] = duplicateIncrementOrder(
      original,
      [],
      "2027-06-05"
    ).rows
    expect(first.presentPay).toBe(String(sanctioned.newPay))
    expect(first.lastIncrementDate).toBe(sanctioned.effectiveFrom)
    expect(first.nonQualifyingDays).toBe("")
    expect(first.key).not.toBe(original.rows[0].key)
    // No figures to move on from: left as it was.
    expect(second.presentPay).toBe("")
    expect(second.lastIncrementDate).toBe("2025-06-01")
  })

  it("prefers a saved employee moved on further since", () => {
    const saved: Employee = {
      ...employee,
      name: { en: "Anitha K. R.", ml: "അനിത കെ. ആർ." },
      scaleCode: "S7",
      presentPay: 32900,
      lastIncrementDate: "2027-06-01",
    }
    const [first] = duplicateIncrementOrder(
      source(),
      [saved],
      "2027-06-05"
    ).rows
    expect(first.employeeId).toBe("e1")
    expect(first.presentPay).toBe("32900")
    expect(first.lastIncrementDate).toBe("2027-06-01")
    expect(first.name.ml).toBe("അനിത കെ. ആർ.")
  })

  it("keeps the rolled-forward figures over an older saved employee", () => {
    const stale: Employee = {
      ...employee,
      scaleCode: "S7",
      presentPay: 31100,
      lastIncrementDate: "2025-06-01",
    }
    const original = source()
    const [first] = duplicateIncrementOrder(
      original,
      [stale],
      "2027-06-05"
    ).rows
    expect(first.presentPay).toBe(String(rowFigures(original.rows[0]).newPay))
  })
})
