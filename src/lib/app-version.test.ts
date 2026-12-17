import { describe, expect, it } from "vitest"

import { entryScript } from "@/lib/app-version"

describe("entryScript", () => {
  it("finds the module script of a built page", () => {
    const html = `<!doctype html><html><head>
      <script type="module" crossorigin src="/assets/index-DzifDhf_.js"></script>
      <link rel="stylesheet" crossorigin href="/assets/index-C0ZfN_zS.css">
    </head><body><div id="root"></div></body></html>`
    expect(entryScript(html)).toBe("/assets/index-DzifDhf_.js")
  })

  it("reads attributes in any order and skips other scripts", () => {
    const html = `<script src="/analytics.js"></script>
      <script src="https://example.com/assets/index-abc.js" type="module"></script>`
    expect(entryScript(html)).toBe("/assets/index-abc.js")
  })

  it("is null for a page without a module script", () => {
    expect(entryScript("<html><body>Offline</body></html>")).toBeNull()
  })
})
