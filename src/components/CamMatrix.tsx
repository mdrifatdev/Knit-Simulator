import type { Cam, CamAction } from '../lib/knit'
import { NEXT, SETS, symFor } from '../lib/knit'

interface Props {
  cams: Cam[]
  mirror: boolean
  presentKeys: string[]
  activeFeeder: number
  onCycleCell: (feeder: number, key: Cam['d1'] extends never ? never : keyof Omit<Cam, 'color' | 'label'>) => void
  onCycleColumn: (key: keyof Omit<Cam, 'color' | 'label'>) => void
  onColor: (feeder: number, color: string) => void
  onAllKnit: () => void
  onAllMiss: () => void
  onMirror: (v: boolean) => void
}

type CamKey = 'd1' | 'd2' | 'c1' | 'c2' | 'c3'

export default function CamMatrix({
  cams,
  mirror,
  presentKeys,
  activeFeeder,
  onCycleCell,
  onCycleColumn,
  onColor,
  onAllKnit,
  onAllMiss,
  onMirror,
}: Props) {
  return (
    <section className="min-w-0 rounded-2xl border border-outline bg-white p-3 shadow-sm sm:p-4 dark:border-ink-outline dark:bg-ink-surface">
      <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-bold">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cobalt text-white dark:bg-cobalt-bright">২</span>
          <span className="truncate">ক্যাম অ্যারেঞ্জমেন্ট ম্যাট্রিক্স</span>
        </h2>
        <span className="w-full text-[11px] text-onsurface-variant sm:w-auto sm:flex-1 sm:text-right dark:text-ink-variant">হেডারে ক্লিক করে কলাম পাল্টান</span>
      </div>

      <p className="mb-2 text-xs text-onsurface-variant dark:text-ink-variant">
        {mirror ? (
          <>
            <b>∧</b> সিলিন্ডারে নিট · <b>∨</b> ডায়ালে নিট · <b>—</b> মিস · ঘরে ক্লিক করলে ঘুরবে
          </>
        ) : (
          <>
            <b>∧</b> নিট · <b>∨</b> টাক · <b>—</b> মিস · ঘরে ক্লিক করলে ঘুরবে
          </>
        )}
      </p>

      {/* Horizontal scroll stays INSIDE this card — never page-level. */}
      <div className="cam-scroll max-h-[480px] overflow-auto rounded-xl border border-outline dark:border-ink-outline">
        <table className="w-full min-w-[560px] border-collapse text-center text-sm">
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
                    {s.name} ⟳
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
          সব নিট (∧)
        </button>
        <button
          type="button"
          onClick={onAllMiss}
          className="h-11 flex-1 rounded-lg border border-outline px-3 text-sm font-semibold hover:bg-paper-low sm:flex-none dark:border-ink-outline dark:hover:bg-ink-container"
        >
          ক্লিয়ার (সব মিস)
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
    </section>
  )
}
