import { beforeEach, describe, expect, it } from "vitest"

import { todayIso } from "@/lib/dates"
import { db } from "@/lib/db"
import type { Employee } from "@/lib/db"
import {
  deleteEmployee,
  documentEmployee,
  emptyDocumentEmployee,
  emptyEmployeeForm,
  employeeMatches,
  listEmployees,
  nextIncrement,
  retirementDate,
  saveEmployee,
  toEmployeeForm,
  validateDocumentEmployee,
  validateEmployee,
  withMissingDetails,
  type EmployeeForm,
} from "@/lib/employees"

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

function form(overrides: Partial<EmployeeForm> = {}): EmployeeForm {
  return {
    pen: "123456",
    name: { en: "Anitha K. R.", ml: "അനിത കെ. ആർ." },
    designation: {
      en: "Junior Health Inspector Gr. I",
      ml: "ജൂനിയർ ഹെൽത്ത് ഇൻസ്പെക്ടർ ഗ്രേഡ് I",
    },
    gender: "female",
    dateOfBirth: "1985-06-02",
    scaleCode: "S7",
    presentPay: "31100",
    lastIncrementDate: "2025-06-01",
    ...overrides,
  }
}

describe("validateEmployee", () => {
  it("accepts a complete form", () => {
    expect(validateEmployee(form())).toEqual({})
  })

  it("asks only the general details of an empty form", () => {
    expect(Object.keys(validateEmployee(emptyEmployeeForm())).sort()).toEqual([
      "dateOfBirth",
      "designation",
      "gender",
      "name",
      "pen",
    ])
  })

  it("leaves the Malayalam text and the pay details optional", () => {
    const errors = validateEmployee(
      form({
        name: { en: "Anitha K. R.", ml: "" },
        designation: { en: "JHI", ml: "" },
        scaleCode: "",
        presentPay: "",
        lastIncrementDate: "",
      })
    )
    expect(errors).toEqual({})
  })

  it("wants the name and designation in English", () => {
    const errors = validateEmployee(
      form({ name: { en: "", ml: "അനിത" }, designation: { en: " ", ml: "" } })
    )
    expect(errors.name).toMatch(/English/)
    expect(errors.designation).toMatch(/English/)
  })

  it("keeps scale and pay together", () => {
    expect(validateEmployee(form({ presentPay: "" })).presentPay).toMatch(
      /basic pay/
    )
    expect(validateEmployee(form({ scaleCode: "" })).scaleCode).toMatch(/scale/)
  })

  it("refuses a date of birth under 18 years ago", () => {
    const errors = validateEmployee(
      form({ dateOfBirth: "2008-12-18" }),
      "2026-12-17"
    )
    expect(errors.dateOfBirth).toMatch(/under 18/)
    expect(
      validateEmployee(form({ dateOfBirth: "2008-12-17" }), "2026-12-17")
        .dateOfBirth
    ).toBeUndefined()
  })

  it("takes a PEN of 6 or 7 digits, spaces allowed", () => {
    expect(validateEmployee(form({ pen: "123 4567" })).pen).toBeUndefined()
    expect(validateEmployee(form({ pen: "12345" })).pen).toMatch(/6 or 7/)
    expect(validateEmployee(form({ pen: "12345A" })).pen).toMatch(/6 or 7/)
  })

  it("refuses a pay that is not a stage of the scale", () => {
    expect(validateEmployee(form({ presentPay: "31200" })).presentPay).toBe(
      "Rs 31,200 is not a stage of S7. The nearest stages are Rs 31,100 and Rs 32,000."
    )
    expect(validateEmployee(form({ presentPay: "23000" })).presentPay).toMatch(
      /below the minimum of S7/
    )
  })

  it("accepts a pay at the maximum plus stagnation increments", () => {
    // S1 ends at 50,200 with a step of 1,200.
    const errors = validateEmployee(
      form({ scaleCode: "S1", presentPay: "52600" })
    )
    expect(errors.presentPay).toBeUndefined()
  })

  it("accepts a last increment sanctioned for a coming month", () => {
    const errors = validateEmployee(
      form({ lastIncrementDate: "2027-01-01" }),
      "2026-12-17"
    )
    expect(errors.lastIncrementDate).toBeUndefined()
  })

  it("refuses a last increment more than a year ahead", () => {
    const errors = validateEmployee(
      form({ lastIncrementDate: "2027-12-18" }),
      "2026-12-17"
    )
    expect(errors.lastIncrementDate).toMatch(/more than a year ahead/)
  })
})

