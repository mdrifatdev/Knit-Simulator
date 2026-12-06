import { useEffect, useMemo, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Cam, Needle, RenderStyle, ViewMode } from '../lib/knit'
import { MAX_3D_STITCHES, action, courseCap, yarnPathColor } from '../lib/knit'

interface Props {
  model: Needle[]
  cams: Cam[]
  view: ViewMode
  upto: number
  total: number
  renderStyle: RenderStyle
  dark: boolean
  yarnPathFeeder: number | null
}

interface LoopItem {
  x: number
  y: number
  z: number
  color: string
  yarn: boolean
}

/**
 * Real 3D loop geometry — v3, NEW.
 * v2's "3D" was a flat PlaneGeometry with a painted loop texture that
 * only wobbled. Here every stitch is a real tube:
 *  - knit: a full loop (∩ with long legs that interlock the row below)
 *  - tuck: a shallow held loop (short legs, no pull-through)
 *  - miss: a thin horizontal float behind the fabric
 * One TubeGeometry per stitch type is shared by an InstancedMesh, so
 * even the 18-feeder sheet (≈650 loops) is a single draw call per type.
 * 3D works on mobile too (low-poly there) — v2 disabled it entirely.
 */
function loopGeometry(
  kind: 'K' | 'T' | 'M',
  tubular: number,
  radial: number,
): THREE.TubeGeometry {
  const pts: THREE.Vector3[] =
    kind === 'K'
      ? [
          new THREE.Vector3(-0.52, -0.45, 0),
          new THREE.Vector3(-0.4, 0.05, 0.1),
          new THREE.Vector3(-0.24, 0.42, 0.14),
          new THREE.Vector3(0, 0.48, 0.1),
          new THREE.Vector3(0.24, 0.42, 0.14),
          new THREE.Vector3(0.4, 0.05, 0.1),
          new THREE.Vector3(0.52, -0.45, 0),
        ]
      : kind === 'T'
        ? [
            new THREE.Vector3(-0.48, -0.05, 0.02),
            new THREE.Vector3(-0.34, 0.28, 0.1),
            new THREE.Vector3(0, 0.34, 0.12),
            new THREE.Vector3(0.34, 0.28, 0.1),
            new THREE.Vector3(0.48, -0.05, 0.02),
          ]
        : [
            new THREE.Vector3(-0.52, 0, -0.06),
            new THREE.Vector3(0, 0.04, -0.06),
            new THREE.Vector3(0.52, 0, -0.06),
          ]
  const curve = new THREE.CatmullRomCurve3(pts)
  return new THREE.TubeGeometry(curve, tubular, kind === 'M' ? 0.035 : 0.075, radial, false)
}

/**
 * Tuck bar (Batch 3): a distinct horizontal bar across the top of the held
 * tuck loop, in the same yarn colour. The shallow tuck loop alone reads
 * too much like a small knit loop — the bar makes tuck unmistakable in 3D,
 * matching the tuck bar already drawn in the 2D stitch map. Local coords
 * match loopGeometry('T'): the bar sits at the loop's head (y ≈ 0.30,
 * z ≈ 0.12), spanning the loop's full width, so it reuses the tuck
 * instances' positions and colours unchanged.
 */
function tuckBarGeometry(tubular: number, radial: number): THREE.TubeGeometry {
  const pts = [
    new THREE.Vector3(-0.48, 0.3, 0.12),
    new THREE.Vector3(0, 0.3, 0.12),
    new THREE.Vector3(0.48, 0.3, 0.12),
  ]
  const curve = new THREE.CatmullRomCurve3(pts)
  return new THREE.TubeGeometry(curve, tubular, 0.075, radial, false)
}

function CameraRig({ width, height }: { width: number; height: number }) {
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    const z = Math.max(15, width * 0.85, height * 0.75)
    camera.position.set(0, 0, z)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }, [camera, width, height])
  return null
}

