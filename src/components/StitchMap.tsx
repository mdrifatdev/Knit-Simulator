import { useMemo, useState } from 'react'
import { PinIcon } from './icons'
import type { Cam, Needle, RenderStyle, ViewMode } from '../lib/knit'
import { ACTION_NAME, MAX_SVG_STITCHES, action, courseCap, yarnPathColor } from '../lib/knit'

export interface HoverInfo {
  x: number
  y: number
  text: string
}

interface Props {
  model: Needle[]
  cams: Cam[]
  view: ViewMode
  upto: number
  total: number
  zoom: number
  renderStyle: RenderStyle
  mirror: boolean
  repeatWales: number
  feederCount: number
  dark: boolean
  yarnPathFeeder: number | null
}

function stitchPath(
  kind: 'K' | 'T' | 'M',
  x: number,
  y: number,
  w: number,
  h: number,
): string {
  if (kind === 'K') {
    // Classic knit loop: a V with a rounded head.
    return `M ${x + 2} ${y + h - 3} L ${x + w / 2} ${y + 4} L ${x + w - 2} ${y + h - 3}`
  }
  if (kind === 'T') {
    // Tuck: a shallow held loop + the horizontal tuck bar.
    return `M ${x + 3} ${y + h - 3} Q ${x + 3} ${y + 5} ${x + w / 2} ${y + 5} Q ${x + w - 3} ${y + 5} ${x + w - 3} ${y + h - 3}`
  }
  // Miss: a dashed float.
  return `M ${x + 2} ${y + h / 2} L ${x + w - 2} ${y + h / 2}`
}

/**
 * 2D stitch map as SVG (v3, NEW — v2 drew this on a <canvas>).
 * Crisp at any zoom; every stitch is hoverable/clickable and reports
 * its course, feeder, wale, needle bed and knit/tuck/miss.
 * Courses run bottom → top, exactly like v2's canvas.
 */
