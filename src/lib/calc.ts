// KnitSim calculator — KnitSim's own implementation of the standard
// published circular-knitting formulas. NOT copied from any other project.
//
// References (all checked 2026-12-06):
//   [1] Textile School, "Knitted Fabric GSM Predictor"
//       https://www.textileschool.com/calculators/knitted-gsm/
//       loops/m² = (CPI×39.3701)×(WPI×39.3701); yarn/m² = loops×SL/1000;
//       tex = 590.5/Ne; GSM = yarn/m² × tex/1000.
//   [2] TextileTuts, "Yarn Count to GSM Calculator"
//       https://textiletuts.com/yarn-count-to-gsm-calculator-find-gsm-for-specific-yarn/
//       GSM = CPI × WPI × SL(mm) × tex × 0.001549
//           = (CPI × WPI × SL(mm) × 0.9155) / Ne
//   [3] Textile School, "Textile Calculation Questions with Answers", Q22
//       https://www.textileschool.com/43297/textile-calculation-questions-with-answers/
//       needles = π × D × G; kg/h = courses/min × needles × SL × 60 × tex × η / 10⁹
//   [4] Munden / Postle & Munden (1967), J. Textile Inst. 58:8, 329–351:
//       relaxed plain knit, courses/wales ratio c/w = 1.3; tightness
//       (cover) factor K = √tex / loop length, ≈ 1.3–1.6 for single jersey
//       with loop length in mm.
//   [5] Count conversion: tex = 590.5/Ne; denier = 9 × tex (so tex = denier/9).
//
// Scope / honesty notes (shown in the UI too):
// - GSM is the single-jersey LOOP formula: one loop per course per wale.
//   Rib / interlock knits loops on BOTH beds, so their real GSM is roughly
//   2× this estimate; the panel says so and lets the user enter measured
//   CPI/WPI instead of the gauge-based estimate.
// - CPI/WPI defaults are estimates, not measurements: WPI ≈ gauge
//   (needles/inch ≈ wales/inch) and CPI ≈ 1.3 × WPI (Munden, ref [4]).
//   Enter a relaxed sample's measured CPI/WPI for a lab-grade estimate.
// - Production assumes every feeder knits every needle every revolution
//   (the standard textbook assumption, refs [3]); tuck/miss feeders knit
//   less yarn in reality, so it is an upper bound for patterned designs.

import type { Cam, CountUnit } from './knit'

/** tex = grams per 1,000 m of yarn. Ne is indirect, denier is direct. */
export function texOf(countValue: number, countUnit: CountUnit): number {
  return countUnit === 'Ne' ? 590.5 / countValue : countValue / 9
}

/** Short label for a feeder's yarn, e.g. "30 Ne" or "75 D". */
export function yarnLabel(cam: Pick<Cam, 'countValue' | 'countUnit'>): string {
  return `${cam.countValue} ${cam.countUnit === 'Ne' ? 'Ne' : 'D'}`
}

export interface CalcInputs {
  /** Per-feeder yarns (count + stitch length). Each feeder lays one course. */
  cams: Cam[]
  /** Courses per inch — editable, defaults to 1.3 × WPI (Munden). */
  cpi: number
  /** Wales per inch — editable, defaults to machine gauge. */
  wpi: number
  /** Machine cylinder diameter, inches. */
  diameterIn: number
  /** Machine gauge, needles per inch. */
  gauge: number
  /** Cylinder speed, rev/min. */
  rpm: number
  /** Feeders fitted on the machine (≠ design feeders F). */
  machineFeeders: number
  /** Machine efficiency, % (stops, doffing, breaks). */
  efficiencyPct: number
  /** Shift length, hours. */
  shiftHours: number
  /** Yarn wastage allowance, % (cone bottoms, tie-offs, defects). */
  wastagePct: number
  /** Live from the design: total courses = F × rounds. */
  totalCourses: number
  /** Live from the design: wales in the simulated repeat. */
  wales: number
}

export interface CalcResults {
  /** Weighted mean stitch length across feeders, mm. */
  avgStitchLengthMm: number
  /** Weighted mean yarn linear density across feeders, tex. */
  avgTex: number
  /** Weighted mean of (stitch length × tex) — the term GSM/production use. */
  avgSlTex: number
  /** Courses per inch (as entered). */
  cpi: number
  /** Wales per inch (as entered). */
  wpi: number
  /** Loops per cm². */
  stitchDensityPerCm2: number
  /** Fabric weight, g/m² (single-jersey loop formula, ref [1][2]). */
  gsm: number
  /** Tightness / cover factor K = √tex / SL(mm); 1.3–1.6 is typical jersey. */
  coverFactor: number
  /** Yarn needed per kg of fabric, kg/kg (1 + wastage). */
  yarnPerKgFabric: number
  /** Simulated fabric area of the current design, m². */
  designAreaM2: number
  /** Yarn for the current design's courses, kg (incl. wastage). */
  designYarnKg: number
  /** Yarn for the current design's courses, metres. */
  designYarnM: number
  /** Needles on the cylinder, π × D × G. */
  needles: number
  /** Machine output, kg/hour. */
  kgPerHour: number
  /** Machine output per shift, kg. */
  kgPerShift: number
  /** Per-feeder breakdown for the table. */
  feeders: {
    index: number
    label: string
    tex: number
    stitchLengthMm: number
    sharePct: number
  }[]
}

