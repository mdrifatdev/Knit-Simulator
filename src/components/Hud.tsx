import type { HudStats } from '../lib/knit'

interface Props {
  totalCourses: number
  wales: number
  repeat: string
  stats: HudStats
  typeText: string
}

function Bar({ label, pct, cls }: { label: string; pct: number; cls: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-16 shrink-0 text-slate-500 dark:text-slate-400">{label}</span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div className={`h-full rounded-full ${cls}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-9 shrink-0 text-right font-semibold">{pct}%</span>
    </div>
  )
}

export default function Hud({ totalCourses, wales, repeat, stats, typeText }: Props) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-fuchsia-500 text-xs text-white">
          ⚡
        </span>
        লাইভ টেক্সটাইল HUD
      </h2>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
          <div className="text-xl font-bold">{totalCourses}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">মোট কোর্স</div>
        </div>
        <div className="rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
          <div className="text-xl font-bold">{wales}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">ওয়েল সুই</div>
        </div>
        <div className="rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
          <div className="text-xl font-bold">{repeat}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">রিপিট সাইজ</div>
        </div>
      </div>
      <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
        টাইপ: <b className="text-slate-700 dark:text-slate-200">{typeText}</b>
      </p>
      <div className="space-y-2">
        <Bar label="নিট (∧)" pct={stats.pctK} cls="bg-indigo-600" />
        <Bar label="টাক (∨)" pct={stats.pctT} cls="bg-amber-500" />
        <Bar label="মিস (—)" pct={stats.pctM} cls="bg-slate-400" />
      </div>
    </section>
  )
}
