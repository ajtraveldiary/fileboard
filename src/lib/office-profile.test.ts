import { beforeEach, describe, expect, it } from "vitest"

import { db, type OfficeProfile } from "@/lib/db"
import {
  addSuggestedCopyTo,
  deleteCopyToLine,
  deleteOffice,
  deleteOfficer,
  emptyOfficeForm,
  fileNumberPatternProblem,
  findOffice,
  findOfficer,
  formatFileNumber,
  getOfficeProfile,
  missingProfileFields,
  moveCopyToLine,
  saveCopyToLine,
  saveOffice,
  saveOfficer,
  setDefaultOffice,
  setDefaultOfficer,
  suggestedCopyTo,
  type OfficeForm,
} from "@/lib/office-profile"

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

function officeForm(en: string, ml = ""): OfficeForm {
  return {
    name: { en, ml },
    address: { en: "", ml: "" },
    place: { en: "Palakkad", ml: "പാലക്കാട്" },
    fileNumberPattern: "A1-{no}/{year}/DMO",
  }
}

function officerForm(en: string, ml = "") {
  return {
    name: { en, ml },
    designation: {
      en: "District Medical Officer (Health)",
      ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസർ (ആരോഗ്യം)",
    },
  }
}

async function profile() {
  const saved = await getOfficeProfile()
  if (!saved) throw new Error("no profile saved")
  return saved
}

async function filledProfile(): Promise<OfficeProfile> {
  await saveOffice(officeForm("DMO Office", "ഡി.എം.ഒ ഓഫീസ്"))
  await saveOfficer(officerForm("Dr. A. B. Kumar", "ഡോ. എ. ബി. കുമാർ"))
  await saveCopyToLine({ en: "Stock file", ml: "സ്റ്റോക്ക് ഫയൽ" })
  return profile()
}

describe("offices", () => {
  it("is null before anything is saved", async () => {
    expect(await getOfficeProfile()).toBeNull()
  })

  it("adds offices to the one record; the first is the default", async () => {
    const first = await saveOffice(officeForm("DMO Office"))
    await saveOffice(officeForm("Taluk Hospital"))

    const saved = await profile()
    expect(await db.officeProfile.count()).toBe(1)
    expect(saved.offices.map((office) => office.name.en)).toEqual([
      "DMO Office",
      "Taluk Hospital",
    ])
    expect(first.ok && saved.defaultOfficeId).toBe(first.ok && first.value.id)
  })

  it("changes an office in place and trims spaces", async () => {
    const added = await saveOffice(officeForm("DMO Office"))
    if (!added.ok) throw new Error("not saved")
    await saveOffice(
      {
        ...officeForm("  DMO Office, Palakkad  "),
        fileNumberPattern: " B2-{no} ",
      },
      added.value.id
    )

    const { offices } = await profile()
    expect(offices).toHaveLength(1)
    expect(offices[0].name.en).toBe("DMO Office, Palakkad")
    expect(offices[0].fileNumberPattern).toBe("B2-{no}")
  })

  it("refuses an office with no name or a bad pattern", async () => {
    const result = await saveOffice({
      ...emptyOfficeForm(),
      fileNumberPattern: "A1/{year}",
    })
    expect(result.ok).toBe(false)
    expect(!result.ok && Object.keys(result.errors)).toEqual([
      "name",
      "fileNumberPattern",
    ])
    expect(await getOfficeProfile()).toBeNull()
  })

  it("moves the default to the first office left when it is deleted", async () => {
    await saveOffice(officeForm("DMO Office"))
    const second = await saveOffice(officeForm("Taluk Hospital"))
    if (!second.ok) throw new Error("not saved")
    await setDefaultOffice(second.value.id)
    expect((await profile()).defaultOfficeId).toBe(second.value.id)

    await deleteOffice(second.value.id)
    const saved = await profile()
    expect(saved.defaultOfficeId).toBe(saved.offices[0].id)

    await deleteOffice(saved.offices[0].id)
    expect((await profile()).defaultOfficeId).toBe("")
  })

  it("finds the picked office, or the default", async () => {
    await saveOffice(officeForm("DMO Office"))
    const second = await saveOffice(officeForm("Taluk Hospital"))
    if (!second.ok) throw new Error("not saved")
    const saved = await profile()

    expect(findOffice(saved, second.value.id)?.name.en).toBe("Taluk Hospital")
    expect(findOffice(saved)?.name.en).toBe("DMO Office")
    expect(findOffice(saved, "gone")?.name.en).toBe("DMO Office")
  })
})