export default function StitchMap({
  model,
  cams,
  view,
  upto,
  total,
  zoom,
  renderStyle,
  mirror,
  repeatWales,
  feederCount,
  dark,
  yarnPathFeeder,
}: Props) {
  const [hover, setHover] = useState<HoverInfo | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)

  const cols = useMemo(() => {
    if (view === 'face') return model.filter((m) => m.cyl)
    if (view === 'back') return model.filter((m) => m.dial)
    return model
  }, [model, view])

  // Batch 3: no flat course cap — only a stitch budget (see knit.ts).
  // All presets render in full; only genuinely huge designs are capped.
  const cap = useMemo(
    () => courseCap(total, Math.max(1, cols.length), MAX_SVG_STITCHES),
    [total, cols.length],
  )
  const shown = Math.min(upto, cap.shown, total)
  const cellW = Math.round(24 * zoom)
  const cellH = Math.round((view === 'map' ? 34 : 24) * zoom)
  const gutter = 36
  const width = gutter + cols.length * cellW + 4
  const height = shown * cellH + 8
  const isMap = view === 'map'
  const strokeW = renderStyle === 'cad' ? 1.8 : 3

  const hoverText = (
    course: number,
    feeder: number,
    m: Needle,
    act: string,
  ): string => {
    const bed = m.ch === 'C' ? 'সিলিন্ডার' : m.ch === 'D' ? 'ডায়াল' : 'উভয় (B)'
    const actName =
      act === 'K' ? 'নিট (∧)' : act === 'T' ? 'টাক (∨)' : act === 'মিস (—)'
    return `কোর্স ${course + 1} (F${feeder + 1}) · ওয়েল ${m.p + 1} (${bed}) → ${actName}`
  }

  // Yarn-path polyline: the chosen feeder's yarn, course by course,
  // across every wale, up to the current playback position.
  const yarnPoints = useMemo(() => {
    if (yarnPathFeeder === null) return ''
    const pts: string[] = []
    for (let c = 0; c < shown; c++) {
      if (c % feederCount !== yarnPathFeeder) continue
      const y = (shown - 1 - c) * cellH + cellH / 2 + 4
      cols.forEach((_m, i) => {
        pts.push(`${gutter + i * cellW + cellW / 2},${y}`)
      })
    }
    return pts.join(' ')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yarnPathFeeder, shown, feederCount, cols, cellW, cellH])

  const onEnter = (e: React.MouseEvent, text: string) => {
    const rect = (e.currentTarget as SVGGElement).ownerSVGElement?.getBoundingClientRect()
    if (!rect) return
    setHover({ x: e.clientX - rect.left, y: e.clientY - rect.top, text })
  }

  // Tap (touch) support: mouse hover never fires on a phone, so a tap
  // pins the same stitch detail that a click shows on desktop.
  const onTap = (text: string) => setPinned(text)

  return (
    <div className="relative">
      <div className="max-h-[520px] overflow-auto rounded-xl border border-outline bg-white dark:border-ink-outline dark:bg-ink">
        <svg
          id="stitch-svg"
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="স্টিচ ম্যাপ"
          className="block"
          style={{ background: dark ? '#0E1116' : '#F7F5F0' }}
        >
          {/* grid lines */}
          {Array.from({ length: shown + 1 }, (_, r) => (
            <line
              key={`r${r}`}
              x1={gutter}
              x2={width}
              y1={r * cellH + 4}
              y2={r * cellH + 4}
              stroke={dark ? '#262C38' : '#E7E2D6'}
              strokeWidth={r % feederCount === 0 ? 1.2 : 0.6}
            />
          ))}

          {/* active (current playback) course highlight */}
          {upto <= shown && upto >= 1 ? (
            <rect
              x={gutter}
              y={(shown - upto) * cellH + 4}
              width={cols.length * cellW}
              height={cellH}
              fill="#1D4ED8"
              opacity={0.12}
            />
          ) : null}

          {/* repeat box: first F courses × first repeatWales wales */}
          {repeatWales > 0 && feederCount <= shown ? (
            <rect
              x={gutter + 1}
              y={(shown - feederCount) * cellH + 5}
              width={repeatWales * cellW - 2}
              height={feederCount * cellH - 2}
              fill="none"
              stroke="#1D4ED8"
              strokeWidth={1.6}
              strokeDasharray="5 4"
            />
          ) : null}

          {/* stitches */}
          {Array.from({ length: shown }, (_, c) => {
            const feeder = c % feederCount
            const cam = cams[feeder]
            if (!cam) return null
            const y = (shown - 1 - c) * cellH + 4
            return (
              <g key={`c${c}`}>
                <text
                  x={gutter - 5}
                  y={y + cellH / 2 + 3}
                  textAnchor="end"
                  fontSize={9}
                  fill={dark ? '#A7AEC0' : '#4B5563'}
                >
                  F{feeder + 1}
                </text>
                {cols.map((m, i) => {
                  const x = gutter + i * cellW
                  if (!isMap) {
                    const act =
                      view === 'face'
                        ? m.cyl
                          ? action(cam, 'cyl', m.cyl)
                          : 'M'
                        : m.dial
                          ? action(cam, 'dial', m.dial)
                          : 'M'
                    const text = hoverText(c, feeder, m, act)
                    return (
                      <g
                        key={i}
                        onMouseEnter={(e) => onEnter(e, text)}
                        onMouseMove={(e) => onEnter(e, text)}
                        onMouseLeave={() => setHover(null)}
                        onClick={() => setPinned(text)}
                        onTouchStart={() => onTap(text)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={x + 1}
                          y={y + 1}
                          width={cellW - 2}
                          height={cellH - 2}
                          fill={act === 'M' ? (dark ? '#262C38' : '#E7E2D6') : 'transparent'}
                          opacity={act === 'M' ? 0.5 : 1}
                        />
                        {renderStyle === 'shadow' && act !== 'M' ? (
                          <path
                            d={stitchPath(act, x + 1.5, y + 1.5, cellW, cellH)}
                            fill="none"
                            stroke="rgba(15,23,42,0.35)"
                            strokeWidth={strokeW}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        ) : null}
                        <path
                          d={stitchPath(act, x, y, cellW, cellH)}
                          fill="none"
                          stroke={cam.color}
                          strokeWidth={strokeW}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray={act === 'M' ? '3 3' : undefined}
                          opacity={act === 'M' ? 0.6 : 1}
                        />
                        {act === 'T' ? (
                          <line
                            x1={x + 2}
                            x2={x + cellW - 2}
                            y1={y + cellH * 0.45}
                            y2={y + cellH * 0.45}
                            stroke={cam.color}
                            strokeWidth={strokeW * 0.8}
                            strokeLinecap="round"
                          />
                        ) : null}
                      </g>
                    )
                  }
                  // Map (CAD) view: dial on top half, cylinder on bottom half.
                  const half = cellH / 2
                  const dAct = m.dial ? action(cam, 'dial', m.dial) : null
                  const cAct = m.cyl ? action(cam, 'cyl', m.cyl) : null
                  const text = `কোর্স ${c + 1} (F${feeder + 1}) · ওয়েল ${m.p + 1} → D:${
                    dAct ? ACTION_NAME[dAct] : '—'
                  } C:${cAct ? ACTION_NAME[cAct] : '—'}`
                  const cellFill = (a: 'K' | 'T' | 'M' | null) =>
                    a === 'K' ? cam.color : a === 'T' ? cam.color : dark ? '#262C38' : '#E7E2D6'
                  return (
                    <g
                      key={i}
                      onMouseEnter={(e) => onEnter(e, text)}
                      onMouseMove={(e) => onEnter(e, text)}
                      onMouseLeave={() => setHover(null)}
                      onClick={() => setPinned(text)}
                      onTouchStart={() => onTap(text)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={x + 1}
                        y={y + 1}
                        width={cellW - 2}
                        height={half - 1}
                        fill={cellFill(dAct)}
                        opacity={dAct === 'T' ? 0.55 : dAct === 'K' ? 0.9 : 0.5}
                      />
                      <rect
                        x={x + 1}
                        y={y + half}
                        width={cellW - 2}
                        height={half - 1}
                        fill={cellFill(cAct)}
                        opacity={cAct === 'T' ? 0.55 : cAct === 'K' ? 0.9 : 0.5}
                      />
                      <text
                        x={x + cellW / 2}
                        y={y + half / 2 + 3}
                        textAnchor="middle"
                        fontSize={8}
                        fill={dark ? '#E8EAF0' : '#14171C'}
                      >
                        {dAct ? (mirror ? (dAct === 'K' ? '∨' : dAct === 'T' ? '∧' : '—') : dAct === 'K' ? '∧' : dAct === 'T' ? '∨' : '—') : ''}
                      </text>
                      <text
                        x={x + cellW / 2}
                        y={y + half + half / 2 + 3}
                        textAnchor="middle"
                        fontSize={8}
                        fill={dark ? '#E8EAF0' : '#14171C'}
                      >
                        {cAct ? (cAct === 'K' ? '∧' : cAct === 'T' ? '∨' : '—') : ''}
                      </text>
                    </g>
                  )
                })}
              </g>
            )
          })}

          {/* yarn path overlay */}
          {yarnPoints ? (
            <polyline
              points={yarnPoints}
              fill="none"
              stroke={yarnPathColor(dark)}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="7 5"
              className="yarn-path-anim pointer-events-none"
              opacity={0.95}
            />
          ) : null}
        </svg>
      </div>

      {/* hover tooltip / pinned stitch detail */}
      {hover ? (
        <div
          className="pointer-events-none absolute z-10 max-w-[calc(100%-16px)] rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg"
          style={{ left: Math.min(hover.x + 12, 260), top: Math.max(hover.y - 8, 8) }}
        >
          {hover.text}
        </div>
      ) : null}
      {pinned ? (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-cobalt-container px-2.5 py-1.5 text-xs font-medium text-cobalt-on-container dark:bg-cobalt-on-container dark:text-cobalt-container">
          <PinIcon size={14} className="mt-0.5 shrink-0" />
          <span>{pinned}</span>
        </p>
      ) : null}
      {cap.capped ? (
        <p className="mt-1 text-[11px] text-onsurface-variant dark:text-ink-variant">
          2D ম্যাপে প্রথম {cap.shown} কোর্স দেখানো হচ্ছে (মোট {total} কোর্স) —
          ডিজাইনটি অনেক বড় ({total} কোর্স × {cols.length} সুই ={' '}
          {(total * cols.length).toLocaleString('en-US')} স্টিচ, {MAX_SVG_STITCHES.toLocaleString('en-US')} স্টিচের
          বাজেট পেরিয়ে গেছে), তাই পারফরম্যান্সের জন্য ক্যাপ করা হয়েছে।
        </p>
      ) : null}
    </div>
  )
}
