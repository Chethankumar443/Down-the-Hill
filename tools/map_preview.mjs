// Generates route-line SVG thumbnails and maps.json for the map picker.
// Run from repo root: node tools/map_preview.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = resolve(root, 'site/assets/ui')
mkdirSync(outDir, { recursive: true })

const { MAPS, MAP_META } = await import('../site/js/track.js')
const manifest = {}

let i = 0
for (const name of MAPS) {
  process.env.DTW_MAP = name
  const K = await import(`../site/js/track.js?i=${i++}`)
  const [minX, minZ, maxX, maxZ] = K.BOUNDS
  const spanX = Math.max(1, maxX - minX)
  const spanZ = Math.max(1, maxZ - minZ)
  const scale = Math.min(108 / spanX, 52 / spanZ)
  const ox = 6 + (108 - spanX * scale) / 2
  const oy = 6 + (52 - spanZ * scale) / 2
  const px = x => +(ox + (x - minX) * scale).toFixed(1)
  const py = z => +(64 - (oy + (z - minZ) * scale)).toFixed(1)

  const inGap = s => K.GAPS.some(g => s > g.a && s < g.b)
  const segs = []
  let cur = []
  for (let idx = 0; idx < K.X.length; idx += 8) {
    const s = idx * K.DS
    if (inGap(s)) {
      if (cur.length > 1) segs.push(cur)
      cur = []
      continue
    }
    cur.push(`${px(K.X[idx])},${py(K.Z[idx])}`)
  }
  if (cur.length > 1) segs.push(cur)

  const pathD = segs.map(pts => 'M' + pts.join('L')).join(' ')
  const ticks = K.TOWERS.map(w => {
    const p = K.at(w.sm)
    const tx = px(p.x)
    const ty = py(p.z)
    return `<line x1="${tx}" y1="${+(ty - 2.6).toFixed(1)}" x2="${tx}" y2="${+(ty + 2.6).toFixed(1)}"/>`
  }).join('')

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 64" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${pathD}"/>${ticks}</svg>\n`
  const svgName = `map_${name}.svg`
  writeFileSync(resolve(outDir, svgName), svg, 'utf8')

  const minY = Math.min(...K.Y), maxY = Math.max(...K.Y)
  const elev = Array.from({length:24}, (_, j) => {
    const idx = Math.min(K.Y.length - 1, Math.round(j / 23 * (K.Y.length - 1)))
    return +((K.Y[idx] - minY) / Math.max(1, maxY - minY)).toFixed(2)
  })
  const meta = MAP_META[name] || { title: name, blurb: '' }
  manifest[name] = {
    title: meta.title,
    blurb: meta.blurb,
    km: +(K.LEN / 1000).toFixed(1),
    drop: Math.round(maxY - minY),
    towers: K.TOWERS.length,
    gaps: K.GAPS.length,
    elev,
    svg: svgName,
  }
  console.log(`wrote ${svgName} (${manifest[name].km} km, ${manifest[name].towers} towers, ${manifest[name].gaps} gaps)`)
}

writeFileSync(resolve(outDir, 'maps.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')
console.log('wrote maps.json')
