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
