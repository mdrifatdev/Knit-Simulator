// Core knit logic ported faithfully from the v2 static site
// (js/app.js: build(), action(), presentSets(), repeatWidth(),
// longestRun(), analyze(), updateHUD()). No rendering code here.

export type CamAction = 'K' | 'T' | 'M'
export type Bed = 'cyl' | 'dial'
export type ViewMode = 'face' | 'back' | 'map'
export type RenderStyle = 'realistic' | 'cad' | 'shadow'

export const SYM: Record<CamAction, string> = { K: '∧', T: '∨', M: '—' }
/** Dial symbols are mirrored when the "mirror" toggle is on (v2 behaviour). */
export const SYM_D: Record<CamAction, string> = { K: '∨', T: '∧', M: '—' }
export const NEXT: Record<CamAction, CamAction> = { K: 'T', T: 'M', M: 'K' }
export const ACTION_NAME: Record<CamAction, string> = {
  K: 'নিট (∧)',
  T: 'টাক (∨)',
  M: 'মিস (—)',
}

export interface CamSet {
  key: 'd1' | 'd2' | 'c1' | 'c2' | 'c3'
  name: string
  bed: Bed
  butt: string
}

export const SETS: CamSet[] = [
  { key: 'd1', name: 'ডায়াল ১', bed: 'dial', butt: '1' },
  { key: 'd2', name: 'ডায়াল ২', bed: 'dial', butt: '2' },
  { key: 'c1', name: 'সিলিন্ডার ১', bed: 'cyl', butt: '1' },
  { key: 'c2', name: 'সিলিন্ডার ২', bed: 'cyl', butt: '2' },
  { key: 'c3', name: 'সিলিন্ডার ৩', bed: 'cyl', butt: '3' },
]

/** Yarn count system for one feeder. Ne = English cotton count (indirect);
 * denier = direct (grams per 9,000 m). Stored per feeder so the calculator
 * can weight each feeder's own yarn instead of one global count. */
export type CountUnit = 'Ne' | 'denier'

export interface Cam {
  d1: CamAction
  d2: CamAction
  c1: CamAction
  c2: CamAction
  c3: CamAction
  color: string
  label: string
  /** Yarn count value in `countUnit` (e.g. 30 Ne, 75 denier). */
  countValue: number
  countUnit: CountUnit
  /** Stitch (loop) length of this feeder's yarn, in mm. */
  stitchLengthMm: number
}

/** Default yarn for a plain feeder: 30/1 cotton, SL 2.9 mm — the textbook
 * single-jersey default (Textile School GSM predictor defaults: 30 Ne, 2.9 mm). */
export const DEFAULT_YARN: Pick<Cam, 'countValue' | 'countUnit' | 'stitchLengthMm'> = {
  countValue: 30,
  countUnit: 'Ne',
  stitchLengthMm: 2.9,
}

/**
 * Fill yarn fields on a Cam loaded from an old save / share link that
 * predates per-feeder yarn (v3 batch 1). Keeps existing fields untouched.
 * Also repairs corrupt values: an action that is not K/T/M becomes K, and
 * a null / non-object entry becomes a plain default cam (never throws).
 */
export function normalizeCam(cam: unknown): Cam {
  const c =
    cam !== null && typeof cam === 'object'
      ? (cam as Partial<Cam> & Record<string, unknown>)
      : {}
  const act = (v: unknown): CamAction =>
    v === 'K' || v === 'T' || v === 'M' ? v : 'K'
  return {
    d1: act(c.d1),
    d2: act(c.d2),
    c1: act(c.c1),
    c2: act(c.c2),
    c3: act(c.c3),
    color: typeof c.color === 'string' ? c.color : '#3b6fb6',
    label: typeof c.label === 'string' ? c.label : '',
    countValue:
      typeof c.countValue === 'number' && c.countValue > 0
        ? c.countValue
        : DEFAULT_YARN.countValue,
    countUnit: c.countUnit === 'denier' ? 'denier' : 'Ne',
    stitchLengthMm:
      typeof c.stitchLengthMm === 'number' && c.stitchLengthMm > 0
        ? c.stitchLengthMm
        : DEFAULT_YARN.stitchLengthMm,
  }
}

