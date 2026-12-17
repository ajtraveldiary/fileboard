import { beforeEach, describe, expect, it } from "vitest"

import { todayIso } from "@/lib/dates"
import { db } from "@/lib/db"
import {
  deleteEmployee,
  emptyEmployeeForm,
  listEmployees,
  nextIncrement,
  saveEmployee,
  toEmployeeForm,
  validateEmployee,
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

  it("names every missing field of an empty form", () => {
    expect(Object.keys(validateEmployee(emptyEmployeeForm())).sort()).toEqual([
      "designation",
      "lastIncrementDate",
      "name",
      "pen",
      "presentPay",
      "scaleCode",
    ])
  })

  it("takes a PEN of 6 or 7 digits, spaces allowed", () => {
    expect(validateEmployee(form({ pen: "123 4567" })).pen).toBeUndefined()
    expect(validateEmployee(form({ pen: "12345" })).pen).toMatch(/6 or 7/)
    expect(validateEmployee(form({ pen: "12345A" })).pen).toMatch(/6 or 7/)
  })

  it("is happy with the name in one language only", () => {
    const errors = validateEmployee(
      form({ name: { en: "", ml: "അനിത" }, designation: { en: "JHI", ml: "" } })
    )
    expect(errors).toEqual({})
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

  it("refuses a last increment in the future", () => {
    const errors = validateEmployee(
      form({ lastIncrementDate: "2026-12-18" }),
      "2026-12-17"
    )
    expect(errors.lastIncrementDate).toMatch(/future/)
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
    await saveEmployee(form({ pen: "200003", name: { en: "", ml: "ബിന്ദു" } }))

    const names = (await listEmployees()).map((e) => e.name.en || e.name.ml)
    expect(names).toEqual(["anil", "Rajan", "ബിന്ദു"])

    const [anil] = await listEmployees()
    await deleteEmployee(anil.id)
    expect(await db.employees.count()).toBe(2)
  })
})

describe("nextIncrement", () => {
  it("works out the next increment from the saved details", async () => {
    const result = await saveEmployee(form())
    if (!result.ok) throw new Error("not saved")

    const next = nextIncrement(result.employee)
    expect(next.ok && next.newPay).toBe(32000)
    expect(next.ok && next.effectiveFrom).toBe("2026-06-01")
  })
})

describe("todayIso", () => {
  it("uses the device's own date", () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05")
  })
})
