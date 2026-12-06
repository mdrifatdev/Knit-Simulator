import type { PresetKey } from '../lib/presets'
import { INFO } from '../lib/presets'

export default function DesignGuide({ preset }: { preset: PresetKey }) {
  const info = INFO[preset]
  return (
    <section className="rounded-2xl border border-outline bg-white p-3 shadow-sm sm:p-4 dark:border-ink-outline dark:bg-ink-surface">
      <h2 className="mb-2 flex items-center gap-2 text-base font-bold">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-paper-container text-xs dark:bg-ink-high">
          ℹ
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
