import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  DownloadIcon,
  FileCodeIcon,
  HelpIcon,
  ImageIcon,
  KnitLoopIcon,
  MoonIcon,
  MoreIcon,
  PauseIcon,
  PlayIcon,
  ResetIcon,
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

const STEPS = [
  { n: 1, label: 'ফেব্রিক বাছুন', target: 'step-1' },
  { n: 2, label: 'ক্যাম সাজান', target: 'step-2' },
  { n: 3, label: 'ফেব্রিক দেখুন', target: 'step-3' },
  { n: 4, label: 'হিসাব দেখুন', target: 'step-4' },
] as const

const ONBOARDING = [
  {
    title: 'ফেব্রিক বাছুন',
    body: 'তৈরি ১৫টি ফেব্রিক থেকে একটা বাছুন — রিব, জার্সি, জ্যাকার্ড, মেশ… বাছলেই ক্যাম আর সুতার রং নিজে নিজে সেজে যাবে।',
  },
  {
    title: 'ক্যাম সাজান',
    body: 'ঘরে ট্যাপ করে বদলান — ∧ নিট মানে লুপ বানায়, ∨ টাক মানে সুতা ধরে রাখে, — মিস মানে সুতা নেয় না, ফাঁকা থাকে।',
  },
  {
    title: 'প্লে করে ফেব্রিক বানান',
    body: 'লাল বোতাম চাপুন আর দেখুন ফেব্রিক কীভাবে তৈরি হয় — ২ডি ম্যাপ আর আসল ৩ডি লুপ, দুইভাবেই।',
  },
]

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
  const [yarnBoxOpen, setYarnBoxOpen] = useState(false)
  const [yarnFeeder, setYarnFeeder] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  // Guided flow: which of the 1→2→3→4 steps the user is on. Never locked —
  // any step can be tapped at any time, and interacting with a section
  // moves the marker there.
  const [step, setStep] = useState(1)
  // First-run onboarding, stored in localStorage (key knitsim-v3-onboarding).
  const [onboardingOpen, setOnboardingOpen] = useState(
    () =>
      typeof window !== 'undefined' &&
      localStorage.getItem('knitsim-v3-onboarding') !== 'seen',
  )
  const [onboardingPage, setOnboardingPage] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  const goToStep = (n: number) => {
    setStep(n)
    document.getElementById(`step-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const dismissOnboarding = () => {
    localStorage.setItem('knitsim-v3-onboarding', 'seen')
    setOnboardingOpen(false)
  }

  const showOnboardingAgain = () => {
    setOnboardingPage(0)
    setOnboardingOpen(true)
  }

  // --- Undo / Redo history (Batch 2) -------------------------------------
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
    setStep(2)
    showToast(`${(INFO[key] ?? INFO.custom).t} লোড হয়েছে — এবার ক্যাম সাজান`)
  }

  const patchDesign = (patch: Partial<DesignState>, mark = false) => {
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
    setStep(3)
  }

  const setFeederYarn = (
    feeder: number,
    patch: Partial<Pick<Cam, 'countValue' | 'countUnit' | 'stitchLengthMm'>>,
  ) => {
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
    setStep(3)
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
    setStep(3)
    showToast(v === 'K' ? 'সব ক্যাম নিট (∧) এ সেট হয়েছে' : 'সব ক্যাম মিস (—) এ সেট হয়েছে')
  }

  // --- Save / Load / Share / Export / Import ---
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
    setStep(3)
    // Celebrate the very first Play (once per browser).
    if (!localStorage.getItem('knitsim-v3-first-play')) {
      localStorage.setItem('knitsim-v3-first-play', 'done')
      showToast('অভিনন্দন! আপনার ফেব্রিক তৈরি হচ্ছে')
    }
  }

  const viewHints: Record<ViewMode, string> = {
    face: 'সামনের দিক (Cylinder Loops): নিচ থেকে উপরে কোর্স বাড়ছে।',
    back: 'পেছনের দিক (Dial Loops): ডায়াল সুইয়ের লুপ। ফাঁকা ঘর = মিস।',
    map: 'সুই-ম্যাপ (CAD Mode): উপরে ডায়াল, নিচে সিলিন্ডার।',
  }

  return (
    <div className="min-h-screen">
      {/* Header — at most 3 visible actions: Save, theme, ⋯ menu.
          Everything else (Share, PNG/SVG/CSV/3D PNG, JSON, Reset,
          onboarding) lives in the ⋯ menu. */}
      <header className="sticky top-0 z-20 border-b border-outline bg-white/95 backdrop-blur dark:border-ink-outline dark:bg-ink-surface/95">
        <div className="mx-auto flex max-w-[1440px] min-w-0 items-center gap-x-1.5 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cobalt text-white dark:bg-cobalt-bright">
              <KnitLoopIcon size={22} />
            </span>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-base font-bold">KnitSim</div>
              <div className="hidden text-[11px] text-onsurface-variant min-[400px]:block dark:text-ink-variant">নিটিং ক্যাম সিমুলেটর</div>
            </div>
          </div>
          <div className="min-w-2 flex-1" />
          <button
            type="button"
            onClick={handleSave}
            title="ডিজাইন এই ব্রাউজারে সেভ করুন"
            aria-label="সেভ করুন"
            className="flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-outline px-3 text-sm font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
          >
            <SaveIcon size={17} /> <span className="hidden md:inline">সেভ</span>
          </button>
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            title="থিম পরিবর্তন"
            aria-label="থিম পরিবর্তন"
            className="flex h-11 min-w-11 items-center justify-center rounded-lg border border-outline px-3 text-sm font-semibold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
          >
            {dark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
          </button>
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
              className="flex h-11 min-w-11 items-center justify-center rounded-lg border border-outline px-3 text-sm font-bold hover:bg-paper-low dark:border-ink-outline dark:hover:bg-ink-container"
            >
              <MoreIcon size={18} />
            </button>
            {menuOpen ? (
              <div className="absolute right-0 top-12 z-30 max-h-[70vh] w-64 overflow-auto rounded-xl border border-outline bg-white p-1.5 shadow-lg dark:border-ink-outline dark:bg-ink-surface">
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); handleShare() }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
                >
                  <ShareIcon size={16} className="mr-2 inline-block align-[-3px]" />শেয়ার লিংক কপি করুন
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); exportPng() }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
                >
                  <ImageIcon size={16} className="mr-2 inline-block align-[-3px]" />২ডি PNG ডাউনলোড
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); export3DPng() }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
                >
                  <ImageIcon size={16} className="mr-2 inline-block align-[-3px]" />৩ডি PNG ডাউনলোড
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); exportSvg() }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
                >
                  <FileCodeIcon size={16} className="mr-2 inline-block align-[-3px]" />SVG ডাউনলোড
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); exportCsv() }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
                >
                  <TableIcon size={16} className="mr-2 inline-block align-[-3px]" />CSV (ক্যাম চার্ট) ডাউনলোড
                </button>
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
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); resetDesign() }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
                >
                  <ResetIcon size={16} className="mr-2 inline-block align-[-3px]" />ডিফল্ট ডিজাইনে ফিরুন
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); showOnboardingAgain() }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-paper-low dark:hover:bg-ink-container"
                >
                  <HelpIcon size={16} className="mr-2 inline-block align-[-3px]" />শুরুর নির্দেশনা আবার দেখান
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

      {/* Guided step bar — sticky under the header on every screen.
          Tapping a step jumps to that section; the current step is
          filled cobalt. Never locked: any step is always tappable. */}
      <nav
        aria-label="ধাপ"
        className="sticky top-[57px] z-10 border-b border-outline bg-paper/95 backdrop-blur dark:border-ink-outline dark:bg-ink/95"
      >
        <div className="mx-auto flex max-w-[1440px] gap-2 overflow-x-auto px-3 py-2 sm:px-4">
          {STEPS.map((s) => (
            <button
              key={s.n}
              type="button"
              onClick={() => goToStep(s.n)}
              aria-current={step === s.n ? 'step' : undefined}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-full px-3 text-sm font-semibold whitespace-nowrap ${
                step === s.n
                  ? 'bg-cobalt text-white dark:bg-cobalt-bright'
                  : 'border border-outline bg-white text-onsurface-variant hover:bg-paper-low dark:border-ink-outline dark:bg-ink-surface dark:text-ink-variant dark:hover:bg-ink-container'
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  step === s.n
                    ? 'bg-white text-cobalt dark:bg-ink dark:text-cobalt-soft'
                    : 'bg-cobalt-container text-cobalt-on-container dark:bg-cobalt-on-container dark:text-cobalt-container'
                }`}
              >
                {s.n}
              </span>
              {s.label}
            </button>
          ))}
          <span className="ml-auto hidden shrink-0 items-center text-xs text-onsurface-variant sm:flex dark:text-ink-variant">
            {typeText}
          </span>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-[1440px] min-w-0 px-3 py-4 sm:px-4 sm:py-6">
        {/* Hero — one goal, one line. */}
        <div className="mb-4">
          <h1 className="text-xl font-bold leading-snug tracking-tight sm:text-2xl">নিটিং ক্যাম সিমুলেটর</h1>
          <p className="text-sm text-onsurface-variant dark:text-ink-variant">
            ফেব্রিক বাছুন, ক্যাম সাজান, প্লে চাপুন — ফেব্রিক তৈরি হতে দেখুন।
          </p>
        </div>

        <div className="grid gap-4 xl:grid-cols-12">
          {/* Preview FIRST on mobile (order-1), right + larger on desktop. */}
          <div
            className="order-1 min-w-0 space-y-4 xl:order-2 xl:col-span-7"
            onClickCapture={() => setStep(3)}
          >
            <section
              id="step-3"
              className="scroll-mt-32 rounded-2xl border border-outline bg-white p-4 shadow-sm dark:border-ink-outline dark:bg-ink-surface"
            >
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold tracking-tight">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cobalt text-xs text-white dark:bg-cobalt-bright">৩</span>
                ফেব্রিক দেখুন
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
                    onClick={() => { setView(v); setStep(3) }}
                    aria-pressed={view === v}
                    className={`min-h-11 min-w-0 flex-1 rounded-lg px-1 py-2.5 text-[11px] font-semibold leading-tight sm:px-2 sm:py-2 sm:text-xs ${
                      view === v
                        ? 'bg-white text-cobalt shadow dark:bg-ink-surface dark:text-cobalt-soft'
                        : 'text-onsurface-variant dark:text-ink-variant'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* playback — big vermilion CTA in the thumb zone + slider */}
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false)
                    setUpto((u) => clamp(u - 1, 1, total))
                  }}
                  title="আগের কোর্স (−১)"
                  aria-label="আগের কোর্স"
                  className="flex h-12 w-12 items-center justify-center rounded-lg border border-outline text-sm dark:border-ink-outline"
                >
                  <SkipBackIcon size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => (playing ? setPlaying(false) : startPlay())}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-vermilion px-4 text-base font-semibold text-white hover:bg-[#9f1b1b] sm:flex-none sm:px-5"
                >
                  {playing ? (
                    <>
                      <PauseIcon size={16} /> থামান
                    </>
                  ) : (
                    <>
                      <PlayIcon size={16} /> প্লে করে ফেব্রিক বানান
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
                  className="flex h-12 w-12 items-center justify-center rounded-lg border border-outline text-sm dark:border-ink-outline"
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
                  className="h-11 max-w-full rounded-lg border border-outline bg-white px-2 py-2.5 text-xs dark:border-ink-outline dark:bg-ink-container"
                >
                  <option value="realistic">বাস্তবসম্মত ৩ডি</option>
                  <option value="cad">টেকনিক্যাল সিএডি</option>
                  <option value="shadow">শ্যাডো স্টিচ</option>
                </select>
                <label className="font-semibold text-onsurface-variant dark:text-ink-variant">জুম:</label>
                <select
                  value={String(zoom)}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="h-11 max-w-full rounded-lg border border-outline bg-white px-2 py-2.5 text-xs dark:border-ink-outline dark:bg-ink-container"
                >
                  <option value="1">১০০% সাধারণ</option>
                  <option value="1.5">১৫০% বড়</option>
                  <option value="2">২০০% অনেক বড়</option>
                </select>
                <label className="font-semibold text-onsurface-variant dark:text-ink-variant">গতি:</label>
                <select
                  value={String(speed)}
                  onChange={(e) => setSpeed(parseInt(e.target.value, 10))}
                  className="h-11 max-w-full rounded-lg border border-outline bg-white px-2 py-2.5 text-xs dark:border-ink-outline dark:bg-ink-container"
                >
                  <option value="450">ধীরগতি</option>
                  <option value="260">স্বাভাবিক</option>
                  <option value="120">দ্রুত</option>
                </select>
              </div>

              {/* yarn path — collapsed by default (secondary row) */}
              <div className="mb-3 rounded-xl border border-outline bg-vermilion-soft/60 dark:border-ink-outline dark:bg-vermilion-dark/40">
                <button
                  type="button"
                  onClick={() => setYarnBoxOpen((o) => !o)}
                  aria-expanded={yarnBoxOpen}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold"
                >
                  <span className="flex items-center gap-1.5">
                    <RouteIcon size={16} className="shrink-0" /> সুতার পথ দেখান
                  </span>
                  <ChevronIcon
                    size={16}
                    className={`shrink-0 transition-transform ${yarnBoxOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {yarnBoxOpen ? (
                  <div className="border-t border-outline px-3 py-2.5 text-xs dark:border-ink-outline">
                    <label className="flex cursor-pointer items-center gap-1.5 font-semibold">
                      <input
                        type="checkbox"
                        checked={yarnPathOn}
                        onChange={(e) => setYarnPathOn(e.target.checked)}
                        className="h-5 w-5 shrink-0 accent-vermilion"
                      />
                      একটি ফিডারের সুতার পথ চালু করুন
                    </label>
                    {yarnPathOn ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <label className="font-semibold text-onsurface-variant dark:text-ink-variant">ফিডার:</label>
                        <select
                          value={yarnFeeder}
                          onChange={(e) => setYarnFeeder(parseInt(e.target.value, 10))}
                          className="h-11 max-w-full rounded-lg border border-outline bg-white px-2 py-2.5 dark:border-ink-outline dark:bg-ink-container"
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
                      </div>
                    ) : (
                      <p className="mt-2 text-onsurface-variant dark:text-ink-variant">
                        একটি ফিডারের সুতা কোর্সের পর কোর্স কীভাবে যায়, তা দেখায়।
                      </p>
                    )}
                  </div>
                ) : null}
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

            <DesignGuide preset={design.preset} />
            <Hud
              totalCourses={total}
              wales={design.wales}
              repeat={`${repeatWales}×${design.F}`}
              stats={stats}
              typeText={typeText}
            />
          </div>

          {/* Controls on the left on desktop (steps 1 → 2 → 4), after the
              preview on mobile. */}
          <div className="order-2 min-w-0 space-y-4 xl:order-1 xl:col-span-5">
            <div onClickCapture={() => setStep(1)}>
              <MachineSetup
                design={design}
                onPreset={applyPreset}
                onChange={patchDesign}
                onFeeders={changeFeeders}
              />
            </div>
            <div onClickCapture={() => setStep(2)}>
              <CamMatrix
                cams={design.cams}
                mirror={design.mirror}
                presentKeys={presentKeys}
                activeFeeder={activeFeeder}
                onCycleCell={cycleCell}
                onCycleColumn={cycleColumn}
                onColor={(i, color) =>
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
            <div
              id="step-4"
              className="scroll-mt-32"
              onClickCapture={() => setStep(4)}
            >
              <CalculatorPanel design={design} totalCourses={total} />
            </div>
          </div>
        </div>

        <footer className="mt-6 border-t border-outline pt-3 text-xs text-onsurface-variant dark:border-ink-outline dark:text-ink-variant">
          <p className="mb-2">
            <AlertIcon size={14} className="mr-1 inline-block align-[-2px]" />
            <b>টেক্সটাইল বিজ্ঞপ্তি:</b> এটি ভিজ্যুয়াল ডিজাইন ও স্ট্রাকচার বোঝার সিএডি টুল।
            সুতার টেনশন, স্ট্রেচ রিকভারি বা বাস্তব GSM ল্যাব ক্যালিব্রেশন সাপেক্ষ।
          </p>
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

      {/* First-run onboarding — 3 steps, dismissable, Skip always visible. */}
      {onboardingOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="শুরুর নির্দেশনা"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
        >
          <div className="w-full max-w-sm rounded-2xl border border-outline bg-white p-4 shadow-xl dark:border-ink-outline dark:bg-ink-surface">
            <div className="mb-2 flex items-start justify-between gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cobalt-container text-cobalt-on-container dark:bg-cobalt-on-container dark:text-cobalt-container">
                <KnitLoopIcon size={20} />
              </span>
              <button
                type="button"
                onClick={dismissOnboarding}
                aria-label="বন্ধ করুন"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-outline dark:border-ink-outline"
              >
                <CloseIcon size={18} />
              </button>
            </div>
            <p className="text-xs font-semibold text-cobalt dark:text-cobalt-soft">
              ধাপ {onboardingPage + 1} / ৩
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight">
              {ONBOARDING[onboardingPage].title}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-onsurface-variant dark:text-ink-variant">
              {ONBOARDING[onboardingPage].body}
            </p>
            <div className="mt-3 flex justify-center gap-1.5">
              {ONBOARDING.map((_, i) => (
                <span
                  key={i}
                  className={`h-2 w-2 rounded-full ${i === onboardingPage ? 'bg-cobalt dark:bg-cobalt-bright' : 'bg-paper-high dark:bg-ink-high'}`}
                />
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={dismissOnboarding}
                className="flex h-11 flex-1 items-center justify-center rounded-lg border border-outline px-3 text-sm font-semibold dark:border-ink-outline"
              >
                এড়িয়ে যান
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onboardingPage < ONBOARDING.length - 1) {
                    setOnboardingPage((p) => p + 1)
                  } else {
                    dismissOnboarding()
                  }
                }}
                className="flex h-11 flex-1 items-center justify-center rounded-lg bg-cobalt px-3 text-sm font-semibold text-white dark:bg-cobalt-bright"
              >
                {onboardingPage < ONBOARDING.length - 1 ? 'পরের ধাপ' : 'শুরু করুন'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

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
