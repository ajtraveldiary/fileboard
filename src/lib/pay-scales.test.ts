import { describe, expect, it } from "vitest"

import {
  currentPayRevision,
  formatRupees,
  formatStages,
  getScale,
  getScales,
  lastIncrementAmount,
  parseStages,
  scaleText,
} from "@/lib/pay-scales"

/** The 27 scales exactly as printed in Annexure I of G.O.(P) No.27/2021/Fin. */
const officialScales: Record<string, string> = {
  S1: "23000-700-27900-800-31100-900-38300-1000-42300-1100-47800-1200-50200",
  S2: "23700-700-27900-800-31100-900-38300-1000-42300-1100-47800-1200-52600",
  S3: "24400-700-27900-800-31100-900-38300-1000-42300-1100-47800-1200-52600-1300-55200",
  S4: "25100-700-27900-800-31100-900-38300-1000-42300-1100-47800-1200-52600-1300-56500-1400-57900",
  S5: "26500-700-27900-800-31100-900-38300-1000-42300-1100-47800-1200-52600-1300-56500-1400-60700",
  S6: "27900-800-31100-900-38300-1000-42300-1100-47800-1200-52600-1300-56500-1400-60700-1500-63700",
  S7: "31100-900-38300-1000-42300-1100-47800-1200-52600-1300-56500-1400-60700-1500-65200-1600-66800",
  S8: "35600-900-38300-1000-42300-1100-47800-1200-52600-1300-56500-1400-60700-1500-65200-1600-70000-1800-75400",
  S9: "37400-900-38300-1000-42300-1100-47800-1200-52600-1300-56500-1400-60700-1500-65200-1600-70000-1800-79000",
  S10: "39300-1000-42300-1100-47800-1200-52600-1300-56500-1400-60700-1500-65200-1600-70000-1800-79000-2000-83000",
  S11: "41300-1000-42300-1100-47800-1200-52600-1300-56500-1400-60700-1500-65200-1600-70000-1800-79000-2000-87000",
  S12: "43400-1100-47800-1200-52600-1300-56500-1400-60700-1500-65200-1600-70000-1800-79000-2000-89000-2200-91200",
  S13: "45600-1100-47800-1200-52600-1300-56500-1400-60700-1500-65200-1600-70000-1800-79000-2000-89000-2200-95600",
  S14: "50200-1200-52600-1300-56500-1400-60700-1500-65200-1600-70000-1800-79000-2000-89000-2200-97800-2500-105300",
  S15: "51400-1200-52600-1300-56500-1400-60700-1500-65200-1600-70000-1800-79000-2000-89000-2200-97800-2500-110300",
  S16: "55200-1300-56500-1400-60700-1500-65200-1600-70000-1800-79000-2000-89000-2200-97800-2500-115300",
  S17: "56500-1400-60700-1500-65200-1600-70000-1800-79000-2000-89000-2200-97800-2500-115300-2800-118100",
  S18: "59300-1400-60700-1500-65200-1600-70000-1800-79000-2000-89000-2200-97800-2500-115300-2800-120900",
  S19: "63700-1500-65200-1600-70000-1800-79000-2000-89000-2200-97800-2500-115300-2800-123700",
  S20: "77200-1800-79000-2000-89000-2200-97800-2500-115300-2800-140500",
  S21: "85000-2000-89000-2200-97800-2500-115300-2800-140500-3100-143600",
  S22: "95600-2200-97800-2500-115300-2800-140500-3100-149800-3400-153200",
  S23: "107800-2500-115300-2800-140500-3100-149800-3400-160000",
  S24: "112800-2500-115300-2800-140500-3100-149800-3400-163400",
  S25: "118100-2800-140500-3100-149800-3400-163400",
  S26: "123700-2800-140500-3100-149800-3400-166800",
  S27: "129300-2800-140500-3100-149800-3400-166800",
}

describe("parseStages / formatStages", () => {
  it("expands a scale into every stage", () => {
    expect(parseStages("23000-700-24400-800-26000")).toEqual([
      23000, 23700, 24400, 25200, 26000,
    ])
  })

  it("rejects a scale whose stages do not line up", () => {
    expect(() => parseStages("23000-700-24000")).toThrow()
    expect(() => parseStages("23000-700")).toThrow()
  })

  it("writes stages back in the official form", () => {
    const text = "23000-700-27900-800-31100"
    expect(formatStages(parseStages(text))).toBe(text)
  })
})

describe("11th Pay Revision master scale", () => {
  const master = parseStages(currentPayRevision.masterScale)

  it("has 83 stages from Rs 23,000 to Rs 1,66,800", () => {
    expect(master).toHaveLength(83)
    expect(master[0]).toBe(23000)
    expect(master.at(-1)).toBe(166800)
  })

  it("has 27 full-time scales, then 3 part-time", () => {
    const scales = getScales()
    expect(scales.filter((scale) => !scale.partTime)).toHaveLength(27)
    expect(scales.slice(27).map((scale) => scale.name)).toEqual([
      "Part-time Category I",
      "Part-time Category II",
      "Part-time Category III",
    ])
  })

  // Para 32 and Annexure VIII of the order.
  it.each([
    ["PT1", 14800, 22970, 22],
    ["PT2", 13000, 21080, 23],
    ["PT3", 11500, 18940, 24],
  ])("%s runs %i to %i in %i stages", (code, min, max, count) => {
    const scale = getScale(code)!
    expect(scale).toMatchObject({ min, max, partTime: true, maxStagnation: 3 })
    expect(scale.stages).toHaveLength(count)
  })

  it("matches the part-time stages of Annexure VIII", () => {
    // Revised stages of the stage-to-stage table, category I.
    expect(getScale("PT1")!.stages.slice(0, 9)).toEqual([
      14800, 15140, 15480, 15820, 16160, 16500, 16840, 17180, 17550,
    ])
    expect(getScale("PT2")!.stages).toContain(16330)
    expect(getScale("PT3")!.stages).toContain(14830)
  })

  it.each(Object.entries(officialScales))(
    "%s matches the official table",
    (code, text) => {
      const scale = getScale(code)!
      expect(scaleText(scale)).toBe(text)
      expect(scale.stages).toEqual(parseStages(text))
    }
  )
})

describe("helpers", () => {
  it("gives the last increment of a scale", () => {
    expect(lastIncrementAmount(getScale("S1")!)).toBe(1200)
    expect(lastIncrementAmount(getScale("S20")!)).toBe(2800)
    expect(lastIncrementAmount(getScale("S27")!)).toBe(3400)
  })

  it("groups rupees the Indian way", () => {
    expect(formatRupees(166800)).toBe("1,66,800")
    expect(formatRupees(23000)).toBe("23,000")
  })
})
