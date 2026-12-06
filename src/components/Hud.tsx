import type { HudStats } from '../lib/knit'
import { ZapIcon } from './icons'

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
      <span className="w-14 shrink-0 text-onsurface-variant sm:w-16 dark:text-ink-variant">{label}</span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper-container dark:bg-ink-high">
        <div className={`h-full rounded-full ${cls}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right font-semibold tabular-nums">{pct}%</span>
    </div>
  )
}

export default function Hud({ totalCourses, wales, repeat, stats, typeText }: Props) {
  return (
    <section className="rounded-2xl border border-outline bg-white p-3 shadow-sm sm:p-4 dark:border-ink-outline dark:bg-ink-surface">
      <h2 className="mb-3 flex items-center gap-2 text-base font-bold tracking-tight">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cobalt text-white dark:bg-cobalt-bright">
          <ZapIcon size={14} />
        </span>
        লাইভ টেক্সটাইল HUD
      </h2>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="min-w-0 rounded-xl bg-paper-low p-2 dark:bg-ink-low">
          <div className="truncate text-lg font-bold tabular-nums tracking-tight sm:text-xl">{totalCourses}</div>
          <div className="text-[11px] text-onsurface-variant dark:text-ink-variant">মোট কোর্স</div>
        </div>
        <div className="min-w-0 rounded-xl bg-paper-low p-2 dark:bg-ink-low">
          <div className="truncate text-lg font-bold tabular-nums tracking-tight sm:text-xl">{wales}</div>
          <div className="text-[11px] text-onsurface-variant dark:text-ink-variant">ওয়েল সুই</div>
        </div>
        <div className="min-w-0 rounded-xl bg-paper-low p-2 dark:bg-ink-low">
          <div className="truncate text-lg font-bold tabular-nums tracking-tight sm:text-xl">{repeat}</div>
          <div className="text-[11px] text-onsurface-variant dark:text-ink-variant">রিপিট সাইজ</div>
        </div>
      </div>
      <p className="mb-2 text-xs text-onsurface-variant dark:text-ink-variant">
        টাইপ: <b className="text-onsurface dark:text-ink-text">{typeText}</b>
      </p>
      <div className="space-y-2">
        <Bar label="নিট (∧)" pct={stats.pctK} cls="bg-cobalt dark:bg-cobalt-bright" />
        <Bar label="টাক (∨)" pct={stats.pctT} cls="bg-amber-500" />
        <Bar label="মিস (—)" pct={stats.pctM} cls="bg-paper-highest dark:bg-ink-highest" />
      </div>
    </section>
  )
}
