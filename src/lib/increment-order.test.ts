import { beforeEach, describe, expect, it } from "vitest"

import { db, type Employee, type OfficeProfile } from "@/lib/db"
import { saveEmployee } from "@/lib/employees"
import {
  caseNotes,
  countErrors,
  duplicateIncrementOrder,
  followSubject,
  incrementSubject,
  employeeUpdate,
  emptyRow,
  isAdditional,
  isDueBy,
  notDueUntil,
  pickedEmployee,
  rollRowForward,
  rowFigures,
  rowFromEmployee,
  validateOrder,
  validateRow,
  type IncrementOrderForm,
  type IncrementRowForm,
} from "@/lib/increment-order"
import { annualIncrement } from "@/lib/presets/annual-increment"
import {
  isNewOffice,
  isNewOfficer,
  orderFileNumber,
  pickedOffice,
  pickedOfficer,
  typedOfficeName,
  usesFileYear,
} from "@/lib/proceedings"
import {
  emptyOfficeForm,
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
    ...annualIncrement.newForm(profile, "en", "2026-06-10"),
    fileNo: "1234",
    rows: [row()],
    ...overrides,
  }
}

/** The subject of an order with no employees, from an office with no code. */
const blankSubjectMl =
  "എസ്റ്റാബ്ലിഷ്മെന്റ് - വാർഷിക ഇൻക്രിമെന്റ് അനുവദിച്ച് ഉത്തരവ് പുറപ്പെടുവിക്കുന്നത് - സംബന്ധിച്ച്."

describe("the subject", () => {
  const chc = (overrides: Partial<IncrementOrderForm> = {}) =>
    order({
      office: {
        ...order().office,
        fileNumberPattern: "CHCP/{no}/{year}-A",
      },
      ...overrides,
    })

  it("is written as issued, with the office code and the employee", () => {
    expect(incrementSubject(chc())).toBe(
      "CHCP – Establishment – Anitha K. R., Junior Health Inspector Gr. I – Sanctioning of Annual Increment – Orders Issued – Reg."
    )
    const ml = chc({
      language: "ml",
      rows: [
        row({
          name: { en: "", ml: "അനിത കെ. ആർ." },
          designation: { en: "", ml: "ജൂനിയർ ഹെൽത്ത് ഇൻസ്പെക്ടർ" },
        }),
      ],
    })
    expect(incrementSubject(ml)).toBe(
      "സി.എച്ച്.സി.പി - എസ്റ്റാബ്ലിഷ്മെന്റ് - അനിത കെ. ആർ., ജൂനിയർ ഹെൽത്ത് ഇൻസ്പെക്ടർ - വാർഷിക ഇൻക്രിമെന്റ് അനുവദിച്ച് ഉത്തരവ് പുറപ്പെടുവിക്കുന്നത് - സംബന്ധിച്ച്."
    )
  })

  it("names two employees, or the first and how many others", () => {
    const two = chc({ rows: [row(), row({ name: { en: "Biju", ml: "" } })] })
    expect(incrementSubject(two)).toContain(
      "Anitha K. R., Junior Health Inspector Gr. I and Biju, Junior Health Inspector Gr. I"
    )
    const four = chc({ rows: [row(), row(), row(), row()] })
    expect(incrementSubject(four)).toContain(
      "– Anitha K. R., Junior Health Inspector Gr. I and 3 others –"
    )
  })

  it("leaves out the code when the file number starts with the number", () => {
    expect(incrementSubject(order())).toMatch(/^Establishment – Anitha/)
  })

  it("takes the code from a file number typed in whole", () => {
    const typed = order({
      office: { ...order().office, fileNumberPattern: "" },
      fileNo: "CHCP/123/2026-A",
    })
    expect(incrementSubject(typed)).toMatch(/^CHCP – Establishment – /)
    const numbered = { ...typed, fileNo: "A1-1234/2026/DMO" }
    expect(incrementSubject(numbered)).toMatch(/^Establishment – /)
  })

  it("follows the employees until the clerk writes their own", () => {
    const form = { ...chc(), rows: [] }
    const auto = { ...form, subject: incrementSubject(form) }
    const added = followSubject(auto, { ...auto, rows: [row()] })
    expect(added.subject).toContain("Anitha K. R.")

    const own = { ...auto, subject: "Own subject" }
    expect(followSubject(own, { ...own, rows: [row()] }).subject).toBe(
      "Own subject"
    )
    // Typing in the subject is kept as typed.
    expect(followSubject(auto, { ...auto, subject: "Typed" }).subject).toBe(
      "Typed"
    )
  })
})