export interface Needle {
  /** wale index 0..wales-1 */
  p: number
  /** layout char: C = cylinder, D = dial, B = both */
  ch: string
  cyl: string | null
  dial: string | null
}

export function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v))
}

export function sanitize(v: string, allowed: string, fallback: string): string {
  const out = (v || '')
    .toUpperCase()
    .split('')
    .filter((c) => allowed.includes(c))
    .join('')
  return out || fallback
}

/**
 * Build the needle model from layout + butt strings.
 * Port of build(): walks `wales` needles, cycling the layout string;
 * cylinder needles take the next char of cylButt, dial needles the
 * next char of dialButt, B needles take one of each.
 */
export function buildNeedles(
  wales: number,
  layout: string,
  cylButt: string,
  dialButt: string,
): Needle[] {
  const out: Needle[] = []
  let ci = 0
  let di = 0
  for (let p = 0; p < wales; p++) {
    const ch = layout.charAt(p % layout.length)
    const o: Needle = { p, ch, cyl: null, dial: null }
    if (ch === 'C' || ch === 'B') {
      o.cyl = cylButt.charAt(ci % cylButt.length)
      ci++
    }
    if (ch === 'D' || ch === 'B') {
      o.dial = dialButt.charAt(di % dialButt.length)
      di++
    }
    out.push(o)
  }
  return out
}

export function action(cam: Cam, bed: Bed, butt: string): CamAction {
  return cam[`${bed === 'cyl' ? 'c' : 'd'}${butt}` as keyof Cam] as CamAction
}

export function presentSets(model: Needle[]): CamSet[] {
  return SETS.filter((s) => model.some((m) => m[s.bed] === s.butt))
}

export function symFor(set: CamSet, v: CamAction, mirror: boolean): string {
  return set.bed === 'dial' && mirror ? SYM_D[v] : SYM[v]
}

/** Port of repeatWidth(): smallest layout-multiple width whose needle pattern repeats.
 * Degenerate case: when the layout string is longer than the model there is
 * no layout-multiple width to test — the whole model is the repeat (never 0,
 * which the UI would render as a "0 wale" repeat). */
export function repeatWidth(model: Needle[], layoutLen: number): number {
  const L = Math.max(1, layoutLen)
  if (model.length < L) return model.length
  for (let w = L; w <= model.length; w += L) {
    let ok = true
    for (let p = 0; p + w < model.length; p++) {
      const a = model[p]
      const b = model[p + w]
      if (a.ch !== b.ch || a.cyl !== b.cyl || a.dial !== b.dial) {
        ok = false
        break
      }
    }
    if (ok) return w
  }
  return 0
}

function longestRun(seq: CamAction[], val: CamAction): number {
  const k = seq.indexOf('K')
  if (k < 0) return seq.length
  let best = 0
  let cur = 0
  for (let i = 1; i <= seq.length; i++) {
    const v = seq[(k + i) % seq.length]
    if (v === val) {
      cur++
      if (cur > best) best = cur
    } else {
      cur = 0
    }
  }
  return best
}

/**
 * Port of analyze(): per present cam set — no knit at all, 3+ consecutive
 * tucks, or 6+ consecutive misses. Returns warning strings (Bangla).
 */
export function analyze(cams: Cam[], model: Needle[]): string[] {
  const sets = presentSets(model)
  const list: string[] = []
  sets.forEach((s) => {
    const seq = cams.map((c) => c[s.key])
    if (seq.indexOf('K') < 0) {
      list.push(`${s.name} সেটের সুই কোনো ফিডারে নিট করে না।`)
    } else {
      if (longestRun(seq, 'T') >= 3) {
        list.push(`${s.name} সেটে টানা ৩+ টাক — অতিরিক্ত সুতার টেনশনে ছিঁড়তে পারে।`)
      }
      if (longestRun(seq, 'M') >= 6) {
        list.push(`${s.name} সেটে ৬+ মিস — লম্বা ভাসা সুতা হতে পারে।`)
      }
    }
  })
  return list
}

