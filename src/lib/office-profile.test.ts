import { beforeEach, describe, expect, it } from "vitest"

import { db } from "@/lib/db"
import {
  emptyOfficeProfile,
  findOfficer,
  fileNumberPatternProblem,
  formatFileNumber,
  getOfficeProfile,
  missingProfileFields,
  newCopyToEntry,
  newOfficer,
  saveOfficeProfile,
  toProfileInput,
  type OfficeProfileInput,
} from "@/lib/office-profile"

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

function officer(en: string, ml: string) {
  return {
    ...newOfficer(),
    name: { en, ml },
    designation: {
      en: "District Medical Officer (Health)",
      ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസർ (ആരോഗ്യം)",
    },
  }
}

function filledProfile(): OfficeProfileInput {
  const dmo = officer("Dr. A. B. Kumar", "ഡോ. എ. ബി. കുമാർ")
  return {
    officeName: {
      en: "Office of the District Medical Officer (Health)",
      ml: "ജില്ലാ മെഡിക്കൽ ഓഫീസ് (ആരോഗ്യം)",
    },
    address: { en: "", ml: "" },
    place: { en: "Palakkad", ml: "പാലക്കാട്" },
    officers: [dmo],
    defaultOfficerId: dmo.id,
    fileNumberPattern: "A1-{no}/{year}/DMO",
    copyTo: [newCopyToEntry({ en: "Stock file", ml: "സ്റ്റോക്ക് ഫയൽ" })],
  }
}

describe("office profile storage", () => {
  it("is null before anything is saved", async () => {
    expect(await getOfficeProfile()).toBeNull()
  })

  it("saves and loads the profile, Malayalam included", async () => {
    const input = filledProfile()
    await saveOfficeProfile(input)

    const loaded = await getOfficeProfile()
    expect(loaded && toProfileInput(loaded)).toEqual(input)
    expect(await db.officeProfile.count()).toBe(1)
  })

  it("overwrites the one record on a second save", async () => {
    await saveOfficeProfile(filledProfile())
    await saveOfficeProfile({
      ...filledProfile(),
      place: { en: "Thrissur", ml: "തൃശ്ശൂർ" },
    })

    expect(await db.officeProfile.count()).toBe(1)
    expect((await getOfficeProfile())?.place.ml).toBe("തൃശ്ശൂർ")
  })

  it("trims spaces and drops empty copy-to lines", async () => {
    const input = filledProfile()
    input.officeName.en = "  Office  "
    input.fileNumberPattern = " A1-{no}/{year} "
    input.copyTo.push(newCopyToEntry({ en: "  ", ml: "" }))

    const saved = await saveOfficeProfile(input)
    expect(saved.officeName.en).toBe("Office")
    expect(saved.fileNumberPattern).toBe("A1-{no}/{year}")
    expect(saved.copyTo).toHaveLength(1)
  })
})

describe("officers", () => {
  it("saves several officers and the default", async () => {
    const input = filledProfile()
    const deputy = officer("Dr. C. D. Nair", "ഡോ. സി. ഡി. നായർ")
    input.officers.push(deputy)
    input.defaultOfficerId = deputy.id

    const saved = await saveOfficeProfile(input)
    expect(saved.officers.map((o) => o.name.en)).toEqual([
      "Dr. A. B. Kumar",
      "Dr. C. D. Nair",
    ])
    expect(saved.defaultOfficerId).toBe(deputy.id)
  })

  it("drops blank officers and moves the default to the first one left", async () => {
    const input = filledProfile()
    const blank = newOfficer()
    input.officers.push(blank)
    input.defaultOfficerId = blank.id

    const saved = await saveOfficeProfile(input)
    expect(saved.officers).toHaveLength(1)
    expect(saved.defaultOfficerId).toBe(saved.officers[0].id)
  })

  it("has no default when there are no officers", async () => {
    const saved = await saveOfficeProfile({
      ...filledProfile(),
      officers: [newOfficer()],
    })
    expect(saved.officers).toEqual([])
    expect(saved.defaultOfficerId).toBe("")
  })

  it("finds the picked officer, or the default", () => {
    const profile = filledProfile()
    const deputy = officer("Dr. C. D. Nair", "ഡോ. സി. ഡി. നായർ")
    profile.officers.push(deputy)

    expect(findOfficer(profile, deputy.id)).toBe(deputy)
    expect(findOfficer(profile)?.name.en).toBe("Dr. A. B. Kumar")
    expect(findOfficer(profile, "gone")?.name.en).toBe("Dr. A. B. Kumar")
  })
})

describe("missingProfileFields", () => {
  it("lists everything required on an empty profile", () => {
    const missing = missingProfileFields(emptyOfficeProfile(), "en")
    expect(missing).toEqual([
      "Office name",
      "Place",
      "Issuing officers",
      "File number pattern",
    ])
  })

  it("is empty when a language is complete, address being optional", () => {
    expect(missingProfileFields(filledProfile(), "en")).toEqual([])
    expect(missingProfileFields(filledProfile(), "ml")).toEqual([])
  })

  it("needs every officer complete in the order's language", () => {
    const profile = filledProfile()
    profile.officers.push(officer("Dr. C. D. Nair", ""))

    expect(missingProfileFields(profile, "en")).toEqual([])
    expect(missingProfileFields(profile, "ml")).toEqual(["Issuing officers"])
  })

  it("checks each language on its own", () => {
    const profile = filledProfile()
    profile.place.ml = ""
    profile.copyTo[0].ml = ""

    expect(missingProfileFields(profile, "en")).toEqual([])
    expect(missingProfileFields(profile, "ml")).toEqual([
      "Place",
      "Copy to list",
    ])
  })

  it("needs at least one copy-to line", () => {
    const profile = { ...filledProfile(), copyTo: [] }
    expect(missingProfileFields(profile, "en")).toEqual(["Copy to list"])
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
