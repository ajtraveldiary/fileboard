/**
 * Kerala pay revision data: the master scale and the scales cut from it.
 *
 * Each scale is a stretch of the master scale, so a scale is stored as its
 * first and last stage and its stages are read off the master scale.
 */

export interface PayRevision {
  id: string
  name: string
  /** The order that brought the scales in, as cited in a "Read" list. */
  order: string
  /** ISO date the scales took effect. */
  effectiveFrom: string
  /** The master scale as written in the order: start-increment-stage-...-end. */
  masterScale: string
  scales: PayScaleRange[]
  /**
   * Scales of part-time contingent employees. They are not cut from the
   * master scale: each is written out in full.
   */
  partTimeScales: PartTimeScaleRange[]
}

export interface PayScaleRange {
  /** Scale code used in the order's Annexure, e.g. "S1". */
  code: string
  min: number
  max: number
}

/** A part-time contingent scale, written as in the order. */
export interface PartTimeScaleRange {
  /** Our own code, e.g. "PT1"; the order names it by category only. */
  code: string
  /** "I", "II" or "III". */
  category: string
  /** start-increment-stage-...-end. */
  stages: string
}

/** A scale with its stages filled in. */
export interface PayScale extends PayScaleRange {
  stages: number[]
  partTime: boolean
  /** Stagnation increments allowed at the maximum; the last is biennial. */
  maxStagnation: number
  /** "S7" or "Part-time Category I". */
  name: string
  /** Part-time category, "I" to "III"; "" for a full-time scale. */
  category: string
}

/** Stagnation increments at the maximum of a full-time scale. */
export const fullTimeStagnation = 5

/**
 * Stagnation increments at the maximum of a part-time contingent scale:
 * three, two annual and the third biennial (11th Pay Revision, Annexure VII
 * item xi).
 */
export const partTimeStagnation = 3

/**
 * 11th Pay Revision, G.O.(P) No.27/2021/Fin dated 10.02.2021, Annexure I.
 * 83 stages, 27 scales, Rs 23,000 to Rs 1,66,800.
 */
export const eleventhPayRevision: PayRevision = {
  id: "prc-11",
  name: "11th Pay Revision",
  order: "G.O.(P) No.27/2021/Fin dated 10.02.2021",
  effectiveFrom: "2019-07-01",
  masterScale:
    "23000-700-27900-800-31100-900-38300-1000-42300-1100-47800-1200-52600-1300-56500-1400-60700-1500-65200-1600-70000-1800-79000-2000-89000-2200-97800-2500-115300-2800-140500-3100-149800-3400-166800",
  scales: [
    { code: "S1", min: 23000, max: 50200 },
    { code: "S2", min: 23700, max: 52600 },
    { code: "S3", min: 24400, max: 55200 },
    { code: "S4", min: 25100, max: 57900 },
    { code: "S5", min: 26500, max: 60700 },
    { code: "S6", min: 27900, max: 63700 },
    { code: "S7", min: 31100, max: 66800 },
    { code: "S8", min: 35600, max: 75400 },
    { code: "S9", min: 37400, max: 79000 },
    { code: "S10", min: 39300, max: 83000 },
    { code: "S11", min: 41300, max: 87000 },
    { code: "S12", min: 43400, max: 91200 },
    { code: "S13", min: 45600, max: 95600 },
    { code: "S14", min: 50200, max: 105300 },
    { code: "S15", min: 51400, max: 110300 },
    { code: "S16", min: 55200, max: 115300 },
    { code: "S17", min: 56500, max: 118100 },
    { code: "S18", min: 59300, max: 120900 },
    { code: "S19", min: 63700, max: 123700 },
    { code: "S20", min: 77200, max: 140500 },
    { code: "S21", min: 85000, max: 143600 },
    { code: "S22", min: 95600, max: 153200 },
    { code: "S23", min: 107800, max: 160000 },
    { code: "S24", min: 112800, max: 163400 },
    { code: "S25", min: 118100, max: 163400 },
    { code: "S26", min: 123700, max: 166800 },
    { code: "S27", min: 129300, max: 166800 },
  ],
  // Para 32 of the order: part-time contingent employees, including
  // patient employees in the Health Services department.
  partTimeScales: [
    {
      code: "PT1",
      category: "I",
      stages: "14800-340-17180-370-19030-410-20670-460-22970",
    },
    {
      code: "PT2",
      category: "II",
      stages: "13000-330-15970-360-17410-390-19360-430-21080",
    },
    {
      code: "PT3",
      category: "III",
      stages: "11500-300-14500-330-17140-360-18940",
    },
  ],
}

