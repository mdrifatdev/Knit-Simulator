import type { PresetKey } from '../lib/presets'
import { INFO } from '../lib/presets'
import { InfoIcon } from './icons'

export default function DesignGuide({ preset }: { preset: PresetKey }) {
  // Defensive: an unknown preset key must never crash the UI — the
  // custom/sheet entry is the safe fallback (parseDesign already coerces
  // at the boundary, this guards any other path that reaches here).
  const info = INFO[preset] ?? INFO.custom
  return (
    <section className="rounded-2xl border border-outline bg-white p-3 shadow-sm sm:p-4 dark:border-ink-outline dark:bg-ink-surface">
      <h2 className="mb-2 flex items-center gap-2 text-base font-bold tracking-tight">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-paper-container text-onsurface-variant dark:bg-ink-high dark:text-ink-variant">
          <InfoIcon size={14} />
        </span>
        ডিজাইন গাইড
      </h2>
      <details open>
        <summary className="cursor-pointer text-sm font-semibold">{info.t}</summary>
        <div className="mt-2 space-y-2 text-sm text-onsurface-variant dark:text-ink-variant">
          <p>
            <b>কী:</b> {info.what}
          </p>
          <p>
            <b>কীভাবে:</b> {info.how}
          </p>
          <p>
            <b>দেখবেন:</b> {info.look}
          </p>
          {info.use ? (
            <p>
              <b>ব্যবহার:</b> {info.use}
            </p>
          ) : null}
          {info.note ? (
            <p className="rounded-lg bg-paper-low p-2 text-xs text-[#92400e] dark:bg-ink-low dark:text-[#fcd34d]">
              {info.note}
            </p>
          ) : null}
        </div>
      </details>
    </section>
  )
}
