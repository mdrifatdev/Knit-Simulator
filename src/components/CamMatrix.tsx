import type { Cam, CamAction, CountUnit } from '../lib/knit'
import { RedoIcon, RefreshIcon, ResetIcon, UndoIcon } from './icons'
import { NEXT, SETS, symFor } from '../lib/knit'

interface Props {
  cams: Cam[]
  mirror: boolean
  presentKeys: string[]
  activeFeeder: number
  onCycleCell: (feeder: number, key: CamKey) => void
  onCycleColumn: (key: CamKey) => void
  onColor: (feeder: number, color: string) => void
  /** Per-feeder yarn edit (count / unit / stitch length). */
  onYarn: (
    feeder: number,
    patch: Partial<Pick<Cam, 'countValue' | 'countUnit' | 'stitchLengthMm'>>,
  ) => void
  onAllKnit: () => void
  onAllMiss: () => void
  onMirror: (v: boolean) => void
  /** Undo / redo / reset (Batch 2) — wired to App's history stack. */
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onReset: () => void
}

type CamKey = 'd1' | 'd2' | 'c1' | 'c2' | 'c3'

/** Small numeric field for the yarn cell — 360px-safe, no overflow. */
function YarnNum({
  value,
  ariaLabel,
  onValid,
}: {
  value: number
  ariaLabel: string
  onValid: (v: number) => void
}) {
  return (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      step="0.05"
      value={value}
      aria-label={ariaLabel}
      onChange={(e) => {
        const v = parseFloat(e.target.value)
        if (Number.isFinite(v) && v > 0) onValid(v)
      }}
      className="h-9 w-14 min-w-0 rounded-md border border-outline bg-white px-1.5 text-center text-xs font-bold tabular-nums outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 dark:border-ink-outline dark:bg-ink-container dark:focus:border-cobalt-bright"
    />
  )
}