describe("officers", () => {
  it("adds officers; the first is the default until another is made it", async () => {
    await saveOfficer(officerForm("Dr. A. B. Kumar"))
    const deputy = await saveOfficer(officerForm("Dr. C. D. Nair"))
    if (!deputy.ok) throw new Error("not saved")

    let saved = await profile()
    expect(findOfficer(saved)?.name.en).toBe("Dr. A. B. Kumar")

    await setDefaultOfficer(deputy.value.id)
    saved = await profile()
    expect(findOfficer(saved)?.name.en).toBe("Dr. C. D. Nair")
    expect(findOfficer(saved, "gone")?.name.en).toBe("Dr. C. D. Nair")
  })

  it("needs a name and a designation", async () => {
    const result = await saveOfficer({
      name: { en: " ", ml: "" },
      designation: { en: "", ml: "" },
    })
    expect(!result.ok && Object.keys(result.errors)).toEqual([
      "name",
      "designation",
    ])
  })

  it("has no default when the last officer is deleted", async () => {
    const only = await saveOfficer(officerForm("Dr. A. B. Kumar"))
    if (!only.ok) throw new Error("not saved")
    await deleteOfficer(only.value.id)

    const saved = await profile()
    expect(saved.officers).toEqual([])
    expect(saved.defaultOfficerId).toBe("")
  })
})

describe("copy to lines", () => {
  it("adds, changes, moves and deletes lines in order", async () => {
    await addSuggestedCopyTo()
    const extra = await saveCopyToLine({ en: " Section A1 ", ml: "" })
    if (!extra.ok) throw new Error("not saved")

    let lines = (await profile()).copyTo
    expect(lines.map((line) => line.en)).toEqual([
      ...suggestedCopyTo.map((text) => text.en),
      "Section A1",
    ])

    await moveCopyToLine(extra.value.id, -1)
    await saveCopyToLine({ en: "Section B1", ml: "" }, extra.value.id)
    await deleteCopyToLine(lines[0].id)
    lines = (await profile()).copyTo
    expect(lines.map((line) => line.en)).toEqual([
      suggestedCopyTo[1].en,
      "Section B1",
      suggestedCopyTo[2].en,
    ])
  })

  it("does not move a line past either end", async () => {
    const line = await saveCopyToLine({ en: "Stock file", ml: "" })
    if (!line.ok) throw new Error("not saved")
    await moveCopyToLine(line.value.id, -1)
    await moveCopyToLine(line.value.id, 1)
    expect((await profile()).copyTo).toHaveLength(1)
  })

  it("refuses an empty line", async () => {
    expect((await saveCopyToLine({ en: " ", ml: "" })).ok).toBe(false)
  })
})

describe("missingProfileFields", () => {
  it("lists everything when nothing is saved", () => {
    expect(missingProfileFields(null, "en")).toEqual([
      "Office",
      "Issuing officer",
      "Copy to list",
    ])
  })

  it("is empty when a language is complete, address being optional", async () => {
    const saved = await filledProfile()
    expect(missingProfileFields(saved, "en")).toEqual([])
    expect(missingProfileFields(saved, "ml")).toEqual([])
  })

  it("checks each language on its own", async () => {
    await saveOffice(officeForm("DMO Office"))
    await saveOfficer(officerForm("Dr. A. B. Kumar"))
    await saveCopyToLine({ en: "Stock file", ml: "" })
    const saved = await profile()

    expect(missingProfileFields(saved, "en")).toEqual([])
    expect(missingProfileFields(saved, "ml")).toEqual([
      "Office name",
      "Officer's name or designation",
      "Copy to list",
    ])
  })

  it("checks the default office only", async () => {
    await saveOffice({ ...officeForm("DMO Office"), fileNumberPattern: "" })
    await saveOffice(officeForm("Taluk Hospital"))
    await saveOfficer(officerForm("Dr. A. B. Kumar"))
    await saveCopyToLine({ en: "Stock file", ml: "" })

    expect(missingProfileFields(await profile(), "en")).toEqual([
      "File number pattern",
    ])
  })
})

describe("file number pattern", () => {
  it("fills the number and the year", () => {
    expect(
      formatFileNumber("A1-{no}/{year}/DMO", { no: 1234, year: 2026 })
    ).toBe("A1-1234/2026/DMO")
  })

  it("accepts a pattern with {no}, with or without {year}", () => {
    expect(fileNumberPatternProblem("A1-{no}/{year}/DMO")).toBeUndefined()
    expect(fileNumberPatternProblem("DMOPKD/{no}")).toBeUndefined()
    expect(fileNumberPatternProblem("")).toBeUndefined()
  })

  it("asks for {no} and flags unknown placeholders", () => {
    expect(fileNumberPatternProblem("A1/{year}")).toMatch("{no}")
    expect(fileNumberPatternProblem("A1-{no}/{yr}")).toMatch("{yr}")
  })
})
