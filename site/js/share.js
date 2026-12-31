// Client-side PNG share card generator (1200x630).
import { MAP, MAP_META, X, Z, BOUNDS, TOWERS, GAPS, DS } from './track.js'
import { KITS, PAINTS, ENVS } from './look.js'

const clock = (t, d = 2) => {
  const k = 10 ** d, c = Math.floor(Math.max(0, t) * k + 1e-4), s = Math.floor(c / k)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + (d ? '.' + String(c % k).padStart(d, '0') : '')
}

export function makeShareCard({ time = 0, jump = 0, falls = 0, score = 0, medal = null, look = {} } = {}) {
  const w = 1200, h = 630
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  const g = cv.getContext('2d')

  const bg = g.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#131b2e')
  bg.addColorStop(0.55, '#3b3545')
  bg.addColorStop(1, '#10141e')
  g.fillStyle = bg
  g.fillRect(0, 0, w, h)

  const glow = g.createRadialGradient(w * 0.78, h * 0.42, 20, w * 0.78, h * 0.42, 420)
  glow.addColorStop(0, 'rgba(255,217,163,0.28)')
  glow.addColorStop(1, 'rgba(255,217,163,0)')
  g.fillStyle = glow
  g.fillRect(0, 0, w, h)

  // Route line on the right
  const [minX, minZ, maxX, maxZ] = BOUNDS
  const sx = Math.max(1, maxX - minX), sz = Math.max(1, maxZ - minZ)
  const sc = Math.min(360 / sx, 340 / sz)
  const ox = 740 + (360 - sx * sc) / 2, oy = 140 + (340 - sz * sc) / 2
  const px = x => ox + (x - minX) * sc
  const py = z => oy + (maxZ - z) * sc

  g.strokeStyle = '#ffd9a3'
  g.lineWidth = 4
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.beginPath()
  let pen = false
  for (let i = 0; i < X.length; i += 8) {
    const s = i * DS
    if (GAPS.some(gp => s > gp.a && s < gp.b)) { pen = false; continue }
    const x = px(X[i]), y = py(Z[i])
    if (!pen) { g.moveTo(x, y); pen = true } else g.lineTo(x, y)
  }
  g.stroke()

  g.fillStyle = 'rgba(255,255,255,0.85)'
  g.font = '500 22px Hanken, "Segoe UI", sans-serif'
  g.fillText('DOWN THE WALL', 72, 86)

  const meta = MAP_META[MAP] || { title: MAP }
  g.fillStyle = '#ffffff'
  g.font = '600 44px Hanken, "Segoe UI", sans-serif'
  g.fillText(meta.title, 72, 146)

  g.font = '600 112px Hanken, "Segoe UI", sans-serif'
  g.fillText(clock(time, 2), 68, 286)

  if (medal) {
    const cols = { gold: '#ffd36b', silver: '#dbe7f7', bronze: '#f5ad79' }
    g.fillStyle = cols[medal] || '#fff'
    g.font = '600 34px Hanken, "Segoe UI", sans-serif'
    g.fillText(medal[0].toUpperCase() + medal.slice(1) + ' Medal', 72, 344)
  }

  g.fillStyle = 'rgba(255,255,255,0.86)'
  g.font = '400 24px Hanken, "Segoe UI", sans-serif'
  const stats = `${Math.round(jump)} m jump · ${falls || 'No'} ${falls === 1 ? 'fall' : 'falls'}${score ? ` · ${score} pts` : ''}`
  g.fillText(stats, 72, 420)

  const kit = KITS[look.kit]?.name || 'Classic'
  const paint = PAINTS[look.paint]?.name || 'Lacquer red'
  const env = ENVS[look.env]?.name || 'Sunrise'
  g.fillStyle = 'rgba(255,255,255,0.65)'
  g.font = '400 20px Hanken, "Segoe UI", sans-serif'
  g.fillText(`${kit} Kit · ${paint} Bike · ${env}`, 72, 554)

  return new Promise(resolve => cv.toBlob(resolve, 'image/png'))
}