export default function ThreeFabric({
  model,
  cams,
  view,
  upto,
  total,
  renderStyle,
  dark,
  yarnPathFeeder,
}: Props) {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 768,
  )
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const cols = useMemo(() => {
    if (view === 'face') return model.filter((m) => m.cyl)
    if (view === 'back') return model.filter((m) => m.dial)
    return model
  }, [model, view])

  // Batch 3: no flat course cap — only a stitch budget (see knit.ts).
  // Instancing makes 3D cheap, so its budget is 4× the 2D SVG one;
  // even the largest design the UI allows (360 courses × 60 wales)
  // renders in full in face/back view.
  const cap = useMemo(
    () => courseCap(total, Math.max(1, cols.length), MAX_3D_STITCHES),
    [total, cols.length],
  )
  const shown = Math.min(upto, cap.shown, total)

  // Per-type instance lists (positions + colours), recomputed when the design changes.
  const items = useMemo(() => {
    const knit: LoopItem[] = []
    const tuck: LoopItem[] = []
    const miss: LoopItem[] = []
    const n = Math.max(1, cols.length)
    const push = (
      list: LoopItem[],
      act: 'K' | 'T' | 'M',
      x: number,
      y: number,
      z: number,
      color: string,
      yarn: boolean,
    ) => {
      const item: LoopItem = { x, y, z, color: yarn ? yarnPathColor(dark) : color, yarn }
      if (act === 'K') knit.push(item)
      else if (act === 'T') tuck.push(item)
      else miss.push(item)
      void list
    }
    for (let c = 0; c < shown; c++) {
      const feeder = c % cams.length
      const cam = cams[feeder]
      if (!cam) continue
      const y = (c - (shown - 1) / 2) * 0.9
      const yarn = yarnPathFeeder !== null && feeder === yarnPathFeeder
      cols.forEach((m, i) => {
        const x = (i - (n - 1) / 2) * 1.0
        if (view === 'map') {
          if (m.cyl) push(knit, action(cam, 'cyl', m.cyl), x, y, 0, cam.color, yarn)
          if (m.dial) push(knit, action(cam, 'dial', m.dial), x, y, -0.45, cam.color, yarn)
        } else if (view === 'face') {
          if (m.cyl) push(knit, action(cam, 'cyl', m.cyl), x, y, 0, cam.color, yarn)
        } else {
          if (m.dial) push(knit, action(cam, 'dial', m.dial), x, y, 0, cam.color, yarn)
        }
      })
    }
    return { knit, tuck, miss }
  }, [cols, cams, shown, view, yarnPathFeeder, dark])

  // One shared geometry + material per stitch type.
  const meshes = useMemo(() => {
    const tubular = isMobile ? 10 : 18
    const radial = isMobile ? 5 : 7
    const matProps =
      renderStyle === 'cad'
        ? { roughness: 1, metalness: 0, flatShading: true }
        : renderStyle === 'shadow'
          ? { roughness: 0.35, metalness: 0.05, flatShading: false }
          : { roughness: 0.55, metalness: 0.05, flatShading: false }
    const build = (
      kind: 'K' | 'T' | 'M',
      list: LoopItem[],
      geometry?: THREE.TubeGeometry,
    ): THREE.InstancedMesh | null => {
      if (list.length === 0) return null
      const geo = geometry ?? loopGeometry(kind, tubular, radial)
      const material = new THREE.MeshStandardMaterial(matProps)
      const mesh = new THREE.InstancedMesh(
        geo,
        material,
        list.length,
      )
      const m4 = new THREE.Matrix4()
      const q = new THREE.Quaternion()
      const s = new THREE.Vector3()
      const p = new THREE.Vector3()
      const col = new THREE.Color()
      list.forEach((it, idx) => {
        p.set(it.x, it.y, it.z)
        s.setScalar(it.yarn ? 1.15 : 1)
        m4.compose(p, q, s)
        mesh.setMatrixAt(idx, m4)
        mesh.setColorAt(idx, col.set(it.color))
      })
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      return mesh
    }
    const out = [
      build('K', items.knit),
      build('T', items.tuck),
      // Tuck bar: same instances as the tuck loops, separate bar geometry.
      build('T', items.tuck, tuckBarGeometry(tubular, radial)),
      build('M', items.miss),
    ].filter((m): m is THREE.InstancedMesh => m !== null)
    return out
  }, [items, isMobile, renderStyle])

  useEffect(
    () => () => {
      meshes.forEach((m) => {
        m.geometry.dispose()
        ;(m.material as THREE.Material).dispose()
        m.dispose()
      })
    },
    [meshes],
  )

  const width = Math.max(1, cols.length)
  const height = Math.max(1, shown * 0.9)
  const capped = cap.capped

  return (
    <div
      id="three-canvas-wrap"
      className="three-wrap relative h-[320px] w-full overflow-hidden rounded-xl border border-outline bg-paper sm:h-[380px] lg:h-[420px] dark:border-ink-outline dark:bg-ink"
    >
      <Canvas
        dpr={[1, isMobile ? 1.5 : 2]}
        camera={{ position: [0, 0, 18], fov: 40 }}
        // preserveDrawingBuffer: the 3D PNG export reads the canvas back
        // via toDataURL() — without it the buffer is cleared after each
        // frame and the export comes out blank.
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      >
        <CameraRig width={width} height={height} />
        <ambientLight intensity={dark ? 0.55 : 0.75} />
        <directionalLight
          position={[5, 8, 6]}
          intensity={renderStyle === 'shadow' ? 2.2 : renderStyle === 'cad' ? 1.0 : 1.4}
        />
        <directionalLight position={[-5, 3, -4]} intensity={0.5} />
        {/* fabric backing so miss floats read against something */}
        <mesh position={[0, 0, -0.3]}>
          <planeGeometry args={[width + 0.6, height + 0.6]} />
          <meshBasicMaterial
            color={dark ? '#262C38' : '#E7E2D6'}
            transparent
            opacity={0.55}
          />
        </mesh>
        {meshes.map((mesh, i) => (
          <primitive key={i} object={mesh} />
        ))}
        <OrbitControls makeDefault enableDamping={false} minDistance={5} maxDistance={60} />
      </Canvas>
      <p className="pointer-events-none absolute bottom-2 left-2 max-w-[calc(100%-1rem)] rounded-md bg-black/50 px-2 py-1 text-[11px] text-white">
        <span className="sm:hidden">ড্র্যাগ করে ঘোরান · পিঞ্চ করে জুম করুন{isMobile ? ' · লো-পলি মোড' : ''}</span>
        <span className="hidden sm:inline">
          ঘোরাতে ড্র্যাগ করুন · জুম করতে স্ক্রল / পিঞ্চ করুন
          {isMobile ? ' · মোবাইল: লো-পলি মোড' : ''}
        </span>
      </p>
      {capped ? (
        <p className="pointer-events-none absolute right-2 top-2 rounded-md bg-black/50 px-2 py-1 text-[11px] text-white">
          3D-তে প্রথম {cap.shown} কোর্স (মোট {total}) — {MAX_3D_STITCHES.toLocaleString('en-US')} স্টিচের
          বাজেট পেরিয়ে যাওয়ায় ক্যাপ করা হয়েছে
        </p>
      ) : null}
    </div>
  )
}
