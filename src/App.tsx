import { useEffect, useMemo, useRef, useState } from 'react'
import MachineSetup from './components/MachineSetup'
import Hud from './components/Hud'
import DesignGuide from './components/DesignGuide'
import CamMatrix from './components/CamMatrix'
import StitchMap from './components/StitchMap'
import ThreeFabric from './components/ThreeFabric'
import type { Cam, CamAction, RenderStyle, ViewMode } from './lib/knit'
import {
  NEXT,
  analyze,
  buildNeedles,
  clamp,
  hudStats,
  presentSets,
  repeatWidth,
} from './lib/knit'
import type { DesignState, PresetKey } from './lib/presets'
import { BASE_COLOR, INFO, defaultDesign, presetDesign } from './lib/presets'
import {
  loadFromHash,
  loadFromLocal,
  parseDesign,
  saveToLocal,
  serializeDesign,
  shareUrl,
} from './lib/storage'

type CamKey = 'd1' | 'd2' | 'c1' | 'c2' | 'c3'

function initialDesign(): DesignState {
  return loadFromHash() ?? loadFromLocal() ?? defaultDesign()
}

function initialDark(): boolean {
  const saved = localStorage.getItem('knitsim-v3-theme')
  if (saved) return saved === 'dark'
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
  )
}

