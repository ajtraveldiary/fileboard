import { beforeEach, describe, expect, it } from "vitest"

import { db } from "@/lib/db"
import {
  createDocument,
  deleteDocument,
  getDocument,
  getStorageCounts,
  listDocuments,
  runStorageCheck,
} from "@/lib/storage"

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe("documents", () => {
  it("saves a document and loads it back", async () => {
    const saved = await createDocument({
      type: "annual-increment",
      title: "Increment order",
      language: "ml",
      data: { employees: [{ pen: "123456", name: "അനു" }] },
    })

    const loaded = await getDocument(saved.id)
    expect(loaded).toEqual(saved)
    expect(loaded?.createdAt).toBe(loaded?.updatedAt)
  })

  it("lists the most recently changed first", async () => {
    const older = await createDocument({
      type: "annual-increment",
      title: "Older",
      language: "en",
      data: {},
    })
    const newer = await createDocument({
      type: "annual-increment",
      title: "Newer",
      language: "en",
      data: {},
    })
    await db.documents.update(older.id, { updatedAt: newer.updatedAt - 1000 })

    const titles = (await listDocuments()).map((document) => document.title)
    expect(titles).toEqual(["Newer", "Older"])
  })

  it("deletes a document", async () => {
    const saved = await createDocument({
      type: "annual-increment",
      title: "To delete",
      language: "en",
      data: {},
    })
    await deleteDocument(saved.id)
    expect(await getDocument(saved.id)).toBeUndefined()
  })
})

describe("runStorageCheck", () => {
  it("passes and leaves nothing behind", async () => {
    const result = await runStorageCheck()
    expect(result.ok).toBe(true)
    expect(await getStorageCounts()).toEqual({
      officeProfile: 0,
      employees: 0,
      documents: 0,
    })
  })
})
