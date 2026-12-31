// Look customization data & storage (pure data, no DOM, no three.js).
// Linear-space colour triples for shaders; hex = sRGB approximation for UI swatches only.
export const KITS = [
  {name:'Classic',  a:[.52,.012,.010], b:[.65,.65,.62], hexA:'#c81714', hexB:'#ebebe8'},
  {name:'Sun',      a:[.88,.340,.015], b:[.78,.72,.58], hexA:'#f29e1f', hexB:'#f7efe0'},
  {name:'Lake',     a:[.015,.09,.300], b:[.62,.70,.78], hexA:'#1a528c', hexB:'#e6f0f8'},
  {name:'Pine',     a:[.020,.11,.040], b:[.62,.68,.58], hexA:'#215933', hexB:'#e6ede0'},
  {name:'Night',    a:[.015,.015,.02], b:[.12,.13,.16], hexA:'#1a1a1f', hexB:'#595c66'},
  {name:'Imperial', a:[.72,.44,.03],   b:[.12,.12,.14], hexA:'#d49a1a', hexB:'#242428', unlock:{medal:'gold', label:'Gold on any map'}},
  {name:'Jade',     a:[.04,.42,.28],   b:[.72,.78,.74], hexA:'#1f9d74', hexB:'#e0ece6', unlock:{medal:'silver', map:'switchback', label:'Silver on Switchback'}},
]

export const PAINTS = [
  {name:'Lacquer red',   c:[.235,.0052,.0040], hex:'#3c0d0a'},
  {name:'Ink',           c:[.020,.020,.025],  hex:'#333338'},
  {name:'Sun gold',      c:[.550,.320,.060],  hex:'#8c5210'},
  {name:'Lake blue',     c:[.050,.160,.350],  hex:'#0d2959'},
  {name:'Pine',          c:[.060,.200,.100],  hex:'#10331a'},
  {name:'Bone',          c:[.620,.580,.500],  hex:'#9e9480'},
  {name:'Imperial gold', c:[.720,.460,.040],  hex:'#b87a14', unlock:{medal:'gold', map:'classic', label:'Gold on Classic'}},
  {name:'Jade',          c:[.030,.280,.180],  hex:'#126647', unlock:{medal:'gold', map:'switchback', label:'Gold on Switchback'}},
]

export const ENVS = [
  {name:'Sunrise', hex:'#ffd9a3', frost:0,  fog:[.00011,115,95,.012],  e:5.2, az:-34, el:13.5},
  {name:'Snow',    hex:'#d8ecff', frost:1,  fog:[.00019,128,112,.024], e:4.7, az:-24, el:18.0},
  {name:'Mist',    hex:'#a8b8c8', frost:0,  fog:[.00038,118,105,.038], e:4.3, az:-38, el:10.0},
  {name:'Dusk',    hex:'#ff9452', frost:0,  fog:[.00016,110,90,.018],  e:4.8, az:-52, el:6.5},
]

export const RIDERS = [
  {id:'m', name:'Rider',   glb:null},
  {id:'w', name:'Rider W', glb:'assets/rider/rider_w.glb', optional:true},
]

export const DEFAULT = {rider:'m', kit:0, paint:0, env:0}

export const load = () => {
  try {
    const raw = JSON.parse(localStorage.getItem('wall.look'))
    if (!raw || typeof raw !== 'object') return {...DEFAULT}
    const rider = RIDERS.some(r => r.id === raw.rider) ? raw.rider : DEFAULT.rider
    const kit = Number.isInteger(raw.kit) && raw.kit >= 0 && raw.kit < KITS.length ? raw.kit : DEFAULT.kit
    const paint = Number.isInteger(raw.paint) && raw.paint >= 0 && raw.paint < PAINTS.length ? raw.paint : DEFAULT.paint
    const env = Number.isInteger(raw.env) && raw.env >= 0 && raw.env < ENVS.length ? raw.env : DEFAULT.env
    return {rider, kit, paint, env}
  } catch (e) {
    return {...DEFAULT}
  }
}

export const save = v => {
  try {
    localStorage.setItem('wall.look', JSON.stringify(v))
  } catch (e) {}
}

export const loadUnlocks = () => {
  try {
    const u = JSON.parse(localStorage.getItem('wall.look.unlocks'))
    return u && typeof u === 'object' ? u : {}
  } catch (e) { return {} }
}

export const grantUnlock = (map, medal) => {
  if (!medal) return
  const u = loadUnlocks()
  const rank = {bronze:1, silver:2, gold:3}[medal] || 0
  if (rank > ({bronze:1, silver:2, gold:3}[u[map]] || 0)) {
    u[map] = medal
    try { localStorage.setItem('wall.look.unlocks', JSON.stringify(u)) } catch (e) {}
  }
}

export const isUnlocked = (item, unlocks = loadUnlocks()) => {
  if (!item?.unlock) return true
  const rank = {bronze:1, silver:2, gold:3}
  const need = rank[item.unlock.medal] || 3
  if (item.unlock.map) return (rank[unlocks[item.unlock.map]] || 0) >= need
  return Object.values(unlocks).some(m => (rank[m] || 0) >= need)
}
