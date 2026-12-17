import { describe, expect, it } from "vitest"

import {
  isLoadError,
  isQuotaError,
  isStorageBlockedError,
  pageErrorText,
  saveErrorText,
} from "@/lib/app-errors"

const quota = new DOMException(
  "The quota has been exceeded.",
  "QuotaExceededError"
)

describe("saveErrorText", () => {
  it("explains a full storage", () => {
    expect(isQuotaError(quota)).toBe(true)
    expect(saveErrorText(quota)).toMatch(/no room left/)
  })

  it("reads the browser's error inside a Dexie error", () => {
    const wrapped = Object.assign(new Error("Transaction aborted"), {
      name: "AbortError",
      inner: quota,
    })
    expect(saveErrorText(wrapped)).toMatch(/no room left/)
  })

  it("explains storage the browser blocks", () => {
    const blocked = Object.assign(new Error("IndexedDB API missing"), {
      name: "MissingAPIError",
    })
    expect(isStorageBlockedError(blocked)).toBe(true)
    expect(saveErrorText(blocked)).toMatch(/private or incognito/)
  })

  it("names the action and keeps any other message", () => {
    expect(saveErrorText(new Error("Odd failure."), "deleted")).toBe(
      "It could not be deleted: Odd failure. Try again."
    )
    expect(saveErrorText(undefined)).toBe("It could not be saved. Try again.")
  })
})

describe("pageErrorText", () => {
  it("explains a page that could not be downloaded", () => {
    const error = new TypeError(
      "Failed to fetch dynamically imported module: http://x/assets/page.js"
    )
    expect(isLoadError(error)).toBe(true)
    expect(pageErrorText(error).title).toBe("This page could not be downloaded")
  })

  it("keeps the message of any other error", () => {
    expect(pageErrorText(new Error("Boom"))).toEqual({
      title: "Something went wrong",
      description: "Boom",
    })
  })
})
