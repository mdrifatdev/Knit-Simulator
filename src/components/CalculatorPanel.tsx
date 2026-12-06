// Calculator panel — GSM, yarn consumption, production, stitch length,
// CPI/WPI, cover factor. Formulas live in lib/calc.ts with their published
// references; every result below shows the formula it was computed with.
// Per-feeder yarn (count + stitch length) comes from the Cam Matrix —
// never a single global count.

import { useMemo, useState } from 'react'
import type { DesignState } from '../lib/presets'
import {
  CALC_DEFAULTS,
  calcKnit,
  estimateCpiWpi,
} from '../lib/calc'
import { AlertIcon } from './icons'

interface Props {
  design: DesignState
  totalCourses: number
}

function num(s: string, fallback: number): number {
  const v = parseFloat(s)
  return Number.isFinite(v) && v > 0 ? v : fallback
}

/**
 * calcKnit's invalidReason is an English identifier ("invalid CPI",
 * "feeder 2: invalid stitch length", …) — render it in Bangla so the
 * panel's invalid banner names the bad input in the user's language.
 * Unknown reasons fall through verbatim so nothing is ever hidden.
 */
function reasonText(reason: string): string {
  if (reason === 'no feeders') return 'কোনো ফিডার নেই'
  if (reason === 'invalid design size') return 'ডিজাইনের আকার সঠিক নয়'
  if (reason === 'invalid wastage') return 'ওয়েস্টেজ সঠিক নয়'
  const feeder = reason.match(/^feeder (\d+): invalid (yarn count|stitch length)$/)
  if (feeder) {
    return `ফিডার ${feeder[1]}: ${
      feeder[2] === 'yarn count' ? 'সুতার কাউন্ট সঠিক নয়' : 'স্টিচ লেংথ সঠিক নয়'
    }`
  }
  const scalar = reason.match(/^invalid (.+)$/)
  if (scalar) {
    const names: Record<string, string> = {
      CPI: 'CPI',
      WPI: 'WPI',
      'machine diameter': 'মেশিন ডায়া',
      gauge: 'গেজ',
      RPM: 'RPM',
      'machine feeders': 'মেশিন ফিডার',
      efficiency: 'এফিশিয়েন্সি',
      'shift hours': 'শিফট',
    }
    const name = names[scalar[1]] ?? scalar[1]
    return `${name} সঠিক নয়`
  }
  return reason
}

function fmt(n: number, digits = 1): string {
  return n.toLocaleString('en-US', {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  })
}

