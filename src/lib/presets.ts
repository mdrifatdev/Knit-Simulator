// Presets + design-guide text ported verbatim from v2 js/app.js
// (PRESETS, SHEET, SY, INFO). Cam rows are [d1, d2, c1, c2, c3].

import type { Cam, CamAction, CountUnit } from './knit'
import { DEFAULT_YARN } from './knit'

export type PresetKey =
  | 'sheet'
  | 'rib11'
  | 'rib22'
  | 'interlock'
  | 'pique'
  | 'waffle'
  | 'tuck'
  | 'cardigan'
  | 'singleJersey'
  | 'doubleJersey'
  | 'jacquard'
  | 'feederStripe'
  | 'fleece'
  | 'mesh'
  | 'custom'

export const PRESET_LABELS: Record<PresetKey, string> = {
  sheet: 'আপনার শিট (১৮ ফিডার)',
  rib11: '1×1 রিব',
  rib22: '2×2 রিব',
  interlock: 'ইন্টারলক',
  pique: 'পিকে',
  waffle: 'ওয়াফল',
  tuck: 'টাক ডিজাইন',
  cardigan: 'ফুল কার্ডিগান',
  singleJersey: 'সিঙ্গেল জার্সি',
  doubleJersey: 'ডবল জার্সি · মিলানো',
  jacquard: 'জ্যাকার্ড (বেসিক)',
  feederStripe: 'ফিডার স্ট্রাইপ',
  fleece: 'ফ্লিস',
  mesh: 'মেশ',
  custom: 'নিজের ডিজাইন',
}

const ALL_K: CamAction[] = ['K', 'K', 'K', 'K', 'K']

/** The user's 18-feeder sheet: 18 rows × 5 cam sets, exactly as in v2. */
const SHEET: CamAction[][] = [
  'MMKMM',
  'KMMMM',
  'KMMKK',
  'MMKMM',
  'MKMMM',
  'MKMKK',
  'MMMKM',
  'KMMMM',
  'KMKMK',
  'MMMKM',
  'MKMMM',
  'MKKMK',
  'MMMMK',
  'KMMMM',
  'KMKKM',
  'MMMMK',
  'MKMMM',
  'MKKKM',
].map((s) => s.split('') as CamAction[])

/**
 * The 3 yarns of the sheet, cycling feeder 1,2,3,1,2,3…
 * Count is stored with its unit: the poly+lycra yarn is sold in denier
 * (75D/36F), so it is kept as denier — never silently converted to Ne.
 * Its stitch length has no value on the original sheet, so the 2.9 mm
 * single-jersey default is used and is editable per feeder.
 */
interface SheetYarn {
  c: string
  l: string
  countValue: number
  countUnit: CountUnit
  stitchLengthMm: number
}

const SHEET_YARNS: SheetYarn[] = [
  { c: '#3b6fb6', l: '30/1 কটন · SL 1.95', countValue: 30, countUnit: 'Ne', stitchLengthMm: 1.95 },
  { c: '#d9822b', l: '75D/36F পলি+লাইক্রা', countValue: 75, countUnit: 'denier', stitchLengthMm: 2.9 },
  { c: '#2f9e6d', l: '20/1 কটন · SL 3.95', countValue: 20, countUnit: 'Ne', stitchLengthMm: 3.95 },
]

export const BASE_COLOR = '#3b6fb6'

interface PresetDef {
  F: number
  wales: number
  layout: string
  cyl: string
  dial: string
  mirror: boolean
  cams: CamAction[][]
  colors?: string[]
  labels?: string[]
  /** Per-feeder yarn (count + stitch length). If absent, DEFAULT_YARN is used. */
  yarns?: SheetYarn[]
}

