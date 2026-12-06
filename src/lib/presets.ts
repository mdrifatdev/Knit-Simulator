// Presets + design-guide text ported verbatim from v2 js/app.js
// (PRESETS, SHEET, SY, INFO). Cam rows are [d1, d2, c1, c2, c3].

import type { Cam, CamAction } from './knit'

export type PresetKey =
  | 'sheet'
  | 'rib11'
  | 'rib22'
  | 'interlock'
  | 'pique'
  | 'waffle'
  | 'tuck'
  | 'cardigan'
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

/** The 3 yarns of the sheet, cycling feeder 1,2,3,1,2,3… */
const SHEET_YARNS = [
  { c: '#3b6fb6', l: '30/1 কটন · SL 1.95' },
  { c: '#d9822b', l: '75D/36F পলি+লাইক্রা' },
  { c: '#2f9e6d', l: '20/1 কটন · SL 3.95' },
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
 */
export function presetDesign(name: Exclude<PresetKey, 'custom'>): DesignState {
  const p = PRESETS[name]
  return {
    preset: name,
    F: p.F,
    rounds: Math.max(2, Math.round(28 / p.F)),
    wales: p.wales,
    layout: p.layout,
    cylButt: p.cyl,
    dialButt: p.dial,
    mirror: p.mirror,
    cams: p.cams.map((c, i) => ({
      d1: c[0],
      d2: c[1],
      c1: c[2],
      c2: c[3],
      c3: c[4],
      color: p.colors ? p.colors[i] : BASE_COLOR,
      label: p.labels ? p.labels[i] : '',
    })),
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
  custom: {
    t: 'কাস্টম ডিজাইন',
    what: 'আপনার নিজস্ব প্যারামিটারে ক্যাম ও সুই সেটআপ।',
    how: 'ক্যামের ঘরে চাপ দিলে ∧, ∨, — পরিবর্তন হবে।',
    look: 'ডান পাশের ক্যানভাসে রিয়েল-টাইমে আউটপুট দেখুন।',
    use: '',
  },
}
