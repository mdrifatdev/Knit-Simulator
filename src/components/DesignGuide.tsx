import type { PresetKey } from '../lib/presets'
import { INFO } from '../lib/presets'

export default function DesignGuide({ preset }: { preset: PresetKey }) {
  const info = INFO[preset]
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-2 flex items-center gap-2 text-base font-bold">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-xs dark:bg-slate-700">
          ℹ
        </span>
        ডিজাইন গাইড
      </h2>
      <details open>
        <summary className="cursor-pointer text-sm font-semibold">{info.t}</summary>
        <div className="mt-2 space-y-2 text-sm text-slate-600 dark:text-slate-300">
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
            <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
              {info.note}
            </p>
          ) : null}
        </div>
      </details>
    </section>
  )
}
