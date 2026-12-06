// Save / Load / Share for v3 — NEW in this rebuild (v2 had none:
// a refresh wiped a custom design).
// Design is plain JSON: { v: 3, design: DesignState }.
// - localStorage: manual Save button + auto-restore on load.
// - Share link: design encoded as base64url JSON in the URL hash
//   (#d=...), so a link opens the exact design — no server needed.
// - Export/Import: download / upload a .knitsim.json file.

import type { DesignState, PresetKey } from './presets'
import { PRESET_LABELS } from './presets'
import { normalizeCam, sanitize } from './knit'

export const STORAGE_KEY = 'knitsim-v3-design'
export const SHARE_HASH_KEY = 'd'

export interface SavedDesign {
  v: number
  design: DesignState
}

export function serializeDesign(design: DesignState): string {
  return JSON.stringify({ v: 3, design } satisfies SavedDesign)
}

/** Whole number inside [min, max], or null when the value is missing,
 * non-finite or out of range (caller then derives a sane value). */
function intInRange(v: unknown, min: number, max: number): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null
  const n = Math.trunc(v)
  return n >= min && n <= max ? n : null
}

export function parseDesign(raw: string): DesignState | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'design' in parsed &&
      typeof (parsed as { design: unknown }).design === 'object' &&
      (parsed as { design: unknown }).design !== null
    ) {
      const d = (parsed as { design: unknown }).design as Partial<DesignState> &
        Record<string, unknown>
      // An empty feeder list is not a design: it would divide by zero in
      // the calculator (cover factor 0/0 = NaN) and render nothing.
      if (!Array.isArray(d.cams) || d.cams.length === 0) return null
      // Sanitize every field a hand-edited share link / JSON file could
      // corrupt. A bad value is repaired (or derived from the cams), never
      // passed through: an unknown preset used to crash the app on
      // INFO[preset].t, F=0 made total=0, and '' layout/butts emptied the
      // needle model. Valid designs pass through byte-identical.
      const cams = d.cams.map((cam) => normalizeCam(cam))
      const F =
        intInRange(d.F, 1, 18) ?? Math.max(1, Math.min(18, cams.length))
      // Feeder count and cam list must agree (App indexes cams by F).
      // Pad like App.changeFeeders does (copy of the last feeder, no label).
      while (cams.length < F) cams.push({ ...cams[cams.length - 1], label: '' })
      cams.length = F
      const preset: PresetKey =
        typeof d.preset === 'string' && d.preset in PRESET_LABELS
          ? (d.preset as PresetKey)
          : 'custom'
      return {
        preset,
        F,
        rounds:
          intInRange(d.rounds, 1, 20) ?? Math.max(2, Math.round(28 / F)),
        wales: intInRange(d.wales, 8, 60) ?? 24,
        layout: sanitize(typeof d.layout === 'string' ? d.layout : '', 'CDB', 'CD'),
        cylButt: sanitize(typeof d.cylButt === 'string' ? d.cylButt : '', '123', '1'),
        dialButt: sanitize(typeof d.dialButt === 'string' ? d.dialButt : '', '12', '1'),
        mirror: d.mirror === true,
        cams,
      }
    }
    return null
  } catch {
    return null
  }
}

export function saveToLocal(design: DesignState): void {
  localStorage.setItem(STORAGE_KEY, serializeDesign(design))
}

export function loadFromLocal(): DesignState | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  return raw ? parseDesign(raw) : null
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  bytes.forEach((b) => {
    bin += String.fromCharCode(b)
  })
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(s: string): string | null {
  try {
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/')
    const bin = atob(b64)
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    return new TextDecoder().decode(bytes)
  } catch {
    return null
  }
}

/** Full share URL for the current design (hash only — nothing is uploaded). */
export function shareUrl(design: DesignState): string {
  const url = new URL(window.location.href)
  url.hash = `${SHARE_HASH_KEY}=${toBase64Url(serializeDesign(design))}`
  return url.toString()
}

/** If the page was opened with a #d= hash, decode that design. */
export function loadFromHash(): DesignState | null {
  const hash = window.location.hash.slice(1)
  const params = new URLSearchParams(hash)
  const encoded = params.get(SHARE_HASH_KEY)
  if (!encoded) return null
  const raw = fromBase64Url(encoded)
  return raw ? parseDesign(raw) : null
}