export default function App() {
  const [design, setDesign] = useState<DesignState>(initialDesign)
  const [view, setView] = useState<ViewMode>('face')
  const [renderStyle, setRenderStyle] = useState<RenderStyle>('realistic')
  const [upto, setUpto] = useState(() => {
    const d = initialDesign()
    return d.F * d.rounds
  })
  const [zoom, setZoom] = useState(1)
  const [speed, setSpeed] = useState(260)
  const [playing, setPlaying] = useState(false)
  const [dark, setDark] = useState(initialDark)
  const [toast, setToast] = useState<string | null>(null)
  const [yarnPathOn, setYarnPathOn] = useState(false)
  const [yarnFeeder, setYarnFeeder] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  const showToast = (msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2200)
  }

  // --- derived state (ported v2 logic) ---
  const model = useMemo(
    () => buildNeedles(design.wales, design.layout, design.cylButt, design.dialButt),
    [design.wales, design.layout, design.cylButt, design.dialButt],
  )
  const total = design.F * design.rounds
  const stats = useMemo(
    () => hudStats(design.cams, model, design.layout),
    [design.cams, model, design.layout],
  )
  const warnings = useMemo(() => analyze(design.cams, model), [design.cams, model])
  const presentKeys = useMemo(
    () => presentSets(model).map((s) => s.key),
    [model],
  )
  const rw = useMemo(() => repeatWidth(model, design.layout.length), [model, design.layout])
  const colsForView = useMemo(() => {
    if (view === 'face') return model.filter((m) => m.cyl)
    if (view === 'back') return model.filter((m) => m.dial)
    return model
  }, [model, view])
  const repeatWales = rw > 0 ? colsForView.filter((m) => m.p < rw).length : 0
  const activeFeeder = total > 0 ? (upto - 1) % design.F : 0
  const yarnStitches = useMemo(() => {
    if (!yarnPathOn) return 0
    let courses = 0
    for (let c = 0; c < Math.min(upto, total); c++) {
      if (c % design.F === yarnFeeder) courses++
    }
    return courses * colsForView.length
  }, [yarnPathOn, upto, total, design.F, yarnFeeder, colsForView.length])

  // Total changed (preset / feeders / rounds) → show the full fabric again.
  useEffect(() => {
    setUpto(total)
  }, [total])

  // Playback: advance one course per `speed` ms, stop at the end.
  useEffect(() => {
    if (!playing) return
    const t = window.setInterval(() => {
      setUpto((u) => {
        if (u >= total) {
          setPlaying(false)
          return u
        }
        return u + 1
      })
    }, speed)
    return () => window.clearInterval(t)
  }, [playing, speed, total])

  // Theme: .dark on <html>, persisted.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('knitsim-v3-theme', dark ? 'dark' : 'light')
  }, [dark])

  // Keyboard shortcuts (v2): Space play, 1-3 views, D theme, E export.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA') {
        return
      }
      if (e.code === 'Space') {
        e.preventDefault()
        setPlaying((p) => !p)
      } else if (e.key === '1') setView('face')
      else if (e.key === '2') setView('back')
      else if (e.key === '3') setView('map')
      else if (e.key === 'ArrowLeft') {
        setPlaying(false)
        setUpto((u) => clamp(u - 1, 1, total))
      } else if (e.key === 'ArrowRight') {
        setPlaying(false)
        setUpto((u) => clamp(u + 1, 1, total))
      } else if (e.key === 'd' || e.key === 'D') setDark((d) => !d)
      else if (e.key === 'e' || e.key === 'E') exportPng()
      else if (e.key === 'Escape') setPlaying(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total])

  const markCustom = (d: DesignState): DesignState =>
    d.preset === 'custom' ? d : { ...d, preset: 'custom' as PresetKey }

  const applyPreset = (key: PresetKey) => {
    if (key === 'custom') {
      setDesign((d) => ({ ...d, preset: 'custom' }))
      return
    }
    const d = presetDesign(key)
    setDesign(d)
    setPlaying(false)
    showToast(`${INFO[key].t} লোড হয়েছে`)
  }

  const patchDesign = (patch: Partial<DesignState>, mark = false) => {
    setDesign((d) => {
      const next = { ...d, ...patch }
      return mark ? markCustom(next) : next
    })
  }

  const changeFeeders = (n: number) => {
    const next = clamp(n, 1, 18)
    setDesign((d) => {
      const cams = [...d.cams]
      const last: Cam = cams[cams.length - 1] ?? {
        d1: 'K', d2: 'K', c1: 'K', c2: 'K', c3: 'K', color: BASE_COLOR, label: '',
      }
      while (cams.length < next) {
        cams.push({ ...last, label: '' })
      }
      cams.length = next
      return markCustom({ ...d, cams, F: next })
    })
    setPlaying(false)
  }

  const cycleCell = (feeder: number, key: CamKey) => {
    setDesign((d) => {
      const cams = d.cams.map((cam, i) =>
        i === feeder ? { ...cam, [key]: NEXT[cam[key] as CamAction] } : cam,
      )
      return markCustom({ ...d, cams })
    })
  }

  const cycleColumn = (key: CamKey) => {
    setDesign((d) => {
      if (d.cams.length === 0) return d
      const nextVal = NEXT[d.cams[0][key] as CamAction]
      const cams = d.cams.map((cam) => ({ ...cam, [key]: nextVal }))
      return markCustom({ ...d, cams })
    })
    showToast('কলামের সব ক্যাম বদলে গেছে')
  }

  const setAll = (v: CamAction) => {
    setDesign((d) => ({
      ...markCustom(d),
      cams: d.cams.map((cam) => ({
        ...cam,
        d1: v, d2: v, c1: v, c2: v, c3: v,
      })),
    }))
    showToast(v === 'K' ? 'সব ক্যাম নিট (∧) এ সেট হয়েছে' : 'সব ক্যাম মিস (—) এ সেট হয়েছে')
  }

  // --- Save / Load / Share / Export / Import (NEW in v3) ---
  const handleSave = () => {
    saveToLocal(design)
    showToast('ডিজাইন সেভ হয়েছে — রিফ্রেশ করলেও থাকবে')
  }

  const handleShare = async () => {
    const url = shareUrl(design)
    try {
      await navigator.clipboard.writeText(url)
      showToast('শেয়ার লিংক কপি হয়েছে')
    } catch {
      showToast('লিংক কপি হয়নি — ঠিকানা বারে #d= লিংকটি দেখুন')
      window.location.hash = new URL(url).hash
    }
  }

  const handleExportJson = () => {
    const blob = new Blob([serializeDesign(design)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `knitsim-${design.preset}.knitsim.json`
    a.click()
    URL.revokeObjectURL(a.href)
    showToast('JSON ফাইল ডাউনলোড হয়েছে')
  }

  const handleImportFile = (file: File) => {
    file
      .text()
      .then((text) => {
        const d = parseDesign(text)
        if (!d) {
          showToast('এই ফাইলটি KnitSim ডিজাইন নয়')
          return
        }
        setDesign(d)
        setPlaying(false)
        showToast('ডিজাইন ইমপোর্ট হয়েছে')
      })
      .catch(() => showToast('ফাইল পড়া যায়নি'))
  }

  function exportPng() {
    const svg = document.getElementById('stitch-svg') as unknown as SVGSVGElement | null
    if (!svg) {
      showToast('PNG এক্সপোর্টের জন্য স্টিচ ম্যাপ পাওয়া যায়নি')
      return
    }
    const xml = new XMLSerializer().serializeToString(svg)
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.width * 2
      canvas.height = img.height * 2
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.fillStyle = dark ? '#0E1116' : '#F7F5F0'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      const a = document.createElement('a')
      a.download = `knitsim-fabric-${design.preset}.png`
      a.href = canvas.toDataURL('image/png')
      a.click()
      showToast('PNG ইমেজ ডাউনলোড সম্পন্ন হয়েছে')
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      showToast('PNG এক্সপোর্ট হয়নি')
    }
    img.src = url
  }

  const startPlay = () => {
    if (upto >= total) setUpto(1)
    setPlaying(true)
  }

  const viewHints: Record<ViewMode, string> = {
    face: 'সামনের দিক (Cylinder Loops): নিচ থেকে উপরে কোর্স বাড়ছে।',
    back: 'পেছনের দিক (Dial Loops): ডায়াল সুইয়ের লুপ। ফাঁকা ঘর = মিস।',
    map: 'সুই-ম্যাপ (CAD Mode): উপরে ডায়াল, নিচে সিলিন্ডার।',
  }

  return (
    <div className="min-h-screen">
      {/* Nav — mobile: icon-only actions (40px targets) + ⋯ menu for the rest */}
      <header className="sticky top-0 z-20 border-b border-outline bg-white/95 backdrop-blur dark:border-ink-outline dark:bg-ink-surface/95">
        <div className="mx-auto flex max-w-[1440px] min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cobalt to-cobalt-bright dark:from-cobalt-bright dark:to-cobalt-soft text-lg text-white">
              🧵
            </span>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-base font-bold">KnitSim</div>
              <div className="hidden text-[11px] text-onsurface-variant min-[400px]:block dark:text-ink-variant">CAM Simulator</div>
            </div>
          </div>
          <span className="hidden shrink-0 rounded-full bg-cobalt-container px-2 py-0.5 text-[11px] font-semibold text-cobalt-on-container min-[400px]:inline-block dark:bg-cobalt-on-container dark:text-cobalt-container">
            v3 · React
          </span>
          <div className="min-w-2 flex-1" />
          <button
            type="button"
            onClick={handleSave}
            title="ডিজাইন এই ব্রাউজারে সেভ করুন"
            aria-label="সেভ করুন"
            className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg border border-outline px-2.5 text-xs font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
          >
            💾 <span className="hidden md:inline">সেভ</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            title="ডিজাইনের শেয়ার লিংক কপি করুন"
            aria-label="শেয়ার করুন"
            className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg border border-outline px-2.5 text-xs font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
          >
            🔗 <span className="hidden md:inline">শেয়ার</span>
          </button>
          <button
            type="button"
            onClick={exportPng}
            title="PNG ইমেজ ডাউনলোড"
            aria-label="PNG ডাউনলোড"
            className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg border border-outline px-2.5 text-xs font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
          >
            🖼 <span className="hidden md:inline">PNG</span>
          </button>
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            title="থিম পরিবর্তন"
            aria-label="থিম পরিবর্তন"
            className="flex h-10 min-w-10 items-center justify-center rounded-lg border border-outline px-2.5 text-sm font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
          >
            {dark ? '☀️' : '🌙'}
          </button>
          {/* Overflow menu: JSON export / open — reachable on every width */}
          <div className="relative">
            {menuOpen ? (
              <button
                type="button"
                aria-label="মেনু বন্ধ করুন"
                onClick={() => setMenuOpen(false)}
                className="fixed inset-0 z-20 cursor-default"
              />
            ) : null}
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="আরও অপশন"
              aria-expanded={menuOpen}
              className="flex h-10 min-w-10 items-center justify-center rounded-lg border border-outline px-2.5 text-sm font-bold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
            >
              ⋯
            </button>
            {menuOpen ? (
              <div className="absolute right-0 top-11 z-30 w-56 rounded-xl border border-outline bg-white p-1.5 shadow-lg dark:border-ink-outline dark:bg-ink-surface">
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); handleExportJson() }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
                >
                  ⬇ JSON ডাউনলোড
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); fileRef.current?.click() }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
                >
                  ⬆ JSON ডিজাইন খুলুন
                </button>
              </div>
            ) : null}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleImportFile(f)
              e.target.value = ''
            }}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] min-w-0 px-3 py-3 sm:py-4">
        {/* Hero */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-xl font-bold leading-snug sm:text-2xl">🧵 নিটিং ক্যাম সিমুলেটর ও ফেব্রিক স্টুডিও</h1>
            <p className="text-sm text-onsurface-variant dark:text-ink-variant">
              প্রতিটি ফিডারে ক্যাম সাজান, রিয়েল-টাইমে ফেব্রিকের গঠন ও স্পেসিফিকেশন দেখুন
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white px-3 py-1 font-semibold shadow-sm dark:bg-ink-surface">
              রিপিট: {design.F} কোর্স × {repeatWales} ওয়েল
            </span>
            <span className="rounded-full bg-white px-3 py-1 font-semibold shadow-sm dark:bg-ink-surface">
              টাইপ: {stats.typeText}
            </span>
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-12">
          {/* Column 1 */}
          <div className="min-w-0 space-y-4 xl:col-span-3">
            <MachineSetup
              design={design}
              onPreset={applyPreset}
              onChange={patchDesign}
              onFeeders={changeFeeders}
            />
            <Hud
              totalCourses={total}
              wales={design.wales}
              repeat={`${repeatWales}×${design.F}`}
              stats={stats}
              typeText={stats.typeText}
            />
            <DesignGuide preset={design.preset} />
          </div>

          {/* Column 2 */}
          <div className="min-w-0 xl:col-span-4">
            <CamMatrix
              cams={design.cams}
              mirror={design.mirror}
              presentKeys={presentKeys}
              activeFeeder={activeFeeder}
              onCycleCell={cycleCell}
              onCycleColumn={cycleColumn}
              onColor={(i, color) =>
                setDesign((d) => ({
                  ...d,
                  cams: d.cams.map((cam, idx) => (idx === i ? { ...cam, color } : cam)),
                }))
              }
              onAllKnit={() => setAll('K')}
              onAllMiss={() => setAll('M')}
              onMirror={(v) => patchDesign({ mirror: v })}
            />
          </div>

          {/* Column 3: preview */}
          <div className="min-w-0 space-y-4 xl:col-span-5">
            <section className="rounded-2xl border border-outline bg-white p-3 shadow-sm sm:p-4 dark:border-ink-outline dark:bg-ink-surface">
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cobalt text-white dark:bg-cobalt-bright">৩</span>
                ফেব্রিক স্টুডিও ও সিমুলেশন
              </h2>

              {/* view tabs */}
              <div className="mb-3 flex gap-1 rounded-xl bg-paper-low p-1 dark:bg-ink-low">
                {(
                  [
                    ['face', 'সামনের দিক (Face)'],
                    ['back', 'পেছনের দিক (Back)'],
                    ['map', 'সুই-ম্যাপ (CAD)'],
                  ] as [ViewMode, string][]
                ).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setView(v)}
                    aria-pressed={view === v}
                    className={`min-w-0 flex-1 rounded-lg px-1 py-2.5 text-[11px] font-semibold leading-tight sm:px-2 sm:py-2 sm:text-xs ${
                      view === v
                        ? 'bg-white text-cobalt shadow dark:bg-ink-surface dark:text-cobalt-soft'
                        : 'text-onsurface-variant dark:text-ink-variant'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* playback — buttons row + full-width slider below on mobile */}
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false)
                    setUpto((u) => clamp(u - 1, 1, total))
                  }}
                  title="আগের কোর্স (−১)"
                  aria-label="আগের কোর্স"
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-outline text-sm dark:border-ink-outline"
                >
                  ⏮
                </button>
                <button
                  type="button"
                  onClick={() => (playing ? setPlaying(false) : startPlay())}
                  className="h-11 rounded-lg bg-vermilion px-4 text-sm font-semibold text-white hover:bg-[#9f1b1b]"
                >
                  {playing ? '⏸ থামান' : '▶ ধাপে ধাপে'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false)
                    setUpto((u) => clamp(u + 1, 1, total))
                  }}
                  title="পরের কোর্স (+১)"
                  aria-label="পরের কোর্স"
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-outline text-sm dark:border-ink-outline"
                >
                  ⏭
                </button>
                <input
                  type="range"
                  min={1}
                  max={total}
                  value={upto}
                  aria-label="কোর্স পর্যন্ত দেখান"
                  onChange={(e) => {
                    setPlaying(false)
                    setUpto(parseInt(e.target.value, 10))
                  }}
                  className="min-w-0 w-full flex-1 accent-cobalt sm:w-auto dark:accent-cobalt-bright"
                />
              </div>
              <p className="mb-3 text-xs text-onsurface-variant dark:text-ink-variant">
                <b>
                  কোর্স {upto}/{total}
                </b>{' '}
                · ফিডার {activeFeeder + 1}
                {design.cams[activeFeeder]?.label
                  ? ` (${design.cams[activeFeeder].label})`
                  : ''}
              </p>

              {/* tools */}
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                <label className="font-semibold text-onsurface-variant dark:text-ink-variant">স্টাইল:</label>
                <select
                  value={renderStyle}
                  onChange={(e) => setRenderStyle(e.target.value as RenderStyle)}
                  className="max-w-full rounded-lg border border-outline bg-white px-2 py-2.5 text-xs dark:border-ink-outline dark:bg-ink-container"
                >
                  <option value="realistic">🧶 বাস্তবসম্মত ৩ডি</option>
                  <option value="cad">📐 টেকনিক্যাল সিএডি</option>
                  <option value="shadow">✨ শ্যাডো স্টিচ</option>
                </select>
                <label className="font-semibold text-onsurface-variant dark:text-ink-variant">জুম:</label>
                <select
                  value={String(zoom)}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="max-w-full rounded-lg border border-outline bg-white px-2 py-2.5 text-xs dark:border-ink-outline dark:bg-ink-container"
                >
                  <option value="1">১০০% সাধারণ</option>
                  <option value="1.5">১৫০% বড়</option>
                  <option value="2">২০০% অনেক বড়</option>
                </select>
                <label className="font-semibold text-onsurface-variant dark:text-ink-variant">গতি:</label>
                <select
                  value={String(speed)}
                  onChange={(e) => setSpeed(parseInt(e.target.value, 10))}
                  className="max-w-full rounded-lg border border-outline bg-white px-2 py-2.5 text-xs dark:border-ink-outline dark:bg-ink-container"
                >
                  <option value="450">ধীরগতি</option>
                  <option value="260">স্বাভাবিক</option>
                  <option value="120">দ্রুত</option>
                </select>
              </div>

              {/* yarn path (NEW — explanation view) */}
              <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-vermilion-soft/60 p-2 text-xs dark:bg-vermilion-dark/40">
                <label className="flex cursor-pointer items-center gap-1.5 font-semibold">
                  <input
                    type="checkbox"
                    checked={yarnPathOn}
                    onChange={(e) => setYarnPathOn(e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-vermilion"
                  />
                  🧶 সুতার পথ দেখান
                </label>
                {yarnPathOn ? (
                  <>
                    <label className="font-semibold text-onsurface-variant dark:text-ink-variant">ফিডার:</label>
                    <select
                      value={yarnFeeder}
                      onChange={(e) => setYarnFeeder(parseInt(e.target.value, 10))}
                      className="max-w-full rounded-lg border border-outline bg-white px-2 py-2.5 dark:border-ink-outline dark:bg-ink-container"
                    >
                      {design.cams.map((_, i) => (
                        <option key={i} value={i}>
                          ফিডার {i + 1}
                        </option>
                      ))}
                    </select>
                    <span className="text-onsurface-variant dark:text-ink-variant">
                      ফিডার {yarnFeeder + 1} এর সুতা এখন পর্যন্ত {yarnStitches}টি স্টিচে গেছে —
                      লাল পথটি অনুসরণ করুন।
                    </span>
                  </>
                ) : (
                  <span className="text-onsurface-variant dark:text-ink-variant">
                    একটি ফিডারের সুতা কোর্সের পর কোর্স কীভাবে যায়, তা দেখায়।
                  </span>
                )}
              </div>

              <p className="mb-2 text-[11px] text-onsurface-variant dark:text-ink-variant">{viewHints[view]}</p>

              <h3 className="mb-2 text-sm font-bold">২ডি স্টিচ ম্যাপ (SVG)</h3>
              <StitchMap
                model={model}
                cams={design.cams}
                view={view}
                upto={upto}
                total={total}
                zoom={zoom}
                renderStyle={renderStyle}
                mirror={design.mirror}
                repeatWales={repeatWales}
                feederCount={design.F}
                dark={dark}
                yarnPathFeeder={yarnPathOn ? yarnFeeder : null}
              />

              <h3 className="mb-2 mt-4 text-sm font-bold">৩ডি ফেব্রিক (আসল লুপ)</h3>
              <ThreeFabric
                model={model}
                cams={design.cams}
                view={view}
                upto={upto}
                total={total}
                renderStyle={renderStyle}
                dark={dark}
                yarnPathFeeder={yarnPathOn ? yarnFeeder : null}
              />

              <ul className="mt-3 space-y-1 text-sm">
                {warnings.length === 0 ? (
                  <li className="rounded-lg bg-paper-low px-3 py-2 text-[#166534] dark:bg-ink-low dark:text-[#86efac]">
                    ✓ কোনো প্রযুক্তিগত ঝুঁকি ধরা পড়েনি। ডিজাইন নিরাপদ।
                  </li>
                ) : (
                  warnings.map((w, i) => (
                    <li
                      key={i}
                      className="rounded-lg bg-paper-low px-3 py-2 text-[#92400e] dark:bg-ink-low dark:text-[#fcd34d]"
                    >
                      ⚠ {w}
                    </li>
                  ))
                )}
              </ul>
            </section>
          </div>
        </div>

        <footer className="mt-6 border-t border-outline pt-3 text-xs text-onsurface-variant dark:border-ink-outline dark:text-ink-variant">
          <p className="mb-2">
            <b>⚠ টেক্সটাইল বিজ্ঞপ্তি:</b> এটি ভিজ্যুয়াল ডিজাইন ও স্ট্রাকচার বোঝার সিএডি টুল।
            সুতার টেনশন, স্ট্রেচ রিকভারি বা বাস্তব GSM ল্যাব ক্যালিব্রেশন সাপেক্ষ।
          </p>
          {/* Keyboard shortcuts are desktop-only — hidden on touch/small screens. */}
          <p className="hidden md:block">
            <kbd className="rounded border px-1">Space</kbd> প্লে · <kbd className="rounded border px-1">1-3</kbd> ভিউ ·{' '}
            <kbd className="rounded border px-1">D</kbd> থিম · <kbd className="rounded border px-1">E</kbd> এক্সপোর্ট ·{' '}
            <kbd className="rounded border px-1">←</kbd>
            <kbd className="rounded border px-1">→</kbd> কোর্স
          </p>
          <p className="md:hidden">মোবাইলে: ৩ডি ঘোরাতে ড্র্যাগ করুন, জুম করতে পিঞ্চ করুন।</p>
        </footer>
      </main>

      {toast ? (
        <div className="fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-full bg-ink px-4 py-2.5 text-center text-sm text-white shadow-lg">
          ✓ {toast}
        </div>
      ) : null}
    </div>
  )
}