describe("employee storage", () => {
  it("saves and loads an employee, Malayalam included", async () => {
    const result = await saveEmployee(form({ pen: " 123 456 " }))
    expect(result.ok).toBe(true)

    const [saved] = await listEmployees()
    expect(saved.pen).toBe("123456")
    expect(saved.presentPay).toBe(31100)
    expect(toEmployeeForm(saved)).toEqual(form())
  })

  it("does not save a form with problems", async () => {
    const result = await saveEmployee(form({ pen: "" }))
    expect(result.ok).toBe(false)
    expect(await db.employees.count()).toBe(0)
  })

  it("refuses a PEN already saved for someone else", async () => {
    await saveEmployee(form())
    const result = await saveEmployee(
      form({ name: { en: "Someone else", ml: "" } })
    )
    expect(result).toEqual({
      ok: false,
      errors: { pen: "Anitha K. R. already has PEN 123456." },
    })
  })

  it("updates in place and keeps the PEN check off the employee itself", async () => {
    const first = await saveEmployee(form())
    if (!first.ok) throw new Error("not saved")

    const second = await saveEmployee(
      form({ presentPay: "32000" }),
      first.employee.id
    )
    expect(second.ok).toBe(true)
    expect(await db.employees.count()).toBe(1)

    const [saved] = await listEmployees()
    expect(saved.presentPay).toBe(32000)
    expect(saved.createdAt).toBe(first.employee.createdAt)
  })

  it("lists employees in name order and deletes them", async () => {
    await saveEmployee(form({ pen: "200001", name: { en: "Rajan", ml: "" } }))
    await saveEmployee(form({ pen: "200002", name: { en: "anil", ml: "" } }))
    await saveEmployee(form({ pen: "200003", name: { en: "Bindu", ml: "" } }))

    const names = (await listEmployees()).map((e) => e.name.en)
    expect(names).toEqual(["anil", "Bindu", "Rajan"])

    const [anil] = await listEmployees()
    await deleteEmployee(anil.id)
    expect(await db.employees.count()).toBe(2)
  })
})

describe("saving without pay details", () => {
  it("stores no pay and has no next increment", async () => {
    const result = await saveEmployee(
      form({ scaleCode: "", presentPay: "", lastIncrementDate: "" })
    )
    if (!result.ok) throw new Error("not saved")
    expect(result.employee.presentPay).toBe(0)
    expect(nextIncrement(result.employee)).toBeNull()
  })
})

describe("retirementDate", () => {
  it("is the end of the month the employee turns 56", () => {
    expect(retirementDate("1985-06-02")).toBe("2041-06-30")
  })

  it("is the month before for someone born on the 1st", () => {
    expect(retirementDate("1985-06-01")).toBe("2041-05-31")
  })
})

describe("nextIncrement", () => {
  it("works out the next increment from the saved details", async () => {
    const result = await saveEmployee(form())
    if (!result.ok) throw new Error("not saved")

    const next = nextIncrement(result.employee)
    expect(next?.ok && next.newPay).toBe(32000)
    expect(next?.ok && next.effectiveFrom).toBe("2026-06-01")
  })
})

describe("todayIso", () => {
  it("uses the device's own date", () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05")
  })
})

describe("the employee a document names", () => {
  const saved: Employee = {
    id: "e1",
    pen: "123456",
    name: { en: "Anitha K. R.", ml: "" },
    designation: { en: "Clerk", ml: "ക്ലാർക്ക്" },
    gender: "",
    dateOfBirth: "1985-06-02",
    scaleCode: "",
    presentPay: 0,
    lastIncrementDate: "",
    createdAt: 1,
    updatedAt: 1,
  }

  it("is filled from a saved employee", () => {
    expect(documentEmployee(saved)).toEqual({
      employeeId: "e1",
      pen: "123456",
      name: saved.name,
      designation: saved.designation,
      gender: "",
      addToList: false,
    })
  })

  it("needs PEN, gender, and name and designation in the document's language", () => {
    expect(validateDocumentEmployee(emptyDocumentEmployee(), "ml")).toEqual({
      pen: "Enter the PEN.",
      name: "Enter the name in Malayalam.",
      designation: "Enter the designation in Malayalam.",
      gender: "Pick male or female (Sri or Smt).",
    })
    const person = { ...documentEmployee(saved), gender: "female" as const }
    expect(validateDocumentEmployee(person, "en")).toEqual({})
    expect(validateDocumentEmployee(person, "ml")).toEqual({
      name: "Enter the name in Malayalam.",
    })
    expect(
      validateDocumentEmployee({ ...person, pen: "12 34" }, "en").pen
    ).toBe("A PEN is 6 or 7 digits.")
    expect(validateDocumentEmployee(person, "en", ["123 456"]).pen).toBe(
      "This PEN is already in the order."
    )
  })

  it("fills only what the list has not got", () => {
    const entered = {
      ...documentEmployee(saved),
      name: { en: "Changed", ml: "അനിത" },
      gender: "female" as const,
    }
    const filled = withMissingDetails(saved, entered)
    expect(filled.name).toEqual({ en: "Anitha K. R.", ml: "അനിത" })
    expect(filled.designation).toEqual(saved.designation)
    expect(filled.gender).toBe("female")
  })

  it("is found by any words of its PEN, name or designation", () => {
    expect(employeeMatches(saved, "")).toBe(true)
    expect(employeeMatches(saved, "anitha clerk")).toBe(true)
    expect(employeeMatches(saved, "  1234 ")).toBe(true)
    expect(employeeMatches(saved, "ക്ലാർക്ക്")).toBe(true)
    expect(employeeMatches(saved, "anitha nurse")).toBe(false)
  })
})