/** The revision whose scales new orders use. */
export const currentPayRevision = eleventhPayRevision

/**
 * Turns "23000-700-27900-800-31100" into every stage:
 * 23000, 23700, ..., 27900, 28700, ..., 31100.
 */
export function parseStages(scale: string): number[] {
  const parts = scale.split("-").map((part) => Number(part.trim()))
  if (parts.length % 2 === 0 || parts.some((n) => !Number.isInteger(n))) {
    throw new Error(`Not a pay scale: ${scale}`)
  }

  const stages = [parts[0]]
  for (let i = 1; i < parts.length; i += 2) {
    const step = parts[i]
    const end = parts[i + 1]
    const from = stages[stages.length - 1]
    if (step <= 0 || end <= from || (end - from) % step !== 0) {
      throw new Error(`Stage ${end} cannot be reached from ${from} by ${step}`)
    }
    for (let pay = from + step; pay <= end; pay += step) stages.push(pay)
  }
  return stages
}

/** Writes stages back in the official form, e.g. "23000-700-27900-800-31100". */
export function formatStages(stages: number[]): string {
  const parts = [String(stages[0])]
  for (let i = 1; i < stages.length; i++) {
    const step = stages[i] - stages[i - 1]
    const nextStep = stages[i + 1] - stages[i]
    if (i === stages.length - 1 || nextStep !== step) {
      parts.push(String(step), String(stages[i]))
    }
  }
  return parts.join("-")
}

const scaleCache = new Map<PayRevision, PayScale[]>()

/**
 * All scales of a revision, each with its stages: the full-time scales,
 * then the part-time contingent ones.
 */
export function getScales(revision = currentPayRevision): PayScale[] {
  const cached = scaleCache.get(revision)
  if (cached) return cached

  const master = parseStages(revision.masterScale)
  const fullTime = revision.scales.map((range): PayScale => {
    const from = master.indexOf(range.min)
    const to = master.indexOf(range.max)
    if (from === -1 || to === -1 || to <= from) {
      throw new Error(`${range.code} is not a stretch of the master scale`)
    }
    return {
      ...range,
      stages: master.slice(from, to + 1),
      partTime: false,
      maxStagnation: fullTimeStagnation,
      name: range.code,
      category: "",
    }
  })
  const partTime = revision.partTimeScales.map((range): PayScale => {
    const stages = parseStages(range.stages)
    return {
      code: range.code,
      min: stages[0],
      max: stages[stages.length - 1],
      stages,
      partTime: true,
      maxStagnation: partTimeStagnation,
      name: `Part-time Category ${range.category}`,
      category: range.category,
    }
  })
  const scales = [...fullTime, ...partTime]
  scaleCache.set(revision, scales)
  return scales
}

/** "S7 · 31,100 – 66,800", for pickers. */
export function scaleLabel(scale: PayScale) {
  return `${scale.name} · ${formatRupees(scale.min)} – ${formatRupees(scale.max)}`
}

export function getScale(code: string, revision = currentPayRevision) {
  return getScales(revision).find((scale) => scale.code === code)
}

/** "23000-700-27900-...-50200", as the scale is written in orders. */
export function scaleText(scale: PayScale) {
  return formatStages(scale.stages)
}

/** The increment drawn at the top of the scale: the last step of the scale. */
export function lastIncrementAmount(scale: PayScale) {
  const { stages } = scale
  return stages[stages.length - 1] - stages[stages.length - 2]
}

/** Indian digit grouping: 166800 → "1,66,800". */
export function formatRupees(amount: number) {
  return amount.toLocaleString("en-IN")
}
