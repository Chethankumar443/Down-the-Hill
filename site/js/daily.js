// Date-seeded daily challenge configuration and deterministic obstacle shuffle.
// Pure JS (no DOM, no three.js) so it is unit-testable in Node.

export function todayKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}${m}${day}`
}

export function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function dailyConfig(dateStr = todayKey(), maps = ['classic', 'switchback']) {
  const seed = parseInt(dateStr, 10) || 20261231
  const rng = mulberry32(seed)
  const map = maps[Math.floor(rng() * maps.length)] || 'classic'
  const fogTier = Math.floor(rng() * 3) // 0 = clear, 1 = mist, 2 = heavy mist
  const sunShift = Math.round((rng() * 2 - 1) * 10) // degrees
  const noBrakes = rng() < 0.35
  const oneLife = !noBrakes && rng() < 0.35

  const tags = []
  if (fogTier === 1) tags.push('Morning mist')
  else if (fogTier === 2) tags.push('Heavy mist')
  if (Math.abs(sunShift) >= 5) tags.push(sunShift > 0 ? 'High sun' : 'Low sun')
  if (noBrakes) tags.push('No brakes')
  if (oneLife) tags.push('One life')
  if (!tags.length) tags.push('Shuffled course')

  return {
    date: dateStr,
    seed,
    map,
    fogTier,
    sunShift,
    noBrakes,
    oneLife,
    label: tags.join(' · '),
  }
}

export function shuffleObst(obst, seed, halfFn, atFn, axisYFn) {
  const rng = mulberry32(seed ^ 0x9e3779b9)
  for (const o of obst) {
    if (o.kind === 'tree') continue
    const hw = halfFn ? halfFn(o.s, o.t < 0 ? -1 : 1) : 2.2
    const maxT = Math.max(0.5, hw - (o.r || 0.4) - 0.35)
    const sign = rng() < 0.5 ? -1 : 1
    o.t = Math.max(-maxT, Math.min(maxT, sign * (0.25 + rng() * 0.65) * maxT))
    if (atFn && axisYFn) {
      const p = atFn(o.s, o.t)
      o.x = p.x
      o.z = p.z
      o.y = axisYFn(o.s)
    }
  }
}
