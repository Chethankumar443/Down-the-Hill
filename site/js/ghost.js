// Ghost race recording, 20 Hz sample interpolation, and tower split helpers.
// Pure JS (no DOM, no three.js) so it is unit-testable in Node.

const STRIDE = 7 // t, x, y, z, h, pitch, lean
const HZ = 20
const DT = 1 / HZ

export const ghostKey = (map, daily = '') =>
  daily ? `ghost.daily.${daily}` : map === 'classic' ? 'ghost' : `ghost.${map}`

export function loadGhost(key) {
  try {
    const raw = JSON.parse(localStorage.getItem('wall.' + key))
    if (!raw || !Array.isArray(raw.samples) || raw.samples.length < STRIDE * 2) return null
    return {
      time: +raw.time || 0,
      look: raw.look && typeof raw.look === 'object' ? raw.look : null,
      splits: Array.isArray(raw.splits) ? raw.splits : [],
      samples: raw.samples,
    }
  } catch (e) {
    return null
  }
}

export function saveGhost(key, data) {
  try {
    localStorage.setItem('wall.' + key, JSON.stringify(data))
    return true
  } catch (e) {
    return false
  }
}

export class GhostRecorder {
  constructor() {
    this.samples = []
    this.splits = []
    this.nextT = 0
  }
  reset() {
    this.samples.length = 0
    this.splits.length = 0
    this.nextT = 0
  }
  record(t, r) {
    if (t < this.nextT) return
    this.nextT = t + DT
    const q = (v, d = 100) => Math.round(v * d) / d
    this.samples.push(q(t, 100), q(r.x, 100), q(r.y, 100), q(r.z, 100), q(r.h, 1000), q(r.pitch, 1000), q(r.lean, 1000))
  }
  split(idx, t) {
    if (idx >= 0 && this.splits[idx] === undefined) this.splits[idx] = Math.round(t * 100) / 100
  }
  pack(time, look) {
    return { time: Math.round(time * 100) / 100, look, splits: this.splits.slice(), samples: this.samples.slice() }
  }
}

const wrap = a => {
  a = (a + Math.PI) % (2 * Math.PI)
  return a < 0 ? a + Math.PI : a - Math.PI
}

export function sampleGhost(ghost, t, out = {}) {
  const s = ghost?.samples
  if (!s || s.length < STRIDE) return null
  const n = (s.length / STRIDE) | 0
  if (t <= s[0]) {
    out.x = s[1]; out.y = s[2]; out.z = s[3]; out.h = s[4]; out.pitch = s[5]; out.lean = s[6]
    return out
  }
  const last = (n - 1) * STRIDE
  if (t >= s[last]) {
    out.x = s[last + 1]; out.y = s[last + 2]; out.z = s[last + 3]; out.h = s[last + 4]; out.pitch = s[last + 5]; out.lean = s[last + 6]
    return out
  }
  // binary search for bracket
  let lo = 0, hi = n - 1
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (s[mid * STRIDE] <= t) lo = mid; else hi = mid
  }
  const i0 = lo * STRIDE, i1 = hi * STRIDE
  const t0 = s[i0], t1 = s[i1]
  const k = t1 > t0 ? (t - t0) / (t1 - t0) : 0
  out.x = s[i0 + 1] + (s[i1 + 1] - s[i0 + 1]) * k
  out.y = s[i0 + 2] + (s[i1 + 2] - s[i0 + 2]) * k
  out.z = s[i0 + 3] + (s[i1 + 3] - s[i0 + 3]) * k
  out.h = s[i0 + 4] + wrap(s[i1 + 4] - s[i0 + 4]) * k
  out.pitch = s[i0 + 5] + (s[i1 + 5] - s[i0 + 5]) * k
  out.lean = s[i0 + 6] + (s[i1 + 6] - s[i0 + 6]) * k
  return out
}