const PRESETS: Record<Exclude<PresetKey, 'custom'>, PresetDef> = {
  sheet: {
    F: 18,
    wales: 36,
    layout: 'CD',
    cyl: '123',
    dial: '12',
    mirror: true,
    cams: SHEET,
    colors: SHEET.map((_, i) => SHEET_YARNS[i % 3].c),
    labels: SHEET.map((_, i) => SHEET_YARNS[i % 3].l),
    yarns: SHEET.map((_, i) => SHEET_YARNS[i % 3]),
  },
  rib11: {
    F: 4, wales: 24, layout: 'CD', cyl: '1', dial: '1', mirror: false,
    cams: [ALL_K, ALL_K, ALL_K, ALL_K],
  },
  rib22: {
    F: 4, wales: 24, layout: 'CCDD', cyl: '1', dial: '1', mirror: false,
    cams: [ALL_K, ALL_K, ALL_K, ALL_K],
  },
  interlock: {
    F: 2, wales: 24, layout: 'B', cyl: '12', dial: '12', mirror: false,
    cams: [
      ['K', 'M', 'K', 'M', 'M'],
      ['M', 'K', 'M', 'K', 'M'],
    ],
  },
  pique: {
    F: 4, wales: 24, layout: 'CD', cyl: '12', dial: '1', mirror: false,
    cams: [
      ['K', 'K', 'K', 'T', 'M'],
      ['K', 'K', 'K', 'M', 'M'],
      ['K', 'K', 'T', 'K', 'M'],
      ['K', 'K', 'M', 'K', 'M'],
    ],
  },
  waffle: {
    F: 4, wales: 24, layout: 'CD', cyl: '12', dial: '12', mirror: false,
    cams: [
      ['K', 'T', 'K', 'T', 'M'],
      ['K', 'T', 'K', 'T', 'M'],
      ['T', 'K', 'T', 'K', 'M'],
      ['T', 'K', 'T', 'K', 'M'],
    ],
  },
  tuck: {
    F: 4, wales: 24, layout: 'CD', cyl: '1', dial: '12', mirror: false,
    cams: [
      ['K', 'K', 'K', 'M', 'M'],
      ['K', 'T', 'K', 'M', 'M'],
      ['K', 'K', 'K', 'M', 'M'],
      ['T', 'K', 'K', 'M', 'M'],
    ],
  },
  cardigan: {
    F: 2, wales: 24, layout: 'CD', cyl: '1', dial: '1', mirror: false,
    cams: [
      ['T', 'M', 'K', 'M', 'M'],
      ['K', 'M', 'T', 'M', 'M'],
    ],
  },
  // --- Batch 2: standard structures (own textile references, not TexCalc) ---
  /** Plain single jersey: cylinder only, every needle knits every feeder. */
  singleJersey: {
    F: 4, wales: 24, layout: 'C', cyl: '1', dial: '1', mirror: false,
    cams: [
      ['M', 'M', 'K', 'M', 'M'],
      ['M', 'M', 'K', 'M', 'M'],
      ['M', 'M', 'K', 'M', 'M'],
      ['M', 'M', 'K', 'M', 'M'],
    ],
  },
  /**
   * Milano rib (double jersey): a rib course (all needles, both beds)
   * alternates with an interlock course (opposite butts on the two beds),
   * 2-course repeat over 4 feeders. Classic Milano per knitting-technology
   * references: rib course + interlock course = fine face rib, smooth back.
   */
  doubleJersey: {
    F: 4, wales: 24, layout: 'CD', cyl: '12', dial: '12', mirror: false,
    cams: [
      ['K', 'K', 'K', 'K', 'M'],
      ['K', 'M', 'M', 'K', 'M'],
      ['K', 'K', 'K', 'K', 'M'],
      ['M', 'K', 'K', 'M', 'M'],
    ],
  },
  /**
   * Basic 2-colour single-jersey jacquard: cylinder butts 1/2 alternate;
   * each feeder knits one butt in its own colour and misses the other.
   */
  jacquard: {
    F: 4, wales: 24, layout: 'C', cyl: '12', dial: '1', mirror: false,
    cams: [
      ['M', 'M', 'K', 'M', 'M'],
      ['M', 'M', 'M', 'K', 'M'],
      ['M', 'M', 'K', 'M', 'M'],
      ['M', 'M', 'M', 'K', 'M'],
    ],
    colors: ['#3b6fb6', '#d9822b', '#3b6fb6', '#d9822b'],
    labels: ['30/1 কটন · নীল', '30/1 কটন · কমলা', '30/1 কটন · নীল', '30/1 কটন · কমলা'],
    yarns: [
      { c: '#3b6fb6', l: '30/1 কটন · নীল', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
      { c: '#d9822b', l: '30/1 কটন · কমলা', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
      { c: '#3b6fb6', l: '30/1 কটন · নীল', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
      { c: '#d9822b', l: '30/1 কটন · কমলা', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
    ],
  },
  /**
   * Feeder stripe: same all-knit single-jersey cam, colour changes by
   * feeder — 3 courses blue, 3 courses orange (stripe width = feeders
   * per colour).
   */
  feederStripe: {
    F: 6, wales: 24, layout: 'C', cyl: '1', dial: '1', mirror: false,
    cams: [
      ['M', 'M', 'K', 'M', 'M'],
      ['M', 'M', 'K', 'M', 'M'],
      ['M', 'M', 'K', 'M', 'M'],
      ['M', 'M', 'K', 'M', 'M'],
      ['M', 'M', 'K', 'M', 'M'],
      ['M', 'M', 'K', 'M', 'M'],
    ],
    colors: ['#3b6fb6', '#3b6fb6', '#3b6fb6', '#d9822b', '#d9822b', '#d9822b'],
    labels: [
      '30/1 কটন · নীল', '30/1 কটন · নীল', '30/1 কটন · নীল',
      '30/1 কটন · কমলা', '30/1 কটন · কমলা', '30/1 কটন · কমলা',
    ],
    yarns: [
      { c: '#3b6fb6', l: '30/1 কটন · নীল', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
      { c: '#3b6fb6', l: '30/1 কটন · নীল', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
      { c: '#3b6fb6', l: '30/1 কটন · নীল', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
      { c: '#d9822b', l: '30/1 কটন · কমলা', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
      { c: '#d9822b', l: '30/1 কটন · কমলা', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
      { c: '#d9822b', l: '30/1 কটন · কমলা', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
    ],
  },
  /**
   * 3-thread fleece (simplified 2-feeder repeat): ground yarn knits all
   * needles; fleece yarn tucks on butt-2 needles only and floats behind
   * the rest, to be brushed into a soft back.
   */
  fleece: {
    F: 4, wales: 24, layout: 'C', cyl: '12', dial: '1', mirror: false,
    cams: [
      ['M', 'M', 'K', 'K', 'M'],
      ['M', 'M', 'M', 'T', 'M'],
      ['M', 'M', 'K', 'K', 'M'],
      ['M', 'M', 'M', 'T', 'M'],
    ],
    colors: ['#3b6fb6', '#8a8f98', '#3b6fb6', '#8a8f98'],
    labels: ['30/1 কটন · গ্রাউন্ড', '20/1 কটন · ফ্লিস', '30/1 কটন · গ্রাউন্ড', '20/1 কটন · ফ্লিস'],
    yarns: [
      { c: '#3b6fb6', l: '30/1 কটন · গ্রাউন্ড', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
      { c: '#8a8f98', l: '20/1 কটন · ফ্লিস', countValue: 20, countUnit: 'Ne', stitchLengthMm: 3.2 },
      { c: '#3b6fb6', l: '30/1 কটন · গ্রাউন্ড', countValue: 30, countUnit: 'Ne', stitchLengthMm: 2.9 },
      { c: '#8a8f98', l: '20/1 কটন · ফ্লিস', countValue: 20, countUnit: 'Ne', stitchLengthMm: 3.2 },
    ],
  },
  /**
   * Open mesh: cylinder butts 1/2/3 — each feeder knits one butt and
   * misses the other two, so every needle knits 1 course in 3 and the
   * missed courses leave open holes.
   */
  mesh: {
    F: 4, wales: 24, layout: 'C', cyl: '123', dial: '1', mirror: false,
    cams: [
      ['M', 'M', 'K', 'M', 'M'],
      ['M', 'M', 'M', 'K', 'M'],
      ['M', 'M', 'M', 'M', 'K'],
      ['M', 'M', 'K', 'M', 'M'],
    ],
    colors: ['#2f9e6d', '#2f9e6d', '#2f9e6d', '#2f9e6d'],
    labels: ['40/1 কটন · SL 2.7', '40/1 কটন · SL 2.7', '40/1 কটন · SL 2.7', '40/1 কটন · SL 2.7'],
    yarns: [
      { c: '#2f9e6d', l: '40/1 কটন · SL 2.7', countValue: 40, countUnit: 'Ne', stitchLengthMm: 2.7 },
      { c: '#2f9e6d', l: '40/1 কটন · SL 2.7', countValue: 40, countUnit: 'Ne', stitchLengthMm: 2.7 },
      { c: '#2f9e6d', l: '40/1 কটন · SL 2.7', countValue: 40, countUnit: 'Ne', stitchLengthMm: 2.7 },
      { c: '#2f9e6d', l: '40/1 কটন · SL 2.7', countValue: 40, countUnit: 'Ne', stitchLengthMm: 2.7 },
    ],
  },
}

export interface DesignState {
  preset: PresetKey
  F: number
  rounds: number
  wales: number
  layout: string
  cylButt: string
  dialButt: string
  mirror: boolean
  cams: Cam[]
}

/**
 * Build a fresh DesignState from a preset — port of loadPreset().
 * rounds = max(2, round(28 / F)), same as v2.
 * An unknown key (only reachable via a cast / corrupt data) falls back to
 * the sheet default instead of throwing on PRESETS[name].F.
 */
export function presetDesign(name: Exclude<PresetKey, 'custom'>): DesignState {
  const p = PRESETS[name]
  if (!p) return defaultDesign()
  return {
    preset: name,
    F: p.F,
    rounds: Math.max(2, Math.round(28 / p.F)),
    wales: p.wales,
    layout: p.layout,
    cylButt: p.cyl,
    dialButt: p.dial,
    mirror: p.mirror,
    cams: p.cams.map((c, i) => {
      const yarn =
        p.yarns && p.yarns[i] ? p.yarns[i] : DEFAULT_YARN
      return {
        d1: c[0],
        d2: c[1],
        c1: c[2],
        c2: c[3],
        c3: c[4],
        color: p.colors ? p.colors[i] : BASE_COLOR,
        label: p.labels ? p.labels[i] : '',
        countValue: yarn.countValue,
        countUnit: yarn.countUnit,
        stitchLengthMm: yarn.stitchLengthMm,
      }
    }),
  }
}

export function defaultDesign(): DesignState {
  return presetDesign('sheet')
}

export interface PresetInfo {
  t: string
  what: string
  how: string
  look: string
  use: string
  note?: string
}

export const INFO: Record<PresetKey, PresetInfo> = {
  sheet: {
    t: 'আপনার শিট: ১৮ ফিডার স্ট্রেচ রিব',
    what: '38×18 মেশিন। সিলিন্ডারে ৩ ট্র্যাক (বাট ১,২,৩) এবং ডায়ালে ২ ট্র্যাক (বাট ১,২)। ৩ ফিডারের ইয়ার্ন-রিপিট ৬ বার চলে।',
    how: 'প্রতিটি সুই সেট ১৮ ফিডারে মাত্র ৬ বার নিট করে, বাকি সময় মিস। পলি+লাইক্রা ফিডারে শুধু ডায়াল নিট করে।',
    look: 'সামনের দিকে শুধু কটন লুপ দেখা যায়, লাইক্রা পেছনে ডায়ালে থেকে স্ট্রেচ জোগায়।',
    use: '৩৮০ GSM স্ট্রেচ রিব, ৮৯% কটন, ৮% পলিয়েস্টার, ৩% ইলাস্টেন।',
    note: 'ডায়ালে ∨ কে নিট ধরে হিসাব করা হয়েছে (শিটের নোটেশন অনুযায়ী)।',
  },
  rib11: {
    t: '1×1 রিব (Plain Rib)',
    what: 'সিলিন্ডার ও ডায়াল পালা করে বসে। প্রতি ফিডারে সব সুই নিট।',
    how: 'কোনো টাক বা মিস নেই।',
    look: 'সূক্ষ্ম খাড়া রিব লাইন, সর্বোচ্চ আড়াআড়ি স্থিতিস্থাপকতা।',
    use: 'কাফ, কলার, টি-শার্ট।',
  },
  rib22: {
    t: '2×2 রিব (Derby Rib)',
    what: 'সিলিন্ডারে ২টা, ডায়ালে ২টা সুই বিন্যাস (CCDD)।',
    how: 'সব সুই নিট করে।',
    look: 'মোটা স্পষ্ট রিব দাগ ও দ্রুত রিকভারি।',
    use: 'সোয়েটার বর্ডার, কাফ, ফিটেড ওয়্যার।',
  },
  interlock: {
    t: 'ইন্টারলক (Interlock)',
    what: 'সিলিন্ডার ও ডায়াল সুই মুখোমুখি (B)। বাট ১ ও ২ পালা করে বসে।',
    how: 'ফিডার ১ বাট-১ এবং ফিডার ২ বাট-২ নিট করায়।',
    look: 'উভয় পাশ সমান মসৃণ ও ডবল-নিট ঘন।',
    use: 'উন্নত টি-শার্ট, আন্ডারগার্মেন্টস।',
  },
  pique: {
    t: 'পিকে (Single Piqué)',
    what: 'রিব বিন্যাসে বাট ১,২ সিলিন্ডারে টাক ও মিস প্যাটার্ন।',
    how: '৪ ফিডারে টাক ও মিস চক্রাকারে চলে।',
    look: 'মৌচাক বা ডায়মন্ড টেক্সচার।',
    use: 'পোলো শার্ট, স্পোর্টস ফ্যাব্রিক।',
  },
  waffle: {
    t: 'ওয়াফল (Waffle Fabric)',
    what: 'উভয় বেডে বাট ১,২ এক সেট নিট করলে অন্য সেট টাক করে।',
    how: '৪ ফিডারের সেল গঠন।',
    look: 'দ্বিমুখী চেকার্ড স্কয়ার গ্রিড টেক্সচার।',
    use: 'থার্মাল ও উইন্টার ওয়্যার।',
  },
  tuck: {
    t: 'টাক ডিজাইন (Tuck Rib)',
    what: '1×1 রিবে ডায়ালে টাক অল্টারনেশন।',
    how: 'লুপ জমিয়ে টেক্সচার তৈরি।',
    look: 'পেছনে ড্রপ ডট টেক্সচার।',
    use: 'ডিজাইনার টি-শার্ট।',
  },
  cardigan: {
    t: 'ফুল কার্ডিগান (Full Cardigan)',
    what: 'প্রতিটি সুই এক কোর্সে নিট, পরের কোর্সে টাক।',
    how: 'ডবল কোর্স সমন্বয়।',
    look: 'মোটা, ফ্লাফি ও উষ্ণ টেক্সচার।',
    use: 'ভারী সোয়েটার, কার্ডিগান।',
  },
  singleJersey: {
    t: 'সিঙ্গেল জার্সি (Single Jersey)',
    what: 'শুধু সিলিন্ডার সুই — এক বেডের সবচেয়ে সাধারণ বুনন। প্রতিটি ফিডারে সব সুই নিট করে, ডায়াল বসে থাকে।',
    how: 'সব ক্যাম নিট (∧)। ডায়াল ক্যাম মিস (—) কারণ ডায়াল সুই নেই।',
    look: 'সামনে মসৃণ V-লুপ, পেছনে উল্টো লুপ; কাটা প্রান্ত গুটিয়ে যায়।',
    use: 'টি-শার্ট, ড্রেস, আন্ডারগার্মেন্টস।',
    note: 'সিঙ্গেল জার্সির প্রান্ত কার্ল করে — হেম বা রিব বর্ডার ছাড়া ব্যবহার করবেন না।',
  },
  doubleJersey: {
    t: 'ডবল জার্সি · মিলানো রিব (Milano Rib)',
    what: 'সিলিন্ডার ও ডায়াল দুই বেডেই ১×১ রিব — এক কোর্সে সব সুই নিট, পরের কোর্সে বাট পাল্টে ইন্টারলক-ধরনের কোর্স।',
    how: '৪ ফিডারের রিপিট: রিব কোর্স (সব নিট) ও ইন্টারলক কোর্স (উল্টো বাটে নিট) পালা করে চলে।',
    look: 'সামনে সূক্ষ্ম রিব, পেছনে মসৃণ; দুই পাশেই পরা যায়।',
    use: 'পোলো শার্ট, ড্রেস, ডবল-ফেস ফেব্রিক।',
  },
  jacquard: {
    t: 'জ্যাকার্ড (Basic Jacquard)',
    what: 'সিলিন্ডারে ২ বাট (১,২) — প্রতি ফিডার এক রঙের সুতা দিয়ে এক বাটের সুই নিট করে, অন্য বাট মিস করে।',
    how: 'নীল ফিডার বাট-১, কমলা ফিডার বাট-২ নিট করে — ২ রঙের প্যাটার্ন তৈরি হয়।',
    look: 'সামনে দুই রঙের ডট প্যাটার্ন, পেছনে ভাসা সুতা (ফ্লোট)।',
    use: 'ডিজাইনার টি-শার্ট, সোয়েটার, লোগো প্যাটার্ন।',
    note: 'ফ্লোট বেশি লম্বা হলে আটকে যেতে পারে — বাট প্যাটার্ন ছোট রাখুন।',
  },
  feederStripe: {
    t: 'ফিডার স্ট্রাইপ (Feeder Stripe)',
    what: 'একই ক্যাম, শুধু ফিডারের সুতার রং বদলে আড়াআড়ি ডোরা। ৩ কোর্স নীল, ৩ কোর্স কমলা।',
    how: 'ফিডার ১–৩ নীল সুতা, ফিডার ৪–৬ কমলা সুতা — সব সুই নিট করে।',
    look: 'সমান্তরাল ডোরা; ডোরার চওড়া = এক রঙের ফিডার সংখ্যা।',
    use: 'স্ট্রাইপ টি-শার্ট, বাচ্চাদের পোশাক, স্পোর্টসওয়্যার।',
  },
  fleece: {
    t: 'ফ্লিস (Fleece / Brushed Jersey)',
    what: 'সিঙ্গেল জার্সির ওপর ফ্লিস সুতা টাক হয়ে পেছনে লুপ তোলে — ২ ফিডারের রিপিট।',
    how: 'ফিডার ১ (৩০/১ কটন) সব সুই নিট করে, ফিডার ২ (২০/১ কটন) বাট-২ সুইয়ে টাক করে।',
    look: 'সামনে মসৃণ জার্সি, পেছনে নরম ব্রাশ করা লুপ।',
    use: 'হুডি, সোয়েটশার্ট, শীতের পোশাক।',
    note: 'ব্রাশ করার পর পেছনের লুপ ফুলে নরম হয় — GSM বাড়ে।',
  },
  mesh: {
    t: 'মেশ (Mesh / Eyelet)',
    what: 'সিলিন্ডারে ৩ বাট (১,২,৩) — প্রতি ফিডারে এক বাটের সুই নিট করে, বাকি দুই বাট মিস করে।',
    how: 'প্রতিটি সুই ৩ কোর্সে ১ বার নিট করে — ফাঁকা জায়গায় ছিদ্র তৈরি হয়।',
    look: 'খোলা জালি টেক্সচার, হাওয়া চলাচল করে।',
    use: 'স্পোর্টস জার্সি, জুতার আপার, মশারি কাপড়।',
    note: 'ছিদ্র বড় করতে মিসের সংখ্যা বাড়ান — তবে ফেব্রিক দুর্বল হয়।',
  },
  custom: {
    t: 'কাস্টম ডিজাইন',
    what: 'আপনার নিজস্ব প্যারামিটারে ক্যাম ও সুই সেটআপ।',
    how: 'ক্যামের ঘরে চাপ দিলে ∧, ∨, — পরিবর্তন হবে।',
    look: 'ডান পাশের ক্যানভাসে রিয়েল-টাইমে আউটপুট দেখুন।',
    use: '',
  },
}