export default function CamMatrix({
  cams,
  mirror,
  presentKeys,
  activeFeeder,
  onCycleCell,
  onCycleColumn,
  onColor,
  onYarn,
  onAllKnit,
  onAllMiss,
  onMirror,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onReset,
}: Props) {
  return (
    <section
      id="step-2"
      className="min-w-0 scroll-mt-32 rounded-2xl border border-outline bg-white p-4 shadow-sm dark:border-ink-outline dark:bg-ink-surface"
    >
      <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-bold tracking-tight">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cobalt text-xs text-white dark:bg-cobalt-bright">২</span>
          <span className="truncate">ক্যাম সাজান</span>
        </h2>
      </div>
      <p className="mb-3 text-sm text-onsurface-variant dark:text-ink-variant">
        প্রতিটি ফিডারে কোন সুই কী করবে, তা বাছুন। ঘরে ট্যাপ করলে বদলে যাবে।
      </p>

      {/* Legend — one line per action, plain Bangla. */}
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-cobalt/40 bg-cobalt-container px-2 py-2 dark:border-cobalt-bright/50 dark:bg-cobalt-on-container">
          <div className="text-lg font-bold leading-none text-cobalt-on-container dark:text-cobalt-container">∧ নিট</div>
          <div className="mt-1 text-[11px] leading-snug text-cobalt-on-container dark:text-cobalt-container">সুতা দিয়ে লুপ বানায়</div>
        </div>
        <div className="rounded-xl border border-[#d9a441] bg-[#fef3c7] px-2 py-2 dark:border-[#8a6d1b] dark:bg-[#2e230a]">
          <div className="text-lg font-bold leading-none text-[#92400e] dark:text-[#fde68a]">∨ টাক</div>
          <div className="mt-1 text-[11px] leading-snug text-[#92400e] dark:text-[#fde68a]">সুতা ধরে রাখে, লুপ বানায় না</div>
        </div>
        <div className="rounded-xl border border-outline bg-paper-low px-2 py-2 dark:border-ink-outline dark:bg-ink-low">
          <div className="text-lg font-bold leading-none text-onsurface-variant dark:text-ink-variant">— মিস</div>
          <div className="mt-1 text-[11px] leading-snug text-onsurface-variant dark:text-ink-variant">সুতা নেয় না, ফাঁকা থাকে</div>
        </div>
      </div>

      <p className="mb-2 text-xs text-onsurface-variant dark:text-ink-variant">
        হেডারে ট্যাপ করলে পুরো কলাম একসাথে বদলে যাবে।
      </p>

      {cams.length > 0 && cams.every((cam) => cam.d1 === 'M' && cam.d2 === 'M' && cam.c1 === 'M' && cam.c2 === 'M' && cam.c3 === 'M') ? (
        <p className="mb-2 rounded-lg bg-paper-low px-3 py-2 text-xs text-onsurface-variant dark:bg-ink-low dark:text-ink-variant">
          সব ঘর এখন মিস — ফেব্রিক তৈরি হবে না। উপরে “সব ঘর নিট করুন” চাপুন, বা কয়েকটা ঘরে ট্যাপ করে ∧ বানান।
        </p>
      ) : null}

      {/* Horizontal scroll stays INSIDE this card — never page-level. */}
      <div className="cam-scroll max-h-[480px] overflow-auto rounded-xl border border-outline dark:border-ink-outline">
        <table className="w-full min-w-[660px] border-collapse text-center text-sm">
          <thead className="sticky top-0 z-10 bg-paper-low dark:bg-ink-low">
            <tr>
              <th className="px-1 py-2 text-xs">#</th>
              <th className="px-1 py-2 text-left text-xs">সুতা ও কাউন্ট</th>
              {SETS.map((s) => (
                <th key={s.key} className="px-1 py-1">
                  <button
                    type="button"
                    onClick={() => onCycleColumn(s.key as CamKey)}
                    title={`${s.name} এর সব ক্যাম একসাথে বদলাতে ক্লিক করুন`}
                    className={`min-h-10 rounded-md px-2 py-1 text-xs font-semibold hover:bg-paper-container dark:hover:bg-ink-high ${
                      presentKeys.includes(s.key) ? '' : 'opacity-40'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      {s.name} <RefreshIcon size={12} />
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cams.map((cam, i) => (
              <tr
                key={i}
                className={
                  i === activeFeeder
                    ? 'bg-cobalt-container/60 dark:bg-cobalt-on-container/40'
                    : 'odd:bg-white even:bg-paper-low dark:odd:bg-ink-surface dark:even:bg-ink-low/60'
                }
              >
                <td className="px-1 py-1 font-semibold text-onsurface-variant dark:text-ink-variant">{i + 1}</td>
                <td className="px-1 py-1 text-left">
                  <span className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={cam.color}
                      onChange={(e) => onColor(i, e.target.value)}
                      aria-label={`ফিডার ${i + 1} এর সুতার রং`}
                      className="h-10 w-10 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0 sm:h-8 sm:w-9"
                    />
                    {cam.label ? (
                      <span className="truncate text-[11px] text-onsurface-variant dark:text-ink-variant">
                        {cam.label}
                      </span>
                    ) : null}
                  </span>
                  {/* Per-feeder yarn: count + unit + stitch length (drives the calculator). */}
                  <span className="mt-1 flex items-center gap-1">
                    <YarnNum
                      value={cam.countValue}
                      ariaLabel={`ফিডার ${i + 1} এর সুতার কাউন্ট`}
                      onValid={(v) => onYarn(i, { countValue: Math.min(500, v) })}
                    />
                    <select
                      value={cam.countUnit}
                      aria-label={`ফিডার ${i + 1} এর কাউন্টের একক`}
                      onChange={(e) =>
                        onYarn(i, { countUnit: e.target.value as CountUnit })
                      }
                      className="h-9 w-[52px] shrink-0 rounded-md border border-outline bg-white px-1 text-xs font-bold outline-none dark:border-ink-outline dark:bg-ink-container"
                    >
                      <option value="Ne">Ne</option>
                      <option value="denier">D</option>
                    </select>
                    <YarnNum
                      value={cam.stitchLengthMm}
                      ariaLabel={`ফিডার ${i + 1} এর স্টিচ লেংথ (মিমি)`}
                      onValid={(v) => onYarn(i, { stitchLengthMm: Math.min(15, v) })}
                    />
                    <span className="shrink-0 text-[10px] text-onsurface-variant dark:text-ink-variant">
                      mm
                    </span>
                  </span>
                </td>
                {SETS.map((s) => {
                  const v = cam[s.key as CamKey] as CamAction
                  const present = presentKeys.includes(s.key)
                  return (
                    <td key={s.key} className="px-1 py-1">
                      <button
                        type="button"
                        onClick={() => onCycleCell(i, s.key as CamKey)}
                        title={`${s.name} — ${v === 'K' ? 'নিট' : v === 'T' ? 'টাক' : 'মিস'} (ক্লিক করলে ${symFor(s, NEXT[v], mirror)})`}
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border text-base font-bold transition-colors ${
                          v === 'K'
                            ? 'border-cobalt/40 bg-cobalt-container text-cobalt-on-container dark:border-cobalt-bright/50 dark:bg-cobalt-on-container dark:text-cobalt-container'
                            : v === 'T'
                              ? 'border-[#d9a441] bg-[#fef3c7] text-[#92400e] dark:border-[#8a6d1b] dark:bg-[#2e230a] dark:text-[#fde68a]'
                              : 'border-outline bg-white text-onsurface-variant dark:text-ink-variant dark:border-ink-outline dark:bg-ink-container'
                        } ${present ? '' : 'opacity-40'}`}
                      >
                        {symFor(s, v, mirror)}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onAllKnit}
          className="h-11 flex-1 rounded-lg bg-cobalt px-3 text-sm font-semibold text-white hover:bg-cobalt-bright sm:flex-none dark:bg-cobalt-bright dark:hover:bg-cobalt"
        >
          সব ঘর নিট করুন (∧)
        </button>
        <button
          type="button"
          onClick={onAllMiss}
          className="h-11 flex-1 rounded-lg border border-outline px-3 text-sm font-semibold hover:bg-paper-low sm:flex-none dark:border-ink-outline dark:hover:bg-ink-container"
        >
          সব ঘর মিস করুন (—)
        </button>
        <label className="flex min-h-11 w-full cursor-pointer items-center gap-2 text-sm sm:ml-auto sm:w-auto">
          <input
            type="checkbox"
            checked={mirror}
            onChange={(e) => onMirror(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-cobalt dark:accent-cobalt-bright"
          />
          ডায়ালে নিট = ∨
        </label>
      </div>

      {/* Undo / Redo / Reset — history lives in App; buttons disable when empty. */}
      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-outline pt-3 dark:border-ink-outline">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="আগের অবস্থায় ফিরুন (Ctrl+Z)"
          aria-label="আনডু"
          className="flex h-11 min-w-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-outline px-3 text-sm font-semibold hover:bg-paper-low disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none dark:border-ink-outline dark:hover:bg-ink-container"
        >
          <UndoIcon size={16} /> আনডু
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="আবার করুন (Ctrl+Y / Ctrl+Shift+Z)"
          aria-label="রিডু"
          className="flex h-11 min-w-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-outline px-3 text-sm font-semibold hover:bg-paper-low disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none dark:border-ink-outline dark:hover:bg-ink-container"
        >
          <RedoIcon size={16} /> রিডু
        </button>
        <button
          type="button"
          onClick={onReset}
          title="বর্তমান প্রিসেটের ডিফল্ট ডিজাইনে ফিরুন"
          aria-label="রিসেট"
          className="flex h-11 min-w-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-outline px-3 text-sm font-semibold hover:bg-paper-low sm:flex-none dark:border-ink-outline dark:hover:bg-ink-container"
        >
          <ResetIcon size={16} /> রিসেট
        </button>
        <span className="w-full text-[11px] text-onsurface-variant sm:w-auto sm:flex-1 sm:text-right dark:text-ink-variant">
          Ctrl+Z আনডু · Ctrl+Y রিডু
        </span>
      </div>
    </section>
  )
}