function NumInput({
  label,
  unit,
  value,
  onChange,
  step,
}: {
  label: string
  unit: string
  value: string
  onChange: (v: string) => void
  step?: string
}) {
  return (
    <label className="min-w-0 flex-1">
      <span className="mb-1 block truncate text-[11px] font-semibold text-onsurface-variant dark:text-ink-variant">
        {label}
      </span>
      <span className="flex items-center gap-1 rounded-lg border border-outline bg-white px-2 py-1 focus-within:border-cobalt focus-within:ring-2 focus-within:ring-cobalt/20 dark:border-ink-outline dark:bg-ink-container dark:focus-within:border-cobalt-bright">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={step ?? '1'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          className="h-9 w-full min-w-0 bg-transparent text-sm font-bold tabular-nums outline-none"
        />
        <span className="shrink-0 text-[11px] text-onsurface-variant dark:text-ink-variant">
          {unit}
        </span>
      </span>
    </label>
  )
}

function Result({
  label,
  value,
  unit,
  formula,
}: {
  label: string
  value: string
  unit: string
  formula: string
}) {
  return (
    <div className="rounded-xl bg-paper-low px-3 py-2 dark:bg-ink-low">
      <div className="text-[11px] font-semibold text-onsurface-variant dark:text-ink-variant">
        {label}
      </div>
      <div className="text-lg font-bold leading-tight tabular-nums tracking-tight">
        {value}{' '}
        <span className="text-xs font-semibold text-onsurface-variant dark:text-ink-variant">
          {unit}
        </span>
      </div>
      <div className="text-[11px] leading-snug text-onsurface-variant dark:text-ink-variant">
        {formula}
      </div>
    </div>
  )
}

export default function CalculatorPanel({ design, totalCourses }: Props) {
  const [diameter, setDiameter] = useState(String(CALC_DEFAULTS.diameterIn))
  const [gauge, setGauge] = useState(String(CALC_DEFAULTS.gauge))
  const [rpm, setRpm] = useState('25')
  const [machineFeedersOverride, setMachineFeedersOverride] = useState<string | null>(null)
  const [efficiency, setEfficiency] = useState(String(CALC_DEFAULTS.efficiencyPct))
  const [shiftHours, setShiftHours] = useState(String(CALC_DEFAULTS.shiftHours))
  const [wastage, setWastage] = useState(String(CALC_DEFAULTS.wastagePct))
  // null = follow the gauge estimate; a string = the user's own value.
  const [cpiOverride, setCpiOverride] = useState<string | null>(null)
  const [wpiOverride, setWpiOverride] = useState<string | null>(null)

  const gaugeNum = num(gauge, CALC_DEFAULTS.gauge)
  const est = useMemo(() => estimateCpiWpi(gaugeNum), [gaugeNum])
  const cpi = cpiOverride ?? String(est.cpi)
  const wpi = wpiOverride ?? String(est.wpi)
  const machineFeeders = machineFeedersOverride ?? String(design.F)

  const result = useMemo(
    () =>
      calcKnit({
        cams: design.cams,
        cpi: num(cpi, est.cpi),
        wpi: num(wpi, est.wpi),
        diameterIn: num(diameter, CALC_DEFAULTS.diameterIn),
        gauge: gaugeNum,
        rpm: num(rpm, 25),
        machineFeeders: num(machineFeeders, design.F),
        efficiencyPct: num(efficiency, CALC_DEFAULTS.efficiencyPct),
        shiftHours: num(shiftHours, CALC_DEFAULTS.shiftHours),
        wastagePct: num(wastage, CALC_DEFAULTS.wastagePct),
        totalCourses,
        wales: design.wales,
      }),
    [
      design.cams,
      design.F,
      design.wales,
      cpi,
      wpi,
      est,
      diameter,
      gaugeNum,
      rpm,
      machineFeeders,
      efficiency,
      shiftHours,
      wastage,
      totalCourses,
    ],
  )

  const isRib = design.layout.includes('D') || design.layout.includes('B')

  return (
    <section className="rounded-2xl border border-outline bg-white p-3 shadow-sm sm:p-4 dark:border-ink-outline dark:bg-ink-surface">
      <h2 className="mb-1 flex items-center gap-2 text-base font-bold tracking-tight">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cobalt text-xs text-white dark:bg-cobalt-bright">৪</span>
        <span className="truncate">ক্যালকুলেটর — GSM, সুতা ও প্রোডাকশন</span>
      </h2>
      <p className="mb-3 text-xs text-onsurface-variant dark:text-ink-variant">
        ডিজাইন: <b>{totalCourses} কোর্স × {design.wales} ওয়েল</b> · {design.F} ফিডার ·
        প্রতি ফিডারের নিজের কাউন্ট ও স্টিচ লেংথ (ক্যাম ম্যাট্রিক্সে বদলান) হিসেবে ধরা হয়।
      </p>

      {/* Machine + density inputs */}
      <div className="mb-2 flex flex-wrap gap-2">
        <NumInput label="মেশিন ডায়া" unit="ইঞ্চি" value={diameter} onChange={setDiameter} />
        <NumInput label="গেজ" unit="GG" value={gauge} onChange={setGauge} />
        <NumInput label="RPM" unit="rev/min" value={rpm} onChange={setRpm} />
        <NumInput
          label="মেশিন ফিডার"
          unit="টি"
          value={machineFeeders}
          onChange={(v) => setMachineFeedersOverride(v)}
        />
      </div>
      <div className="mb-2 flex flex-wrap gap-2">
        <NumInput
          label="এফিশিয়েন্সি"
          unit="%"
          value={efficiency}
          onChange={setEfficiency}
        />
        <NumInput label="শিফট" unit="ঘণ্টা" value={shiftHours} onChange={setShiftHours} />
        <NumInput label="ওয়েস্টেজ" unit="%" value={wastage} onChange={setWastage} />
      </div>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <NumInput
          label="CPI (কোর্স/ইঞ্চি)"
          unit="/in"
          value={cpi}
          onChange={(v) => setCpiOverride(v)}
          step="0.1"
        />
        <NumInput
          label="WPI (ওয়েল/ইঞ্চি)"
          unit="/in"
          value={wpi}
          onChange={(v) => setWpiOverride(v)}
          step="0.1"
        />
        <button
          type="button"
          onClick={() => {
            setCpiOverride(null)
            setWpiOverride(null)
          }}
          title="গেজ থেকে অনুমান (WPI ≈ গেজ, CPI ≈ ১.৩ × WPI)"
          className="h-11 shrink-0 rounded-lg border border-outline px-3 text-xs font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
        >
          গেজ-অনুমানে ফেরত
        </button>
      </div>

      {/* Invalid inputs: calcKnit returns valid:false + invalidReason
          (all numbers finite 0) — never show those silent 0s. Name the
          bad input instead, and dash every result until it is fixed. */}
      {!result.valid ? (
        <div
          role="alert"
          className="mb-3 flex items-start gap-2 rounded-xl border border-[#d9a441] bg-[#fef3c7] px-3 py-2.5 text-sm text-[#92400e] dark:border-[#8a6d1b] dark:bg-[#2e230a] dark:text-[#fde68a]"
        >
          <AlertIcon size={16} className="mt-0.5 shrink-0" />
          <span>
            <b>হিসাব করা যায়নি — {reasonText(result.invalidReason ?? 'invalid input')}।</b>{' '}
            উপরের ইনপুটগুলো ঠিক করে আবার দেখুন।
          </span>
        </div>
      ) : null}

      {/* Results — each with its formula underneath */}
      <div className="grid grid-cols-2 gap-2">
        <Result
          label="GSM (ফেব্রিক ওজন)"
          value={result.valid ? fmt(result.gsm, 0) : '—'}
          unit="g/m²"
          formula="GSM = CPI × WPI × SL × tex × 0.00155"
        />
        <Result
          label="স্টিচ ডেনসিটি"
          value={result.valid ? fmt(result.stitchDensityPerCm2, 0) : '—'}
          unit="/cm²"
          formula="CPI × WPI ÷ 6.4516"
        />
        <Result
          label="গড় স্টিচ লেংথ"
          value={result.valid ? fmt(result.avgStitchLengthMm, 2) : '—'}
          unit="mm"
          formula="সব ফিডারের SL-এর গড়"
        />
        <Result
          label="কভার ফ্যাক্টর K"
          value={result.valid ? fmt(result.coverFactor, 2) : '—'}
          unit=""
          formula="K = √tex ÷ SL(mm) · জার্সি ১.৩–১.৬"
        />
        <Result
          label="সুতা / কেজি ফেব্রিক"
          value={result.valid ? fmt(result.yarnPerKgFabric, 2) : '—'}
          unit="kg/kg"
          formula={`১ + ওয়েস্টেজ ${num(wastage, CALC_DEFAULTS.wastagePct)}%`}
        />
        <Result
          label="এই ডিজাইনের সুতা"
          value={result.valid ? fmt(result.designYarnKg, 2) : '—'}
          unit={result.valid ? `kg (${fmt(result.designYarnM, 0)} m)` : 'kg'}
          formula={`${totalCourses} কোর্স × ${design.wales} ওয়েল`}
        />
        <Result
          label="প্রোডাকশন / ঘণ্টা"
          value={result.valid ? fmt(result.kgPerHour, 1) : '—'}
          unit="kg/h"
          formula="π·D·G·RPM·F·SL·tex·60·η ÷ 10⁹"
        />
        <Result
          label={`প্রোডাকশন / ${num(shiftHours, CALC_DEFAULTS.shiftHours)} ঘণ্টা শিফট`}
          value={result.valid ? fmt(result.kgPerShift, 0) : '—'}
          unit="kg"
          formula={`${fmt(result.kgPerHour, 1)} kg/h × ${num(shiftHours, CALC_DEFAULTS.shiftHours)} h · ${fmt(result.needles, 0)} সুই`}
        />
      </div>

      {/* Per-feeder yarn breakdown — hidden while invalid (no feeders) */}
      {result.valid ? (
      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-semibold text-cobalt dark:text-cobalt-soft">
          প্রতি ফিডারের সুতা দেখুন ({design.cams.length} ফিডার)
        </summary>
        <div className="mt-2 max-h-40 overflow-auto rounded-xl border border-outline dark:border-ink-outline">
          <table className="w-full border-collapse text-center text-xs">
            <thead className="sticky top-0 bg-paper-low dark:bg-ink-low">
              <tr>
                <th className="px-2 py-1.5">#</th>
                <th className="px-2 py-1.5 text-left">সুতা</th>
                <th className="px-2 py-1.5">tex</th>
                <th className="px-2 py-1.5">SL (mm)</th>
                <th className="px-2 py-1.5">অংশ</th>
              </tr>
            </thead>
            <tbody>
              {result.feeders.map((f) => (
                <tr key={f.index} className="odd:bg-white even:bg-paper-low dark:odd:bg-ink-surface dark:even:bg-ink-low/60">
                  <td className="px-2 py-1 font-semibold">{f.index + 1}</td>
                  <td className="px-2 py-1 text-left">{f.label}</td>
                  <td className="px-2 py-1">{fmt(f.tex, 1)}</td>
                  <td className="px-2 py-1">{fmt(f.stitchLengthMm, 2)}</td>
                  <td className="px-2 py-1">{fmt(f.sharePct, 1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      ) : null}

      <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-onsurface-variant dark:text-ink-variant">
        <AlertIcon size={13} className="mt-0.5 shrink-0" />
        <span>
        এগুলো স্ট্যান্ডার্ড লুপ-ফর্মুলার <b>অনুমান</b> (সিঙ্গেল জার্সি: প্রতি কোর্সে
        প্রতি ওয়েলে ১টি লুপ)।{isRib
          ? ' এই ডিজাইনে ডায়ালও আছে — রিব/ইন্টারলকে দুই বেডেই লুপ হয়, তাই আসল GSM এই অনুমানের প্রায় ২× হতে পারে।'
          : ''}{' '}
        CPI/WPI গেজ থেকে অনুমান করা — রিলাক্সড স্যাম্পলে মেপে বসালে হিসাব ল্যাব-মানের
        কাছাকাছি যাবে। সূত্র: Textile School GSM predictor ও Q22, Munden (1967)।
        </span>
      </p>
    </section>
  )
}
