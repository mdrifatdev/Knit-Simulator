// Save / Load / Share for v3 — NEW in this rebuild (v2 had none:
// a refresh wiped a custom design).
// Design is plain JSON: { v: 3, design: DesignState }.
// - localStorage: manual Save button + auto-restore on load.
// - Share link: design encoded as base64url JSON in the URL hash
//   (#d=...), so a link opens the exact design — no server needed.
// - Export/Import: download / upload a .knitsim.json file.

import type { DesignState } from './presets'
import { normalizeCam } from './knit'

export const STORAGE_KEY = 'knitsim-v3-design'
export const SHARE_HASH_KEY = 'd'

export interface SavedDesign {
  v: number
  design: DesignState
}

export function serializeDesign(design: DesignState): string {
  return JSON.stringify({ v: 3, design } satisfies SavedDesign)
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
      const d = (parsed as { design: DesignState }).design
      if (Array.isArray(d.cams) && typeof d.F === 'number' && typeof d.wales === 'number') {
        // Fill per-feeder yarn fields on designs saved before batch 1.
        d.cams = d.cams.map((cam) => normalizeCam(cam as Partial<typeof cam>))
        return d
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
