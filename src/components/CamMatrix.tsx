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
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs text-white">২</span>
          ক্যাম অ্যারেঞ্জমেন্ট ম্যাট্রিক্স
        </h2>
        <span className="text-[11px] text-slate-400">হেডারে ক্লিক করে কলাম পাল্টান</span>
      </div>

      <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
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

      <div className="max-h-[480px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="w-full border-collapse text-center text-sm">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-1 py-2 text-xs">#</th>
              <th className="px-1 py-2 text-left text-xs">সুতা ও কাউন্ট</th>
              {SETS.map((s) => (
                <th key={s.key} className="px-1 py-1">
                  <button
                    type="button"
                    onClick={() => onCycleColumn(s.key as CamKey)}
                    title={`${s.name} এর সব ক্যাম একসাথে বদলাতে ক্লিক করুন`}
                    className={`rounded-md px-2 py-1 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 ${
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
                    ? 'bg-indigo-50 dark:bg-indigo-950/50'
                    : 'odd:bg-white even:bg-slate-50 dark:odd:bg-slate-900 dark:even:bg-slate-800/50'
                }
              >
                <td className="px-1 py-1 font-semibold text-slate-500">{i + 1}</td>
                <td className="px-1 py-1 text-left">
                  <span className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={cam.color}
                      onChange={(e) => onColor(i, e.target.value)}
                      aria-label={`ফিডার ${i + 1} এর সুতার রং`}
                      className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    {cam.label ? (
                      <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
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
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border text-base font-bold transition-colors ${
                          v === 'K'
                            ? 'border-indigo-300 bg-indigo-100 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-900 dark:text-indigo-100'
                            : v === 'T'
                              ? 'border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-700 dark:bg-amber-900 dark:text-amber-100'
                              : 'border-slate-200 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-800'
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
          className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          সব নিট (∧)
        </button>
        <button
          type="button"
          onClick={onAllMiss}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
        >
          ক্লিয়ার (সব মিস)
        </button>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={mirror}
            onChange={(e) => onMirror(e.target.checked)}
            className="h-4 w-4 accent-indigo-600"
          />
          ডায়ালে নিট = ∨
        </label>
      </div>
    </section>
  )
}
