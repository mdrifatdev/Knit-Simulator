import type { PresetKey } from '../lib/presets'
import { INFO } from '../lib/presets'
import { InfoIcon } from './icons'

export default function DesignGuide({ preset }: { preset: PresetKey }) {
  // Defensive: an unknown preset key must never crash the UI — the
  // custom/sheet entry is the safe fallback (parseDesign already coerces
  // at the boundary, this guards any other path that reaches here).
  const info = INFO[preset] ?? INFO.custom
  return (
    <section className="rounded-2xl border border-outline bg-white p-4 shadow-sm dark:border-ink-outline dark:bg-ink-surface">
      <h2 className="mb-2 flex items-center gap-2 text-base font-bold tracking-tight">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-paper-container text-onsurface-variant dark:bg-ink-high dark:text-ink-variant">
          <InfoIcon size={14} />
        </span>
        এই ফেব্রিক কীভাবে কাজ করে
      </h2>
      {/* Short plain-Bangla summary first (2–3 lines); details expandable. */}
      <p className="text-sm leading-relaxed text-onsurface-variant dark:text-ink-variant">
        <b className="text-onsurface dark:text-ink-text">{info.t}।</b> {info.what} {info.look}
      </p>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-semibold text-cobalt dark:text-cobalt-soft">
          আরও জানুন
        </summary>
        <div className="mt-2 space-y-2 text-sm text-onsurface-variant dark:text-ink-variant">
          <p>
            <b>কীভাবে:</b> {info.how}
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
