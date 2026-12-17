import Dexie from "dexie"
import { describe, expect, it } from "vitest"

import { db } from "@/lib/db"

describe("database upgrade to v2", () => {
  it("turns the one issuing officer into the officers list", async () => {
    db.close()
    await Dexie.delete("fileboard")

    const v1 = new Dexie("fileboard")
    v1.version(1).stores({
      officeProfile: "id",
      employees: "id, pen, name",
      documents: "id, type, updatedAt",
    })
    await v1.table("officeProfile").put({
      id: "default",
      officeName: { en: "Office", ml: "ഓഫീസ്" },
      officerName: { en: "Dr. A. B. Kumar", ml: "ഡോ. എ. ബി. കുമാർ" },
      officerDesignation: { en: "DMO", ml: "ഡി.എം.ഒ" },
    })
    v1.close()

    await db.open()
    const profile = await db.officeProfile.get("default")

    expect(profile?.officers).toHaveLength(1)
    expect(profile?.officers[0].name.en).toBe("Dr. A. B. Kumar")
    expect(profile?.officers[0].designation.ml).toBe("ഡി.എം.ഒ")
    expect(profile?.defaultOfficerId).toBe(profile?.officers[0].id)
    expect(profile).not.toHaveProperty("officerName")
  })
})

describe("database upgrade to v3", () => {
  it("gives employees English and Malayalam names and pay fields", async () => {
    db.close()
    await Dexie.delete("fileboard")

    const v2 = new Dexie("fileboard")
    v2.version(2).stores({
      officeProfile: "id",
      employees: "id, pen, name",
      documents: "id, type, updatedAt",
    })
    await v2.table("employees").put({
      id: "e1",
      pen: "123456",
      name: "Anitha K. R.",
      designation: "Junior Health Inspector",
      createdAt: 1,
      updatedAt: 1,
    })
    v2.close()

    await db.open()
    const employee = await db.employees.get("e1")

    expect(employee?.name).toEqual({ en: "Anitha K. R.", ml: "" })
    expect(employee?.designation.en).toBe("Junior Health Inspector")
    expect(employee?.scaleCode).toBe("")
    expect(employee?.presentPay).toBe(0)
    expect(await db.employees.where("pen").equals("123456").count()).toBe(1)
  })
})

describe("database upgrade to v4", () => {
  it("gives employees empty gender and date of birth", async () => {
    db.close()
    await Dexie.delete("fileboard")

    const v3 = new Dexie("fileboard")
    v3.version(3).stores({
      officeProfile: "id",
      employees: "id, pen",
      documents: "id, type, updatedAt",
    })
    await v3.table("employees").put({
      id: "e1",
      pen: "123456",
      name: { en: "Anitha K. R.", ml: "" },
      designation: { en: "JHI", ml: "" },
      scaleCode: "S7",
      presentPay: 31100,
      lastIncrementDate: "2025-06-01",
      createdAt: 1,
      updatedAt: 1,
    })
    v3.close()

    await db.open()
    const employee = await db.employees.get("e1")

    expect(employee?.gender).toBe("")
    expect(employee?.dateOfBirth).toBe("")
    expect(employee?.presentPay).toBe(31100)
  })
})

describe("database upgrade to v5", () => {
  it("moves the one office into the offices list", async () => {
    db.close()
    await Dexie.delete("fileboard")

    const v4 = new Dexie("fileboard")
    v4.version(4).stores({
      officeProfile: "id",
      employees: "id, pen",
      documents: "id, type, updatedAt",
    })
    await v4.table("officeProfile").put({
      id: "default",
      officeName: { en: "DMO Office", ml: "ഡി.എം.ഒ ഓഫീസ്" },
      address: { en: "", ml: "" },
      place: { en: "Palakkad", ml: "പാലക്കാട്" },
      officers: [],
      defaultOfficerId: "",
      fileNumberPattern: "A1-{no}/{year}",
      copyTo: [],
      updatedAt: 1,
    })
    v4.close()

    await db.open()
    const profile = await db.officeProfile.get("default")

    expect(profile?.offices).toHaveLength(1)
    expect(profile?.offices[0].name.ml).toBe("ഡി.എം.ഒ ഓഫീസ്")
    expect(profile?.offices[0].fileNumberPattern).toBe("A1-{no}/{year}")
    expect(profile?.defaultOfficeId).toBe(profile?.offices[0].id)
    expect(profile).not.toHaveProperty("officeName")
    expect(profile).not.toHaveProperty("fileNumberPattern")
  })

  it("leaves the list empty when no office was filled", async () => {
    db.close()
    await Dexie.delete("fileboard")

    const v4 = new Dexie("fileboard")
    v4.version(4).stores({
      officeProfile: "id",
      employees: "id, pen",
      documents: "id, type, updatedAt",
    })
    await v4.table("officeProfile").put({
      id: "default",
      officeName: { en: "", ml: "" },
      address: { en: "", ml: "" },
      place: { en: "", ml: "" },
      officers: [],
      defaultOfficerId: "",
      fileNumberPattern: "",
      copyTo: [],
      updatedAt: 1,
    })
    v4.close()

    await db.open()
    const profile = await db.officeProfile.get("default")
    expect(profile?.offices).toEqual([])
    expect(profile?.defaultOfficeId).toBe("")
  })
})