describe("a new order", () => {
  it("starts from the profile's defaults in the chosen language", () => {
    const form = annualIncrement.newForm(profile, "ml", "2026-12-17")
    expect(form.officeId).toBe("office-1")
    expect(form.officerId).toBe("officer-1")
    expect(form.fileYear).toBe("2026")
    expect(form.orderDate).toBe("2026-12-17")
    expect(form.subject).toBe(blankSubjectMl)
    // A line with no Malayalam is left out.
    expect(form.copyTo).toEqual(["ബന്ധപ്പെട്ട സബ് ട്രഷറി ഓഫീസർ"])
  })

  it("switches default text with the language but keeps the clerk's own", () => {
    const form = annualIncrement.newForm(profile, "en")
    const switched = annualIncrement.switchLanguage(form, profile, "ml")
    expect(switched.subject).toBe(blankSubjectMl)
    expect(switched.references).toEqual([
      "ജീവനക്കാരന്റെ സർവ്വീസ് ബുക്ക്, സ്പാർക്ക് (SPARK) രേഖകൾ.",
    ])

    const edited = annualIncrement.switchLanguage(
      { ...form, subject: "Own subject", copyTo: ["Own line"] },
      profile,
      "ml"
    )
    expect(edited.subject).toBe("Own subject")
    expect(edited.copyTo).toEqual(["Own line"])
  })

  it("copies the profile's office and officer into the order", () => {
    const form = annualIncrement.newForm(profile, "en")
    expect(form.office.name.en).toBe("District Medical Office (Health)")
    expect(form.office.fileNumberPattern).toBe("A1-{no}/{year}/DMO")
    expect(form.officer.designation.en).toBe(
      "District Medical Officer (Health)"
    )
  })

  it("starts with an empty office and officer without a profile", () => {
    const form = annualIncrement.newForm(null, "en")
    expect(form.officeId).toBe("")
    expect(form.office.name.en).toBe("")
    expect(form.officerId).toBe("")
  })

  it("fills the file number pattern", () => {
    expect(orderFileNumber(order())).toBe("A1-1234/2026/DMO")
    expect(orderFileNumber(order({ fileNo: "" }))).toBe("A1-…/2026/DMO")
  })

  it("uses the typed number as it is for a typed office", () => {
    const form = order({
      officeId: "",
      office: { ...emptyOfficeForm(), name: { en: "PHC Kongad", ml: "" } },
      fileNo: " B2-77/2026 ",
    })
    expect(orderFileNumber(form)).toBe("B2-77/2026")
    expect(usesFileYear(form)).toBe(false)
  })

  it("reads an order saved before it kept its own office from the profile", () => {
    const form = annualIncrement.toForm(
      { officeId: "office-1", officerId: "officer-1", fileNo: "9" },
      profile
    )
    expect(form.office.place.en).toBe("Palakkad")
    expect(form.officer.name.en).toBe("Dr. A. B. Kumar")
    expect(orderFileNumber(form)).toBe(`A1-9/${form.fileYear}/DMO`)
  })

  it("reads an older saved order with missing fields", () => {
    const form = annualIncrement.toForm({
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
    expect(countErrors(validateOrder(order()))).toBe(0)
  })

  it("names what is missing in Malayalam", () => {
    const errors = validateOrder(order({ language: "ml", rows: [] }))
    expect(errors.order.officerName).toMatch(/in Malayalam/)
    expect(errors.order.officerDesignation).toMatch(/in Malayalam/)
    expect(errors.order.officeName).toBeUndefined()
    expect(errors.order.rows).toBe("Add at least one employee.")
  })

  it("needs an office and officer", () => {
    const errors = validateOrder({
      ...annualIncrement.newForm(null, "en"),
      fileNo: "1",
      rows: [row()],
    }).order
    expect(errors.officeName).toBeDefined()
    expect(errors.officePlace).toBeDefined()
    expect(errors.officerName).toBeDefined()
    expect(errors.officerDesignation).toBeDefined()
    // A typed office has no year box.
    expect(errors.fileYear).toBeUndefined()
  })
})

describe("typing the office", () => {
  it("keeps the picked office's pattern while its name is unchanged", () => {
    const typed = typedOfficeName(
      order(),
      profile,
      "District Medical Office (Health)"
    )
    expect(typed.office.fileNumberPattern).toBe("A1-{no}/{year}/DMO")
  })

  it("makes another name a typed office with no file number pattern", () => {
    const form = order()
    const typed = typedOfficeName(form, profile, "PHC Kongad")
    expect(typed.office.name.en).toBe("PHC Kongad")
    expect(typed.office.fileNumberPattern).toBe("")
    // The other details stay for the clerk to change.
    expect(typed.office.place.en).toBe("Palakkad")
    // A typo fixed back brings the pattern back.
    const fixed = typedOfficeName(
      { ...form, ...typed },
      profile,
      "District Medical Office (Health)"
    )
    expect(fixed.office.fileNumberPattern).toBe("A1-{no}/{year}/DMO")
  })

  it("keeps the pattern while adding a missing Malayalam name", () => {
    const form = order({
      language: "ml",
      office: {
        ...order().office,
        name: { en: "District Medical Office (Health)", ml: "" },
      },
    })
    const typed = typedOfficeName(
      form,
      {
        ...profile,
        offices: [{ ...profile.offices[0], name: form.office.name }],
      },
      "ജില്ലാ മെഡിക്കൽ ഓഫീസ്"
    )
    expect(typed.office.name.ml).toBe("ജില്ലാ മെഡിക്കൽ ഓഫീസ്")
    expect(typed.office.fileNumberPattern).toBe("A1-{no}/{year}/DMO")
  })

  it("copies a picked office and officer", () => {
    expect(pickedOffice(profile.offices[0]).office.place.ml).toBe("പാലക്കാട്")
    expect(pickedOfficer(profile.officers[0]).officerId).toBe("officer-1")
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

describe("saving an increment order", () => {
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
    const result = await annualIncrement.save({
      ...annualIncrement.newForm(saved, "en"),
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
    const result = await annualIncrement.save({
      ...annualIncrement.newForm(saved, "en", "2026-06-10"),
      fileNo: " 1234 ",
      references: ["G.O. one", "  "],
      rows: [typed],
    })
    if (!result.ok) throw new Error(JSON.stringify(result.errors))

    expect(result.notice).toBe(
      "Order saved. Details of 1 employee updated in the employee list."
    )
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
    const again = await annualIncrement.save(data, result.document.id)
    expect(again.ok && again.document.id).toBe(result.document.id)
    expect(again.ok && again.notice).toBe("Order saved.")
    expect(await db.documents.count()).toBe(1)
  })

  it("adds a typed-in employee to the list only when ticked", async () => {
    const saved = await saveProfile()
    const base = annualIncrement.newForm(saved, "en", "2026-06-10")

    const unticked = await annualIncrement.save({
      ...base,
      fileNo: "1",
      rows: [row()],
    })
    expect(unticked.ok && unticked.notice).toBe("Order saved.")
    expect(await db.employees.count()).toBe(0)

    const ticked = await annualIncrement.save({
      ...base,
      fileNo: "2",
      rows: [row({ addToList: true })],
    })
    if (!ticked.ok) throw new Error(JSON.stringify(ticked.errors))
    expect(ticked.notice).toBe(
      "Order saved. 1 employee added to the employee list."
    )
    const [added] = await db.employees.toArray()
    expect(added.pen).toBe("123456")
    expect(added.name.en).toBe("Anitha K. R.")
    // The sanctioned increment is already drawn.
    expect(added.presentPay).toBe(32000)
    expect(added.lastIncrementDate).toBe("2026-06-01")
    const data = ticked.document.data as IncrementOrderForm
    expect(data.rows[0].employeeId).toBe(added.id)
    expect(data.rows[0].addToList).toBe(false)
  })

  it("adds a typed office and officer to the profile only when ticked", async () => {
    const saved = await saveProfile()
    const typed: IncrementOrderForm = {
      ...annualIncrement.newForm(saved, "en", "2026-06-10"),
      officeId: "",
      office: {
        name: { en: " Taluk Hospital ", ml: "" },
        address: { en: "", ml: "" },
        place: { en: "Alathur", ml: "" },
        fileNumberPattern: "",
      },
      officerId: "",
      officer: {
        name: { en: "Dr. C. D. Nair", ml: "" },
        designation: { en: "Superintendent", ml: "" },
      },
      fileNo: "A-12/2026",
      rows: [row()],
    }
    expect(isNewOffice(typed, saved)).toBe(true)
    expect(isNewOfficer(typed, saved)).toBe(true)

    const unticked = await annualIncrement.save(typed)
    expect(unticked.ok && unticked.notice).toBe("Order saved.")
    expect((await getOfficeProfile())?.offices).toHaveLength(1)

    const ticked = await annualIncrement.save({
      ...typed,
      officeToProfile: true,
      officerToProfile: true,
    })
    if (!ticked.ok) throw new Error(JSON.stringify(ticked.errors))
    expect(ticked.notice).toBe("Order saved. Office profile updated.")
    const after = (await getOfficeProfile())!
    expect(after.offices.map((office) => office.name.en)).toEqual([
      "District Medical Office (Health)",
      "Taluk Hospital",
    ])
    expect(after.officers).toHaveLength(2)
    const data = ticked.document.data as IncrementOrderForm
    expect(data.officeId).toBe(after.offices[1].id)
    expect(data.officerId).toBe(after.officers[1].id)
    expect(data.officeToProfile).toBe(false)
    expect(isNewOffice(data, after)).toBe(false)
  })

  it("makes a row from a saved employee", () => {
    const made = rowFromEmployee({ ...employee, presentPay: 31100 })
    expect(made.employeeId).toBe("e1")
    expect(made.presentPay).toBe("31100")
    expect(made.bar).toBe("none")
  })
})

describe("counted from and leave", () => {
  it("asks for the date the row counts from", () => {
    expect(
      validateRow(
        row({ countedFrom: "promotion", lastIncrementDate: "" }),
        "en"
      ).lastIncrementDate
    ).toBe("Enter the date of promotion.")
  })

  it("explains promotion and leave cases", () => {
    expect(caseNotes(row())).toEqual([])
    expect(caseNotes(row({ countedFrom: "promotion" }))[0]).toMatch(/28A/)
    expect(caseNotes(row({ leave: "leave" }))[0]).toMatch(/Rule 93/)
    expect(caseNotes(row({ leave: "lwa" }))[0]).toMatch(/rejoining duty/)
  })

  it("moves a copied row back to a plain increment on duty", () => {
    const rolled = rollRowForward(
      row({
        countedFrom: "promotion",
        basisOrder: "Order",
        leave: "lwa",
      })
    )
    expect(rolled).toMatchObject({
      countedFrom: "increment",
      basisOrder: "",
      leave: "none",
      presentPay: "32000",
      lastIncrementDate: "2026-06-01",
    })
  })
})

describe("Time Bound Higher Grade rows", () => {
  // Pay fixed in the grade scale 31100-66800 on 15.10.2025; the last
  // increment in the lower scale was drawn from 01.06.2025.
  const graded = (overrides: Partial<IncrementRowForm> = {}) =>
    row({
      countedFrom: "higherGrade",
      lastIncrementDate: "2025-06-01",
      higherGradeDate: "2025-10-15",
      basisOrder: "Proceedings No. A1-70/2025 dated 20.10.2025",
      ...overrides,
    })

  it("draws the increment on its date in the lower scale", () => {
    const figures = rowFigures(graded())
    expect(figures.effectiveFrom).toBe("2026-06-01")
    expect(figures.newPay).toBe(32000)
    expect(validateRow(graded(), "en")).toEqual({})
    expect(caseNotes(graded())[0]).toMatch(/lower scale.*para 14/)
  })

  it("counts a year from the grade when fixation gave more than two increments", () => {
    const oneYear = graded({ higherGradeOneYear: true, lastIncrementDate: "" })
    expect(rowFigures(oneYear).effectiveFrom).toBe("2026-10-01")
    // The last increment in the lower scale is then not asked for.
    expect(validateRow(oneYear, "en")).toEqual({})
  })

  it("checks the date of the higher grade", () => {
    expect(
      validateRow(graded({ higherGradeDate: "" }), "en").higherGradeDate
    ).toBe("Enter the date of the higher grade.")
    expect(
      validateRow(graded({ higherGradeDate: "2025-05-20" }), "en")
        .higherGradeDate
    ).toMatch(/after the last increment/)
    expect(
      validateRow(graded({ higherGradeDate: "2026-06-01" }), "en")
        .higherGradeDate
    ).toMatch(/due on 01\.06\.2026 in the lower scale comes first/)
    expect(
      validateRow(
        graded({ higherGradeOneYear: true, higherGradeDate: "" }),
        "en"
      ).higherGradeDate
    ).toBe("Enter the date of the higher grade.")
  })

  it("rolls forward to a plain increment and saves the new date", () => {
    const rolled = rollRowForward(graded({ higherGradeOneYear: true }))
    expect(rolled).toMatchObject({
      countedFrom: "increment",
      higherGradeDate: "",
      higherGradeOneYear: false,
      presentPay: "32000",
      lastIncrementDate: "2026-10-01",
    })
  })
})

describe("picking and starting over", () => {
  it("fills a row from a picked employee in the same place", () => {
    const typed = row({ key: "r9", nonQualifyingDays: "5", pen: "999999" })
    const picked = pickedEmployee(typed, { ...employee, presentPay: 31100 })
    expect(picked.key).toBe("r9")
    expect(picked.employeeId).toBe("e1")
    expect(picked.pen).toBe(employee.pen)
    expect(picked.nonQualifyingDays).toBe("")
  })

  it("starts over with the office, officer and Copy to kept", () => {
    const form = order({
      subject: "Changed",
      references: ["Letter"],
      copyTo: ["Own line"],
      language: "ml",
    })
    const next = annualIncrement.startOver(form, "2026-07-01")
    expect(next.rows).toEqual([])
    expect(next.fileNo).toBe("")
    expect(next.orderDate).toBe("2026-07-01")
    expect(next.subject).toBe(blankSubjectMl)
    expect(next.language).toBe("ml")
    expect(next.officeId).toBe(form.officeId)
    expect(next.officer).toEqual(form.officer)
    expect(next.copyTo).toEqual(["Own line"])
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

describe("notDueUntil", () => {
  // The row's increment falls due on 01.06.2026.
  it("gives the due date when it is after the order's month", () => {
    expect(notDueUntil(row(), "2026-05-20")).toBe("2026-06-01")
  })

  it("is empty when the increment is due in or before the order's month", () => {
    expect(notDueUntil(row(), "2026-06-01")).toBe("")
    expect(notDueUntil(row(), "2026-07-15")).toBe("")
  })

  it("is empty when the figures are not known yet", () => {
    expect(notDueUntil(row({ presentPay: "" }), "2026-05-20")).toBe("")
  })
})

describe("part-time additional increment rows", () => {
  const additionalRow = (overrides: Partial<IncrementRowForm> = {}) =>
    row({
      scaleCode: "PT3",
      presentPay: "14500",
      kind: "additional",
      serviceFrom: "2018-03-15",
      serviceYears: "8",
      ...overrides,
    })

  it("works out the additional increment and keeps the annual date", () => {
    const figures = rowFigures(additionalRow())
    expect(figures).toMatchObject({
      newPay: 14830,
      effectiveFrom: "2026-03-15",
      nextDueFrom: "2026-06-01",
    })
    // A changed date does not move the annual increment.
    expect(
      rowFigures(additionalRow({ effectiveFromOverride: "2026-04-01" }))
        .nextDueFrom
    ).toBe("2026-06-01")
  })

  it("is an annual increment on a full-time scale", () => {
    const fullTime = row({ kind: "additional", serviceYears: "8" })
    expect(isAdditional(fullTime)).toBe(false)
    expect(rowFigures(fullTime).newPay).toBe(32000)
  })

  it("asks for the date service began and the years", () => {
    const errors = validateRow(
      additionalRow({ serviceFrom: "", serviceYears: "" }),
      "en"
    )
    expect(errors.serviceFrom).toBeDefined()
    expect(errors.serviceYears).toBeDefined()
    expect(validateRow(additionalRow(), "en")).toEqual({})
  })

  it("asks how many additional increments are above the maximum", () => {
    const above = row({ scaleCode: "PT3", presentPay: "20380" })
    expect(validateRow(above, "en").presentPay).toMatch(/additional/)
    expect(validateRow({ ...above, additionalAboveMax: "2" }, "en")).toEqual({})
    expect(
      validateRow({ ...above, additionalAboveMax: "5" }, "en")
        .additionalAboveMax
    ).toBeDefined()
  })

  it("leaves the employee's annual increment date as it was", () => {
    const employee: Employee = {
      id: "e1",
      pen: "123456",
      name: { en: "Anitha K. R.", ml: "" },
      designation: { en: "Part-time Sweeper", ml: "" },
      gender: "female",
      dateOfBirth: "",
      scaleCode: "PT3",
      presentPay: 14500,
      lastIncrementDate: "2025-06-01",
      createdAt: 0,
      updatedAt: 0,
    }
    const update = employeeUpdate(employee, additionalRow(), 1)
    expect(update).toMatchObject({
      presentPay: 14830,
      lastIncrementDate: "2025-06-01",
    })
  })

  it("rolls forward to the next annual increment", () => {
    const next = rollRowForward(additionalRow())
    expect(next).toMatchObject({
      kind: "annual",
      presentPay: "14830",
      lastIncrementDate: "2025-06-01",
      additionalAboveMax: "",
    })
    const atMax = rollRowForward(additionalRow({ presentPay: "18940" }))
    expect(atMax).toMatchObject({
      presentPay: "19300",
      additionalAboveMax: "1",
    })
    expect(rowFigures(atMax).newPay).toBe(19660)
  })
})
