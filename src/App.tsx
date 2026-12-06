import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertIcon,
  CheckIcon,
  DownloadIcon,
  FileCodeIcon,
  ImageIcon,
  KnitLoopIcon,
  MoonIcon,
  MoreIcon,
  PauseIcon,
  PlayIcon,
  RouteIcon,
  SaveIcon,
  ShareIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SunIcon,
  TableIcon,
  UploadIcon,
} from './components/icons'
import MachineSetup from './components/MachineSetup'
import Hud from './components/Hud'
import DesignGuide from './components/DesignGuide'
import CamMatrix from './components/CamMatrix'
import CalculatorPanel from './components/CalculatorPanel'
import StitchMap from './components/StitchMap'
import ThreeFabric from './components/ThreeFabric'
import type { Cam, CamAction, RenderStyle, ViewMode } from './lib/knit'
import { DEFAULT_YARN } from './lib/knit'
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

  // --- Undo / Redo history (Batch 2) -------------------------------------
  // Snapshots of the whole DesignState. Every design mutation goes through
  // commitDesign/updateDesign, which pushes the pre-change state onto the
  // past stack (capped at 50) and clears the redo stack. Undo/redo swap
  // snapshots, so the design always stays a valid DesignState — Save,
  // Load, share links and JSON export just read the current state.
  // Text-field edits (layout/butt) and yarn/color drags coalesce: rapid
  // consecutive edits within 1.5 s share one history step instead of
  // flooding the stack one step per keystroke.
  const MAX_HISTORY = 50
  const COALESCE_MS = 1500
  const designRef = useRef<DesignState>(design)
  const pastRef = useRef<DesignState[]>([])
  const futureRef = useRef<DesignState[]>([])
  const lastCommitRef = useRef<{ time: number; coalesced: boolean }>({
    time: 0,
    coalesced: false,
  })
  const [, setHistoryTick] = useState(0)

  useEffect(() => {
    designRef.current = design
  }, [design])

  const commitDesign = (next: DesignState, coalesce = false) => {
    const now = Date.now()
    const last = lastCommitRef.current
    const merge = coalesce && last.coalesced && now - last.time < COALESCE_MS
    if (!merge) {
      pastRef.current = [...pastRef.current, designRef.current].slice(-MAX_HISTORY)
      futureRef.current = []
    }
    lastCommitRef.current = { time: now, coalesced: coalesce }
    designRef.current = next
    setDesign(next)
    setHistoryTick((t) => t + 1)
  }

  const updateDesign = (fn: (d: DesignState) => DesignState, coalesce = false) => {
    commitDesign(fn(designRef.current), coalesce)
  }

  const undo = () => {
    const past = pastRef.current
    if (past.length === 0) return
    const prev = past[past.length - 1]
    pastRef.current = past.slice(0, -1)
    futureRef.current = [...futureRef.current, designRef.current]
    lastCommitRef.current = { time: 0, coalesced: false }
    designRef.current = prev
    setDesign(prev)
    setPlaying(false)
    setHistoryTick((t) => t + 1)
  }

  const redo = () => {
    const future = futureRef.current
    if (future.length === 0) return
    const next = future[future.length - 1]
    futureRef.current = future.slice(0, -1)
    pastRef.current = [...pastRef.current, designRef.current].slice(-MAX_HISTORY)
    lastCommitRef.current = { time: 0, coalesced: false }
    designRef.current = next
    setDesign(next)
    setPlaying(false)
    setHistoryTick((t) => t + 1)
  }

  /** Re-apply the current preset's defaults (custom → the sheet default). */
  const resetDesign = () => {
    const key = designRef.current.preset
    const fresh = key === 'custom' ? defaultDesign() : presetDesign(key)
    commitDesign(fresh)
    setPlaying(false)
    showToast(
      key === 'custom'
        ? 'ডিফল্ট ডিজাইনে (শিট) ফেরা হয়েছে'
        : `${(INFO[key] ?? INFO.custom).t} — ডিফল্টে ফেরা হয়েছে`,
    )
  }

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
  // Batch 3: name the preset/structure instead of the generic layout text
  // ("Rib (C)" for a single-jersey layout). A known preset shows its own
  // title; a custom design falls back to the layout-based text.
  // Defensive: an unknown preset key (e.g. from an old share link) must
  // never crash the UI — fall back to the custom/sheet guide entry.
  const presetInfo = INFO[design.preset] ?? INFO.custom
  const typeText =
    design.preset === 'custom' ? stats.typeText : presetInfo.t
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
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        // Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z redo. The INPUT/SELECT/
        // TEXTAREA guard above keeps this out of text fields, so native
        // in-field undo still works while typing.
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault()
        redo()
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
      updateDesign((d) => ({ ...d, preset: 'custom' }))
      return
    }
    commitDesign(presetDesign(key))
    setPlaying(false)
    showToast(`${(INFO[key] ?? INFO.custom).t} লোড হয়েছে`)
  }

  const patchDesign = (patch: Partial<DesignState>, mark = false) => {
    // mark=true comes from the layout/butt text fields — coalesce keystrokes.
    updateDesign((d) => {
      const next = { ...d, ...patch }
      return mark ? markCustom(next) : next
    }, mark)
  }

  const changeFeeders = (n: number) => {
    const next = clamp(n, 1, 18)
    updateDesign((d) => {
      const cams = [...d.cams]
      const last: Cam = cams[cams.length - 1] ?? {
        d1: 'K', d2: 'K', c1: 'K', c2: 'K', c3: 'K', color: BASE_COLOR, label: '',
        ...DEFAULT_YARN,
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
    updateDesign((d) => {
      const cams = d.cams.map((cam, i) =>
        i === feeder ? { ...cam, [key]: NEXT[cam[key] as CamAction] } : cam,
      )
      return markCustom({ ...d, cams })
    })
  }

  const setFeederYarn = (
    feeder: number,
    patch: Partial<Pick<Cam, 'countValue' | 'countUnit' | 'stitchLengthMm'>>,
  ) => {
    // Number-field typing fires per keystroke — coalesce into one step.
    updateDesign((d) => {
      const cams = d.cams.map((cam, i) =>
        i === feeder ? { ...cam, ...patch } : cam,
      )
      return markCustom({ ...d, cams })
    }, true)
  }

  const cycleColumn = (key: CamKey) => {
    updateDesign((d) => {
      if (d.cams.length === 0) return d
      const nextVal = NEXT[d.cams[0][key] as CamAction]
      const cams = d.cams.map((cam) => ({ ...cam, [key]: nextVal }))
      return markCustom({ ...d, cams })
    })
    showToast('কলামের সব ক্যাম বদলে গেছে')
  }

  const setAll = (v: CamAction) => {
    updateDesign((d) => ({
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
        commitDesign(d)
        setPlaying(false)
        showToast('ডিজাইন ইমপোর্ট হয়েছে')
      })
      .catch(() => showToast('ফাইল পড়া যায়নি'))
  }

  /** Shared download helper (Batch 3 exports). */
  function downloadFile(name: string, blob: Blob) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    URL.revokeObjectURL(url)
  }

  /** (Batch 3) SVG export of the 2D stitch map — the live #stitch-svg,
   * serialized as a standalone .svg file (xmlns added for standalone use). */
  function exportSvg() {
    const svg = document.getElementById('stitch-svg') as unknown as SVGSVGElement | null
    if (!svg) {
      showToast('SVG এক্সপোর্টের জন্য স্টিচ ম্যাপ পাওয়া যায়নি')
      return
    }
    let xml = new XMLSerializer().serializeToString(svg)
    if (!xml.includes('xmlns=')) {
      xml = xml.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
    }
    downloadFile(
      `knitsim-stitchmap-${design.preset}.svg`,
      new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }),
    )
    showToast('SVG ফাইল ডাউনলোড হয়েছে')
  }

  /** (Batch 3) CSV export of the cam chart: one row per feeder with the
   * D1/D2/C1/C2/C3 cam actions (K/T/M) plus that feeder's yarn count,
   * stitch length and colour. UTF-8 BOM so Excel opens Bangla labels. */
  function exportCsv() {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
    const header = [
      'Feeder', 'Label', 'Colour', 'Count', 'Stitch Length (mm)',
      'D1', 'D2', 'C1', 'C2', 'C3',
    ]
    const rows = design.cams.map((cam, i) => [
      String(i + 1),
      cam.label || `Feeder ${i + 1}`,
      cam.color,
      `${cam.countValue} ${cam.countUnit}`,
      String(cam.stitchLengthMm),
      cam.d1, cam.d2, cam.c1, cam.c2, cam.c3,
    ])
    const csv = `\uFEFF${[header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n')}`
    downloadFile(
      `knitsim-camchart-${design.preset}.csv`,
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    )
    showToast('ক্যাম চার্ট CSV ডাউনলোড হয়েছে')
  }

  /** (Batch 3) PNG export of the 3D view. The R3F canvas runs with
   * preserveDrawingBuffer, so its pixels survive until toDataURL() reads
   * them — no blank image. Composited onto the theme background first
   * (the WebGL canvas itself is transparent). */
  function export3DPng() {
    const glCanvas = document.querySelector(
      '#three-canvas-wrap canvas',
    ) as HTMLCanvasElement | null
    if (!glCanvas || glCanvas.width === 0) {
      showToast('৩ডি PNG এক্সপোর্টের জন্য ৩ডি ভিউ পাওয়া যায়নি')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = glCanvas.width
    canvas.height = glCanvas.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = dark ? '#0E1116' : '#F7F5F0'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(glCanvas, 0, 0)
    const a = document.createElement('a')
    a.download = `knitsim-3d-${design.preset}.png`
    a.href = canvas.toDataURL('image/png')
    a.click()
    showToast('৩ডি PNG ডাউনলোড হয়েছে')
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
      {/* Nav — mobile: icon-only actions (40px targets) + overflow menu for the rest */}
      <header className="sticky top-0 z-20 border-b border-outline bg-white/95 backdrop-blur dark:border-ink-outline dark:bg-ink-surface/95">
        <div className="mx-auto flex max-w-[1440px] min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cobalt to-cobalt-bright text-white dark:from-cobalt-bright dark:to-cobalt-soft">
              <KnitLoopIcon size={22} />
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
            <SaveIcon size={17} /> <span className="hidden md:inline">সেভ</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            title="ডিজাইনের শেয়ার লিংক কপি করুন"
            aria-label="শেয়ার করুন"
            className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg border border-outline px-2.5 text-xs font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
          >
            <ShareIcon size={17} /> <span className="hidden md:inline">শেয়ার</span>
          </button>
          <button
            type="button"
            onClick={exportPng}
            title="PNG ইমেজ ডাউনলোড"
            aria-label="PNG ডাউনলোড"
            className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg border border-outline px-2.5 text-xs font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
          >
            <ImageIcon size={17} /> <span className="hidden md:inline">PNG</span>
          </button>
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            title="থিম পরিবর্তন"
            aria-label="থিম পরিবর্তন"
            className="flex h-10 min-w-10 items-center justify-center rounded-lg border border-outline px-2.5 text-sm font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
          >
            {dark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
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
              <MoreIcon size={18} />
            </button>
            {menuOpen ? (
              <div className="absolute right-0 top-11 z-30 w-56 rounded-xl border border-outline bg-white p-1.5 shadow-lg dark:border-ink-outline dark:bg-ink-surface">
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); handleExportJson() }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
                >
                  <DownloadIcon size={16} className="mr-2 inline-block align-[-3px]" />JSON ডাউনলোড
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); fileRef.current?.click() }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
                >
                  <UploadIcon size={16} className="mr-2 inline-block align-[-3px]" />JSON ডিজাইন খুলুন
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

      <main className="mx-auto w-full max-w-[1440px] min-w-0 px-3 py-4 sm:px-4 sm:py-6">
        {/* Hero */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-xl font-bold leading-snug tracking-tight sm:text-2xl">নিটিং ক্যাম সিমুলেটর ও ফেব্রিক স্টুডিও</h1>
            <p className="text-sm text-onsurface-variant dark:text-ink-variant">
              প্রতিটি ফিডারে ক্যাম সাজান, রিয়েল-টাইমে ফেব্রিকের গঠন ও স্পেসিফিকেশন দেখুন
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-outline bg-white px-3 py-1.5 font-semibold shadow-sm dark:border-ink-outline dark:bg-ink-surface">
              রিপিট: {design.F} কোর্স × {repeatWales} ওয়েল
            </span>
            <span className="rounded-full border border-outline bg-white px-3 py-1.5 font-semibold shadow-sm dark:border-ink-outline dark:bg-ink-surface">
              টাইপ: {typeText}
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
              typeText={typeText}
            />
            <CalculatorPanel design={design} totalCourses={total} />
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
                // Colour-picker drags fire continuously — coalesce.
                updateDesign((d) => ({
                  ...d,
                  cams: d.cams.map((cam, idx) => (idx === i ? { ...cam, color } : cam)),
                }), true)
              }
              onYarn={setFeederYarn}
              onAllKnit={() => setAll('K')}
              onAllMiss={() => setAll('M')}
              onMirror={(v) => patchDesign({ mirror: v })}
              canUndo={pastRef.current.length > 0}
              canRedo={futureRef.current.length > 0}
              onUndo={undo}
              onRedo={redo}
              onReset={resetDesign}
            />
          </div>

          {/* Column 3: preview */}
          <div className="min-w-0 space-y-4 xl:col-span-5">
            <section className="rounded-2xl border border-outline bg-white p-3 shadow-sm sm:p-4 dark:border-ink-outline dark:bg-ink-surface">
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold tracking-tight">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cobalt text-xs text-white dark:bg-cobalt-bright">৩</span>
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
                  <SkipBackIcon size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => (playing ? setPlaying(false) : startPlay())}
                  className="flex h-11 items-center gap-1.5 rounded-lg bg-vermilion px-4 text-sm font-semibold text-white hover:bg-[#9f1b1b]"
                >
                  {playing ? (
                    <>
                      <PauseIcon size={15} /> থামান
                    </>
                  ) : (
                    <>
                      <PlayIcon size={15} /> ধাপে ধাপে
                    </>
                  )}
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
                  <SkipForwardIcon size={18} />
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
                  <option value="realistic">বাস্তবসম্মত ৩ডি</option>
                  <option value="cad">টেকনিক্যাল সিএডি</option>
                  <option value="shadow">শ্যাডো স্টিচ</option>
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
                  <RouteIcon size={16} className="shrink-0" /> সুতার পথ দেখান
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

              {/* Batch 3 exports: 3D PNG + stitch-map SVG + cam-chart CSV.
                  The header PNG button still exports the 2D map as PNG. */}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={export3DPng}
                  title="৩ডি ভিউয়ের PNG ডাউনলোড"
                  className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg border border-outline px-3 text-xs font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
                >
                  <ImageIcon size={16} /> ৩ডি PNG
                </button>
                <button
                  type="button"
                  onClick={exportSvg}
                  title="স্টিচ ম্যাপের SVG ফাইল ডাউনলোড"
                  className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg border border-outline px-3 text-xs font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
                >
                  <FileCodeIcon size={16} /> SVG ডাউনলোড
                </button>
                <button
                  type="button"
                  onClick={exportCsv}
                  title="ক্যাম চার্টের CSV ফাইল ডাউনলোড"
                  className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg border border-outline px-3 text-xs font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
                >
                  <TableIcon size={16} /> CSV (ক্যাম চার্ট)
                </button>
              </div>

              <ul className="mt-3 space-y-1 text-sm">
                {warnings.length === 0 ? (
                  <li className="flex items-start gap-2 rounded-lg bg-paper-low px-3 py-2 text-[#166534] dark:bg-ink-low dark:text-[#86efac]">
                    <CheckIcon size={16} className="mt-0.5 shrink-0" />
                    <span>কোনো প্রযুক্তিগত ঝুঁকি ধরা পড়েনি। ডিজাইন নিরাপদ।</span>
                  </li>
                ) : (
                  warnings.map((w, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 rounded-lg bg-paper-low px-3 py-2 text-[#92400e] dark:bg-ink-low dark:text-[#fcd34d]"
                    >
                      <AlertIcon size={16} className="mt-0.5 shrink-0" />
                      <span>{w}</span>
                    </li>
                  ))
                )}
              </ul>
            </section>
          </div>
        </div>

        <footer className="mt-6 border-t border-outline pt-3 text-xs text-onsurface-variant dark:border-ink-outline dark:text-ink-variant">
          <p className="mb-2">
            <AlertIcon size={14} className="mr-1 inline-block align-[-2px]" />
            <b>টেক্সটাইল বিজ্ঞপ্তি:</b> এটি ভিজ্যুয়াল ডিজাইন ও স্ট্রাকচার বোঝার সিএডি টুল।
            সুতার টেনশন, স্ট্রেচ রিকভারি বা বাস্তব GSM ল্যাব ক্যালিব্রেশন সাপেক্ষ।
          </p>
          {/* Keyboard shortcuts are desktop-only — hidden on touch/small screens. */}
          <p className="hidden md:block">
            <kbd className="rounded border border-outline bg-paper-low px-1.5 py-0.5 dark:border-ink-outline dark:bg-ink-container">Space</kbd> প্লে · <kbd className="rounded border border-outline bg-paper-low px-1.5 py-0.5 dark:border-ink-outline dark:bg-ink-container">1-3</kbd> ভিউ ·{' '}
            <kbd className="rounded border border-outline bg-paper-low px-1.5 py-0.5 dark:border-ink-outline dark:bg-ink-container">D</kbd> থিম · <kbd className="rounded border border-outline bg-paper-low px-1.5 py-0.5 dark:border-ink-outline dark:bg-ink-container">E</kbd> এক্সপোর্ট ·{' '}
            <kbd className="rounded border border-outline bg-paper-low px-1.5 py-0.5 dark:border-ink-outline dark:bg-ink-container">Ctrl+Z</kbd> আনডু · <kbd className="rounded border border-outline bg-paper-low px-1.5 py-0.5 dark:border-ink-outline dark:bg-ink-container">Ctrl+Y</kbd> রিডু ·{' '}
            <kbd className="rounded border border-outline bg-paper-low px-1.5 py-0.5 dark:border-ink-outline dark:bg-ink-container">←</kbd>
            <kbd className="rounded border border-outline bg-paper-low px-1.5 py-0.5 dark:border-ink-outline dark:bg-ink-container">→</kbd> কোর্স
          </p>
          <p className="md:hidden">মোবাইলে: ৩ডি ঘোরাতে ড্র্যাগ করুন, জুম করতে পিঞ্চ করুন।</p>
        </footer>
      </main>

      {toast ? (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-center gap-2 rounded-xl border border-ink-high bg-ink px-4 py-3 text-sm font-medium text-white shadow-xl"
        >
          <CheckIcon size={16} className="shrink-0 text-[#86efac]" />
          <span>{toast}</span>
        </div>
      ) : null}
    </div>
  )
}
