import { describe, expect, it } from "vitest"

import {
  certificatePresetGroups,
  certificatePresets,
  getCertificatePreset,
} from "@/lib/certificates/bill-certificate-presets"

describe("certificate presets", () => {
  it("have unique ids", () => {
    const ids = certificatePresets.map((preset) => preset.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("each start with at least one ticked statement", () => {
    for (const preset of certificatePresets) {
      expect(
        preset.statements.some((s) => s.on),
        preset.id
      ).toBe(true)
    }
  })

  it("name every blank of a statement that has labels", () => {
    for (const preset of certificatePresets) {
      for (const { text, blanks } of preset.statements) {
        const count = text.match(/\.{4,}/g)?.length ?? 0
        if (blanks || count > 0) {
          expect(blanks?.length, `${preset.id}: ${text}`).toBe(count)
        }
      }
    }
  })

  it("never repeat a statement within a preset", () => {
    for (const preset of certificatePresets) {
      const texts = preset.statements.map((s) => s.text)
      expect(new Set(texts).size, preset.id).toBe(texts.length)
    }
  })

  it("every group has a preset", () => {
    for (const group of certificatePresetGroups) {
      expect(
        certificatePresets.some((p) => p.group === group),
        group
      ).toBe(true)
    }
  })

  it("writes gaps one way only", () => {
    for (const preset of certificatePresets) {
      for (const { text } of preset.statements) {
        expect(text.replace(/\.{6}/g, ""), preset.id).not.toMatch(/\.{3,}/)
      }
    }
  })

  it("builds the pay revision arrear bills", () => {
    const fourth = getCertificatePreset("pay-revision-2019-4th-retired")
    expect(fourth?.statements.map((s) => s.text).join(" ")).toContain(
      "3rd instalment of the Pay Revision arrear"
    )
    expect(getCertificatePreset("missing")).toBeUndefined()
  })
})