export interface HudStats {
  totalLoops: number
  pctK: number
  pctT: number
  pctM: number
  typeText: string
}

/**
 * Render budgets (Batch 3): the old flat 120-course cap is gone. A view is
 * only capped when the design is genuinely huge — total stitch-cells
 * (courses × needles in view) above the budget below. All 15 presets
 * (≤ 36 courses × 36 wales ≈ 2,600 cells, map view ≈ 5,200) render in full.
 * Worst case the UI allows (18 feeders × 20 rounds = 360 courses × 60
 * wales) is 21,600 cells face/back, 43,200 in map view — so the 2D SVG
 * (one DOM group per stitch) caps, while the instanced 3D view does not.
 */
export const MAX_SVG_STITCHES = 15000
export const MAX_3D_STITCHES = 60000

/** How many courses of `total` fit inside a stitch budget, given the
 * needles drawn per course. Returns the course count and whether the
 * design was capped (shown < total). */
export function courseCap(
  total: number,
  cellsPerCourse: number,
  budget: number,
): { shown: number; capped: boolean } {
  const byBudget = Math.max(1, Math.floor(budget / Math.max(1, cellsPerCourse)))
  const shown = Math.min(total, byBudget)
  return { shown, capped: shown < total }
}

/** Whole-percent K/T/M shares that always sum to exactly 100 (largest-
 * remainder rounding). Plain per-value Math.round() can sum to 101 —
 * e.g. 87.5% K + 12.5% T rounds to 88 + 13 — which the HUD would show
 * as three bars totalling 101%. Ties break in K, T, M order (stable). */
export function splitPct(
  countK: number,
  countT: number,
  countM: number,
): [number, number, number] {
  const total = countK + countT + countM
  if (total <= 0) return [0, 0, 0]
  const exact = [
    (countK / total) * 100,
    (countT / total) * 100,
    (countM / total) * 100,
  ]
  const base = exact.map(Math.floor)
  let rem = 100 - (base[0] + base[1] + base[2])
  rem = Math.max(0, Math.min(3, rem))
  const order = [0, 1, 2].sort(
    (a, b) => exact[b] - base[b] - (exact[a] - base[a]),
  )
  for (let i = 0; i < rem; i++) base[order[i % 3]]++
  return [base[0], base[1], base[2]]
}
/** Yarn-path highlight: vermilion in light mode, a lighter red in dark
 * mode so it stays clearly visible on ink #0E1116. */
export function yarnPathColor(dark: boolean): string {
  return dark ? '#F87171' : '#B91C1C'
}

/** Port of updateHUD(): knit/tuck/miss counts over every cam × needle. */
export function hudStats(
  cams: Cam[],
  model: Needle[],
  layout: string,
): HudStats {
  let totalLoops = 0
  let countK = 0
  let countT = 0
  let countM = 0
  const cols = model.filter((m) => m.cyl || m.dial)
  cams.forEach((cam) => {
    cols.forEach((m) => {
      const vC = m.cyl ? action(cam, 'cyl', m.cyl) : null
      const vD = m.dial ? action(cam, 'dial', m.dial) : null
      ;[vC, vD].forEach((v) => {
        if (v) {
          totalLoops++
          if (v === 'K') countK++
          else if (v === 'T') countT++
          else countM++
        }
      })
    })
  })
  const [pctK, pctTv, pctM] = splitPct(countK, countT, countM)
  let typeText = `Rib (${layout})`
  if (layout === 'B') typeText = 'Interlock (B)'
  else if (layout === 'C') typeText = 'Single Jersey (C)'
  else if (layout === 'CD' && pctTv > 10) typeText = 'Tuck Rib'
  return { totalLoops, pctK, pctT: pctTv, pctM, typeText }
}
