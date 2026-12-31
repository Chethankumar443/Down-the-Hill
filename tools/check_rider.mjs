// Validates a candidate rider GLB (standard or pak-compressed) against the rider.js rig, attribute, and extras contract.
// Usage: node tools/check_rider.mjs site/assets/rider/rider.glb
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { unpak } from '../site/js/pak.js'

const path = process.argv[2]
if (!path) {
  console.error('Usage: node tools/check_rider.mjs <path-to-glb>')
  process.exit(2)
}

const REQ_BONES = [
  'hips','spine1','spine2','chest','neck','head',
  'clavicleL','upperArmL','upperArmTwistL','foreArmL','foreArmTwistL','handL',
  'index1L','index2L','fing1L','fing2L','thumbL',
  'clavicleR','upperArmR','upperArmTwistR','foreArmR','foreArmTwistR','handR',
  'index1R','index2R','fing1R','fing2R','thumbR',
  'thighL','thighTwistL','shinL','footL',
  'thighR','thighTwistR','shinR','footR',
  'hem0','hem1','hem2','hem3','hem4','hem5','hem6','hem7',
  'pack','strapL','strapR','strapP',
]
const REQ_ATTRS = ['POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0','_TUCK','_TALL','_NTUCK','_NTALL','_MASK']
const REQ_EXTRAS = ['bones','bindO','bindF','J','R0','len','grip','gax','scale']

const raw = readFileSync(resolve(path))
const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)
const dv = new DataView(ab)
let j
if (dv.getUint32(0, true) === 0x46546C67) {
  const jsonLen = dv.getUint32(12, true)
  j = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, jsonLen)))
} else {
  const b = await unpak(ab)
  const v = new DataView(b.buffer, b.byteOffset)
  const n = v.getUint32(0, true)
  j = JSON.parse(new TextDecoder().decode(b.slice(8, 8 + n)))
}

const E = j.extras || {}
const prim = j.meshes?.[0]?.primitives?.[0]
const attrs = prim?.attributes || {}
const idxAcc = prim?.indices !== undefined ? j.accessors?.[prim.indices] : null
const tris = idxAcc ? idxAcc.count / 3 : 0

const checks = [
  ['bones array present', Array.isArray(E.bones)],
  ['all required bones present', Array.isArray(E.bones) && REQ_BONES.every(b => E.bones.includes(b))],
  ['all required attributes present', REQ_ATTRS.every(a => a in attrs)],
  ['POSITION is int16 VEC3/VEC4', j.accessors?.[attrs.POSITION]?.componentType === 5122 && (j.accessors?.[attrs.POSITION]?.type === 'VEC3' || j.accessors?.[attrs.POSITION]?.type === 'VEC4')],
  ['all required extras present', REQ_EXTRAS.every(k => k in E)],
  ['len has 4 limb lengths', Array.isArray(E.len) && E.len.length === 4],
  ['grip has L and R', !!(E.grip?.L && E.grip?.R)],
  ['gax has L and R', !!(E.gax?.L && E.gax?.R)],
  [`triangle count (${tris}) <= 1.2x male (54000)`, tris > 0 && tris <= 54000],
]

let ok = true
for (const [label, pass] of checks) {
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}`)
  if (!pass) ok = false
}
if (!ok) {
  const missingBones = REQ_BONES.filter(b => !E.bones?.includes(b))
  const missingAttrs = REQ_ATTRS.filter(a => !(a in attrs))
  const missingExtras = REQ_EXTRAS.filter(k => !(k in E))
  if (missingBones.length) console.log('Missing bones:', missingBones.join(', '))
  if (missingAttrs.length) console.log('Missing attrs:', missingAttrs.join(', '))
  if (missingExtras.length) console.log('Missing extras:', missingExtras.join(', '))
  process.exit(1)
}
