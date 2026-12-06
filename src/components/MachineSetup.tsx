import type { DesignState, PresetKey } from '../lib/presets'
import { PRESET_LABELS } from '../lib/presets'
import { clamp, sanitize } from '../lib/knit'

interface Props {
  design: DesignState
  onPreset: (key: PresetKey) => void
  onChange: (patch: Partial<DesignState>, markCustom?: boolean) => void
  onFeeders: (n: number) => void
}

function Stepper({
  label,
  value,
  onMinus,
  onPlus,
}: {
  label: string
  value: number
  onMinus: () => void
  onPlus: () => void
}) {
  return (
    <div className="flex-1">
      <label className="mb-1 block text-xs font-semibold text-onsurface-variant dark:text-ink-variant">
        {label}
      </label>
      <div className="flex items-center justify-between rounded-lg border border-outline bg-white px-1 py-1 dark:border-ink-outline dark:bg-ink-container">
        <button
          type="button"
          onClick={onMinus}
          className="h-7 w-7 rounded-md text-lg leading-none hover:bg-paper-low dark:hover:bg-ink-high"
          aria-label={`${label} কমান`}
        >
          −
        </button>
        <span className="text-sm font-bold">{value}</span>
        <button
          type="button"
          onClick={onPlus}
          className="h-7 w-7 rounded-md text-lg leading-none hover:bg-paper-low dark:hover:bg-ink-high"
          aria-label={`${label} বাড়ান`}
        >
          +
        </button>
      </div>
    </div>
  )
}

export default function MachineSetup({ design, onPreset, onChange, onFeeders }: Props) {
  return (
    <section className="rounded-2xl border border-outline bg-white p-4 shadow-sm dark:border-ink-outline dark:bg-ink-surface">
      <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cobalt text-white dark:bg-cobalt-bright">১</span>
        মেশিন সেটআপ
      </h2>

      <label className="mb-1 block text-xs font-semibold text-onsurface-variant dark:text-ink-variant">
        ফেব্রিক প্রিসেট
      </label>
      <select
        value={design.preset}
        onChange={(e) => onPreset(e.target.value as PresetKey)}
        className="mb-3 w-full rounded-lg border border-outline bg-white px-2 py-2 text-sm dark:border-ink-outline dark:bg-ink-container"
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
          value={design.F}
          onMinus={() => onFeeders(design.F - 1)}
          onPlus={() => onFeeders(design.F + 1)}
        />
        <Stepper
          label="রাউন্ড"
          value={design.rounds}
          onMinus={() => onChange({ rounds: clamp(design.rounds - 1, 1, 20) })}
          onPlus={() => onChange({ rounds: clamp(design.rounds + 1, 1, 20) })}
        />
        <Stepper
          label="ওয়েল"
          value={design.wales}
          onMinus={() => onChange({ wales: clamp(design.wales - 2, 8, 60) })}
          onPlus={() => onChange({ wales: clamp(design.wales + 2, 8, 60) })}
        />
      </div>

      <div className="flex gap-2">
        <div className="flex-1">
          <label className="mb-1 block text-xs font-semibold text-onsurface-variant dark:text-ink-variant">
            সুই বিন্যাস
          </label>
          <input
            value={design.layout}
            maxLength={12}
            onChange={(e) =>
              onChange({ layout: sanitize(e.target.value, 'CDB', 'CD') }, true)
            }
            className="w-full rounded-lg border border-outline bg-white px-2 py-2 text-sm uppercase dark:border-ink-outline dark:bg-ink-container"
          />
        </div>
        <div className="flex-1">
          <label className="mb-1 block text-xs font-semibold text-onsurface-variant dark:text-ink-variant">
            সিলি. বাট
          </label>
          <input
            value={design.cylButt}
            maxLength={6}
            inputMode="numeric"
            onChange={(e) =>
              onChange({ cylButt: sanitize(e.target.value, '123', '1') }, true)
            }
            className="w-full rounded-lg border border-outline bg-white px-2 py-2 text-sm dark:border-ink-outline dark:bg-ink-container"
          />
        </div>
        <div className="flex-1">
          <label className="mb-1 block text-xs font-semibold text-onsurface-variant dark:text-ink-variant">
            ডায়াল বাট
          </label>
          <input
            value={design.dialButt}
            maxLength={6}
            inputMode="numeric"
            onChange={(e) =>
              onChange({ dialButt: sanitize(e.target.value, '12', '1') }, true)
            }
            className="w-full rounded-lg border border-outline bg-white px-2 py-2 text-sm dark:border-ink-outline dark:bg-ink-container"
          />
        </div>
      </div>
      <p className="mt-2 text-xs text-onsurface-variant dark:text-ink-variant">
        বিন্যাস: <b>C</b>=সিলিন্ডার, <b>D</b>=ডায়াল, <b>B</b>=উভয়। বাট: <b>123</b> / <b>12</b>।
      </p>
    </section>
  )
}
