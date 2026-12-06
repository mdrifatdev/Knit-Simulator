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

export interface Cam {
  d1: CamAction
  d2: CamAction
  c1: CamAction
  c2: CamAction
  c3: CamAction
  color: string
  label: string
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

/** Port of repeatWidth(): smallest layout-multiple width whose needle pattern repeats. */
export function repeatWidth(model: Needle[], layoutLen: number): number {
  const L = Math.max(1, layoutLen)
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
  const pctK = totalLoops ? Math.round((countK / totalLoops) * 100) : 0
  const pctTv = totalLoops ? Math.round((countT / totalLoops) * 100) : 0
  const pctM = totalLoops ? Math.max(0, 100 - pctK - pctTv) : 0
  let typeText = `Rib (${layout})`
  if (layout === 'B') typeText = 'Interlock (B)'
  else if (layout === 'CD' && pctTv > 10) typeText = 'Tuck Rib'
  return { totalLoops, pctK, pctT: pctTv, pctM, typeText }
}