const IN2_PER_M2 = 1550.0 // 39.3701² — square inches in a square metre

export function calcKnit(inputs: CalcInputs): CalcResults {
  const F = Math.max(1, inputs.cams.length)
  const share = 1 / F
  const feeders = inputs.cams.map((cam, i) => {
    const tex = texOf(cam.countValue, cam.countUnit)
    return {
      index: i,
      label: yarnLabel(cam),
      tex,
      stitchLengthMm: cam.stitchLengthMm,
      sharePct: share * 100,
    }
  })
  const avgStitchLengthMm =
    feeders.reduce((s, f) => s + f.stitchLengthMm, 0) / F
  const avgTex = feeders.reduce((s, f) => s + f.tex, 0) / F
  const avgSlTex =
    feeders.reduce((s, f) => s + f.stitchLengthMm * f.tex, 0) / F

  // [1][2] GSM = CPI × WPI × SL(mm) × tex × 0.001549.
  // 0.001549 = 1550 / 10⁶: loops/m² (CPI×WPI×1550) × SL/1000 (m) × tex/1000.
  const gsm = (inputs.cpi * inputs.wpi * avgSlTex * IN2_PER_M2) / 1_000_000

  // Stitch density: loops/cm² = CPI × WPI / 2.54².
  const stitchDensityPerCm2 = (inputs.cpi * inputs.wpi) / 6.4516

  // [4] Tightness / cover factor K = √tex / loop length (mm).
  const coverFactor = Math.sqrt(avgTex) / avgStitchLengthMm

  const yarnPerKgFabric = 1 + inputs.wastagePct / 100

  // Simulated fabric: width = wales/WPI in, length = courses/CPI in.
  const designAreaM2 =
    (inputs.totalCourses * inputs.wales) /
    (inputs.cpi * inputs.wpi * IN2_PER_M2)
  const designYarnKg = (designAreaM2 * gsm * yarnPerKgFabric) / 1000
  const designYarnM =
    ((inputs.totalCourses * inputs.wales * avgStitchLengthMm) / 1000) *
    yarnPerKgFabric

  // [3] Production: needles = π × D × G; each feeder lays one loop per
  // needle per revolution; kg/h = π·D·G·RPM·F·SL·tex·60·η / 10⁹.
  const needles = Math.PI * inputs.diameterIn * inputs.gauge
  const eta = inputs.efficiencyPct / 100
  const kgPerHour =
    (Math.PI *
      inputs.diameterIn *
      inputs.gauge *
      inputs.rpm *
      inputs.machineFeeders *
      avgSlTex *
      60 *
      eta) /
    1_000_000_000
  const kgPerShift = kgPerHour * inputs.shiftHours

  return {
    avgStitchLengthMm,
    avgTex,
    avgSlTex,
    cpi: inputs.cpi,
    wpi: inputs.wpi,
    stitchDensityPerCm2,
    gsm,
    coverFactor,
    yarnPerKgFabric,
    designAreaM2,
    designYarnKg,
    designYarnM,
    needles,
    kgPerHour,
    kgPerShift,
    feeders,
  }
}

/** Defaults for the machine/CPI/WPI inputs (sheet machine: 38" × 18G). */
export const CALC_DEFAULTS = {
  diameterIn: 38,
  gauge: 18,
  rpm: 25,
  efficiencyPct: 85,
  shiftHours: 8,
  wastagePct: 5,
}

/** CPI/WPI estimates from gauge (ref [4]): WPI ≈ gauge, CPI ≈ 1.3 × WPI. */
export function estimateCpiWpi(gauge: number): { cpi: number; wpi: number } {
  const wpi = gauge
  return { cpi: Math.round(1.3 * wpi * 10) / 10, wpi }
}

/**
 * Hand-checked examples — inputs, hand calculation, expected output.
 * Verified against the published worked examples in refs [1] and [3];
 * `npm run build` does not run them, but they are asserted by the
 * verification script (see README) and documented here for review.
 */
export interface HandCheckExample {
  name: string
  inputs: string
  handCalc: string
  expected: string
}

export const HAND_CHECK_EXAMPLES: HandCheckExample[] = [
  {
    name: 'GSM — Textile School GSM predictor worked example [1]',
    inputs: 'CPI 42, WPI 32, stitch length 2.9 mm, yarn 30 Ne',
    handCalc:
      'tex = 590.5/30 = 19.68; loops/m² = (42×39.3701)×(32×39.3701) = 2,083,204; ' +
      'yarn/m² = 2,083,204×2.9/1000 = 6,041.3 m; GSM = 6,041.3×19.68/1000 = 118.91',
    expected: 'GSM 118.91 g/m²',
  },
  {
    name: 'Production — Textile School Q22 [3]',
    inputs:
      '30″ dia, 24 gauge, 90 feeders, 28 RPM, 85% eff, 30 Ne, SL 2.8 mm, 8 h shift',
    handCalc:
      'needles = π×30×24 = 2,262; courses/min = 28×90 = 2,520; ' +
      'yarn/h = 2,520×2,262×2.8×60/1000 = 957,640 m; ' +
      'kg/h = 957,640×19.6833/10⁶×0.85 = 16.02; kg/shift = 16.02×8 = 128.18',
    expected: '2,262 needles; 16.02 kg/h; 128.18 kg per 8 h shift',
  },
]
