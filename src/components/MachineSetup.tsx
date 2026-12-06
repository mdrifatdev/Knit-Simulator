import { useState } from 'react'
import type { DesignState, PresetKey } from '../lib/presets'
import { PRESET_LABELS } from '../lib/presets'
import { clamp, sanitize } from '../lib/knit'
import { ChevronIcon } from './icons'

interface Props {
  design: DesignState
  onPreset: (key: PresetKey) => void
  onChange: (patch: Partial<DesignState>, markCustom?: boolean) => void
  onFeeders: (n: number) => void
}

function Stepper({
  label,
  hint,
  value,
  onMinus,
  onPlus,
}: {
  label: string
  hint: string
  value: number
  onMinus: () => void
  onPlus: () => void
}) {
  return (
    <div className="min-w-0 flex-1">
      <label className="mb-1 block truncate text-xs font-semibold text-onsurface-variant dark:text-ink-variant">
        {label}
      </label>
      <div className="flex items-center justify-between rounded-lg border border-outline bg-white px-1 py-1 dark:border-ink-outline dark:bg-ink-container">
        <button
          type="button"
          onClick={onMinus}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-lg leading-none hover:bg-paper-low focus-visible:outline-2 focus-visible:outline-cobalt sm:h-9 sm:w-9 dark:hover:bg-ink-high"
          aria-label={`${label} কমান`}
        >
          −
        </button>
        <span className="min-w-0 text-sm font-bold tabular-nums">{value}</span>
        <button
          type="button"
          onClick={onPlus}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-lg leading-none hover:bg-paper-low focus-visible:outline-2 focus-visible:outline-cobalt sm:h-9 sm:w-9 dark:hover:bg-ink-high"
          aria-label={`${label} বাড়ান`}
        >
          +
        </button>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-onsurface-variant dark:text-ink-variant">
        {hint}
      </p>
    </div>
  )
}

export default function MachineSetup({ design, onPreset, onChange, onFeeders }: Props) {
  // Machine details are advanced: collapsed on mobile, open on desktop.
  const [detailsOpen, setDetailsOpen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 1280,
  )
  return (
    <section
      id="step-1"
      className="scroll-mt-32 rounded-2xl border border-outline bg-white p-4 shadow-sm dark:border-ink-outline dark:bg-ink-surface"
    >
      <h2 className="mb-1 flex items-center gap-2 text-base font-bold tracking-tight">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cobalt text-xs text-white dark:bg-cobalt-bright">১</span>
        ফেব্রিক বাছুন
      </h2>
      <p className="mb-3 text-sm text-onsurface-variant dark:text-ink-variant">
        তৈরি ফেব্রিক থেকে একটা বাছুন — বাকিটা নিজে নিজে সেজে যাবে।
      </p>

      <label className="mb-1 block text-xs font-semibold text-onsurface-variant dark:text-ink-variant">
        ফেব্রিকের ধরন
      </label>
      <select
        value={design.preset}
        onChange={(e) => onPreset(e.target.value as PresetKey)}
        className="mb-3 h-11 w-full rounded-lg border border-outline bg-white px-2 text-sm outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 dark:border-ink-outline dark:bg-ink-container dark:focus:border-cobalt-bright"
      >
        {(Object.keys(PRESET_LABELS) as PresetKey[]).map((k) => (
          <option key={k} value={k}>
            {PRESET_LABELS[k]}
          </option>
        ))}
      </select>

      <div className="mb-3 flex gap-2">
        <Stepper
          label="ফিডার"
          hint="কতটা ফিডার থেকে সুতা আসবে"
          value={design.F}
          onMinus={() => onFeeders(design.F - 1)}
          onPlus={() => onFeeders(design.F + 1)}
        />
        <Stepper
          label="রাউন্ড"
          hint="মেশিন কতবার ঘুরে ফেব্রিক বানাবে"
          value={design.rounds}
          onMinus={() => onChange({ rounds: clamp(design.rounds - 1, 1, 20) })}
          onPlus={() => onChange({ rounds: clamp(design.rounds + 1, 1, 20) })}
        />
        <Stepper
          label="ওয়েল"
          hint="পাশাপাশি কতটি সুই থাকবে"
          value={design.wales}
          onMinus={() => onChange({ wales: clamp(design.wales - 2, 8, 60) })}
          onPlus={() => onChange({ wales: clamp(design.wales + 2, 8, 60) })}
        />
      </div>

      {/* Advanced machine details — progressive disclosure. */}
      <div className="rounded-xl border border-outline dark:border-ink-outline">
        <button
          type="button"
          onClick={() => setDetailsOpen((o) => !o)}
          aria-expanded={detailsOpen}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
        >
          <span>মেশিনের বিস্তারিত</span>
          <ChevronIcon
            size={16}
            className={`shrink-0 transition-transform ${detailsOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {detailsOpen ? (
          <div className="border-t border-outline px-3 py-3 dark:border-ink-outline">
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <label className="mb-1 block truncate text-xs font-semibold text-onsurface-variant dark:text-ink-variant">
                  সুই বিন্যাস
                </label>
                <input
                  value={design.layout}
                  maxLength={12}
                  onChange={(e) =>
                    onChange({ layout: sanitize(e.target.value, 'CDB', 'CD') }, true)
                  }
                  className="h-11 w-full min-w-0 rounded-lg border border-outline bg-white px-2 text-sm uppercase outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 dark:border-ink-outline dark:bg-ink-container dark:focus:border-cobalt-bright"
                />
              </div>
              <div className="min-w-0 flex-1">
                <label className="mb-1 block truncate text-xs font-semibold text-onsurface-variant dark:text-ink-variant">
                  সিলি. বাট
                </label>
                <input
                  value={design.cylButt}
                  maxLength={6}
                  inputMode="numeric"
                  onChange={(e) =>
                    onChange({ cylButt: sanitize(e.target.value, '123', '1') }, true)
                  }
                  className="h-11 w-full min-w-0 rounded-lg border border-outline bg-white px-2 text-sm outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 dark:border-ink-outline dark:bg-ink-container dark:focus:border-cobalt-bright"
                />
              </div>
              <div className="min-w-0 flex-1">
                <label className="mb-1 block truncate text-xs font-semibold text-onsurface-variant dark:text-ink-variant">
                  ডায়াল বাট
                </label>
                <input
                  value={design.dialButt}
                  maxLength={6}
                  inputMode="numeric"
                  onChange={(e) =>
                    onChange({ dialButt: sanitize(e.target.value, '12', '1') }, true)
                  }
                  className="h-11 w-full min-w-0 rounded-lg border border-outline bg-white px-2 text-sm outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 dark:border-ink-outline dark:bg-ink-container dark:focus:border-cobalt-bright"
                />
              </div>
            </div>
            <p className="mt-2 text-xs text-onsurface-variant dark:text-ink-variant">
              বিন্যাস: <b>C</b>=সিলিন্ডার, <b>D</b>=ডায়াল, <b>B</b>=উভয়। বাট: <b>123</b> / <b>12</b>।
              এগুলো না বদলালেও চলবে — প্রিসেটেই ঠিক করা আছে।
            </p>
          </div>
        ) : null}
      </div>
    </section>
  )
}
