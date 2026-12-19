import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { isLoadError, pageErrorText } from "@/lib/app-errors"
import { loadPage } from "@/lib/load-page"

describe("loadPage", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("gives the page's code when it arrives in time", async () => {
    const page = loadPage(() => Promise.resolve("page"), 1000)
    await expect(page).resolves.toBe("page")
  })

  it("passes on a download that fails", async () => {
    const failure = new TypeError("Failed to fetch dynamically imported module")
    const page = loadPage(() => Promise.reject(failure), 1000)
    await expect(page).rejects.toBe(failure)
  })

  it("fails as a download error when the code never arrives", async () => {
    const page = loadPage(() => new Promise<never>(() => {}), 1000)
    const result = page.catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(1000)
    const error = await result
    expect(isLoadError(error)).toBe(true)
    expect(pageErrorText(error).title).toBe("This page could not be downloaded")
  })

  it("does not fail before the limit", async () => {
    let settled = false
    void loadPage(() => new Promise<never>(() => {}), 1000).catch(() => {
      settled = true
    })
    await vi.advanceTimersByTimeAsync(999)
    expect(settled).toBe(false)
  })
})
