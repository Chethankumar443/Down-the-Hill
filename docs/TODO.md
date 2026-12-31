# TODO — launch-section chooser (rider / costume / bike paint / map) + next features

**Executor:** Antigravity (or any coding agent). **Author:** architectural review, 2026-12-31.
**Read first:** `ARCHITECTURE.md` (the contract), then `MAP-PICKER.md` (Phase 4 reuses it), `POLISH-ROADMAP.md`, `ICONS-SHAPER.md`.
**Rules:** additive changes only; zero runtime dependencies; no build step; same UI/visual language; same focus model; verify every phase before the next. If code contradicts this document, the code wins — stop and report.

**What the player gets:** a `Customize` line in the main menu opening one panel with three groups — **Rider** (variant + costume/T-shirt colours), **Bike** (paint colour), **Map** (route). Choices persist, apply live where possible, and default to exactly today's look so nothing changes for existing players.

**Honest scope statement (read before promising anything):**
- Bike paint = **code-only** (one shader constant → uniform).
- Costume/T-shirt colour = **code-only** (two mask-gated tint uniforms; no new textures).
- Map choice = **code-only** (already specced in `MAP-PICKER.md`; switching = page load).
- Male → female rider = **asset-authoring task**, NOT a code toggle. The rider is one skinned GLB with a custom rig/morph contract (§Phase 3). Code can only *select* a variant once a conforming `rider_w.glb` exists. Phase 3 ships the selector, the contract and a validator; the mesh itself must be authored offline (Blender) by a human or an asset pipeline. Do not fake it with bone scaling.

---

## Phase 0 — look system foundation (≈2 h)

**New file `site/js/look.js`** (pure data + storage, no DOM, no three.js):

```js
// linear-space colour triples (the renderer works in linear light); hex = sRGB approximation for UI swatches only
export const KITS = [
  {name:'Classic', a:[.78,.09,.08],  b:[.92,.92,.90], hexA:'#c81714', hexB:'#ebebe8'},
  {name:'Sun',     a:[.95,.62,.12],  b:[.98,.94,.86], hexA:'#f29e1f', hexB:'#f7efe0'},
  {name:'Lake',    a:[.10,.32,.55],  b:[.90,.94,.97], hexA:'#1a528c', hexB:'#e6f0f8'},
  {name:'Pine',    a:[.13,.35,.20],  b:[.90,.93,.88], hexA:'#215933', hexB:'#e6ede0'},
  {name:'Night',   a:[.10,.10,.12],  b:[.35,.36,.40], hexA:'#1a1a1f', hexB:'#595c66'},
]
export const PAINTS = [
  {name:'Lacquer red', c:[.235,.0052,.0040], hex:'#3c0d0a'},
  {name:'Ink',         c:[.020,.020,.025],  hex:'#333338'},
  {name:'Sun gold',    c:[.550,.320,.060],  hex:'#8c5210'},
  {name:'Lake blue',   c:[.050,.160,.350],  hex:'#0d2959'},
  {name:'Pine',        c:[.060,.200,.100],  hex:'#10331a'},
  {name:'Bone',        c:[.620,.580,.500],  hex:'#9e9480'},
]
export const RIDERS = [
  {id:'m', name:'Rider',   glb:null},
  {id:'w', name:'Rider W', glb:'assets/rider/rider_w.glb', optional:true},
]
export const DEFAULT = {rider:'m', kit:0, paint:0}
export const load = () => { try{ return {...DEFAULT, ...JSON.parse(localStorage.getItem('wall.look'))} }catch(e){ return {...DEFAULT} } }
export const save = v => { try{ localStorage.setItem('wall.look', JSON.stringify(v)) }catch(e){} }
```

- Validate on load: indices in range, `rider` id exists; unknown → DEFAULT (boundary validation only).
- Add `"js/look.js"` to the `MODS` modulepreload list in `index.html` (keeps first paint fast). No `EARLY` change (no new assets yet).
- **Done when:** module imports cleanly in Node and browser; `load()` returns DEFAULT on corrupt storage.

## Phase 1 — bike paint uniform (≈2 h)

Anchors in `site/js/bike.js`:
- Paint lives in `FR(con)` under `if(m==0||m==16){ // paint under clear coat`: `vec3 rd=vec3(.235,.0052,.0040)*(.62+.38*smoothstep(.10,.75,nv));`
- Uniforms: `shared = {uB,uPa,uCn,tBd,tBk,tBm,uAx}` in `build()`; materials made by `mk()` = `mat({... uni:{...shared, uSp, uGd}})`.

Changes:
1. Add `uniform vec3 uPaint;` to the `FD(con)` declaration string.
2. Replace the constant: `vec3 rd=uPaint*(.62+.38*smoothstep(.10,.75,nv));` — keep the view-angle factor, the metallic-flake noise line, scratches, guards, decals (`WH`) and clear coat untouched.
3. Add `uPaint:val(new T.Vector3(...PAINTS[0].c))` to `shared` (import PAINTS from `./look.js`), so body + both wheels share it.
4. Expose on the build return: `paint:c=>shared.uPaint.value.set(c[0],c[1],c[2])`.
5. Optional accent (skip unless asked): anodised parts `m==5`/`m==17` constants → `uAnod` uniform, same pattern.

**Done when:** switching paint in devtools (`G.mods.rider.bike.paint([...])`) recolours frame/fork/swingarm live with lacquer highlights intact; lettering, scratches, mud, tyres unchanged; classic default pixel-identical to before (screenshot diff).

## Phase 2 — costume / T-shirt tint uniforms (≈3–4 h)

Anchors in `site/js/rider.js`: `U = {uFx,uFl,uFt,tRc,tRn,tRm,tRf}` (~line 153); fragment `FR` starts `vec4 c=texture(tRc,vU),m=texture(tRm,vU);... alb=c.rgb;` and computes `cl=smoothstep(.12,.30,m.g)` (cloth gate).

Verified texture facts (from `assets/lo/rider/rider_c.webp` + `rider_m.webp`): jersey = **white base with red panels/stripes and dark-red lettering**; trousers grey; pack/straps tan; helmet white/red but **outside the cloth mask** (shell region of `rider_m`); skin outside cloth mask.

Changes:
1. Add to `U`: `uKitA:{value:new T.Vector3(...KITS[0].a)}, uKitB:{value:new T.Vector3(...KITS[0].b)}`; declare `uniform vec3 uKitA,uKitB;` in `FD`.
2. In `FR`, immediately after `alb=c.rgb;` insert (tune constants against screenshots):

```glsl
{ float L=dot(c.rgb,vec3(.299,.587,.114));
  float acc=smoothstep(.25,.45,c.r-max(c.g,c.b))*smoothstep(.18,.28,L);   // red panels, not the darker lettering
  float bas=smoothstep(.55,.75,min(c.r,min(c.g,c.b)))*(1.-acc);           // white jersey base
  float g=cl;                                                            // cloth only: helmet/skin/pack stay
  alb=mix(alb, uKitA*(L/.30), acc*g);
  alb=mix(alb, uKitB*(L/.85), bas*g); }
```

   Luma-preserving replacement keeps fabric shading, rip-stop and wind folds; grey trousers (min channel ≈ .5) and tan pack (r−g ≈ .2) fall outside both gates by construction.
3. Expose on the rider build return: `kit:(a,b)=>{U.uKitA.value.set(...a);U.uKitB.value.set(...b)}`.
4. **Fallback (only if gates misbehave on the full-res atlas):** bake palette variants of `rider_c` offline with a dev-only browser page (`tools/recolor.html`: canvas + `createImageBitmap` decodes webp, same classification pixel-wise, `toBlob('image/webp')` download, commit as `rider_c_<kit>.webp`, swap the `image()` path). Zero npm deps. Prefer the uniform path; it gives live preview and unlimited colours for free.

**Done when:** each kit recolours jersey panels + base only; helmet, trousers, pack, skin, logo lettering unchanged (screenshot checklist per kit); wind/cloth motion unchanged; default kit pixel-identical.

## Phase 3 — rider variants incl. female (selector now, mesh offline)

**Code (≈3 h):**
1. `rider.js build()` gains an optional source: `build({..., riderGlb})` → `glb(riderGlb || 'assets/rider/rider.glb')`. Textures stay shared (**contract: identical UVs**), so kits work on every variant.
2. `main.js` passes the stored variant's `glb` when present; if the file 404s, fall back to default rider and hide the option (retry wrapper already exists — treat missing variant as absent, not fatal).
3. Menu shows variant rows **only for variants whose GLB exists** (probe with a HEAD fetch at boot, cache result).
4. **New dev tool `tools/check_rider.mjs`:** parse a candidate GLB with the same reader as `rider.js` and assert the contract below; print a pass/fail table. Run it on any new mesh before wiring it in.

**Asset contract for `rider_w.glb` (the female rider) — checklist for whoever authors it in Blender:**
- Same bone names as the male rig: `hips, spine1, spine2, chest, neck, head, clavicleL/R, upperArmL/R, upperArmTwistL/R, foreArmL/R, foreArmTwistL/R, handL/R, index1L/R, index2L/R, fing1L/R, fing2L/R, thumbL/R, thighL/R, thighTwistL/R, shinL/R, footL/R, hem0…hem7, pack, strapL, strapR, strapP`.
- Same custom attributes: `POSITION` (int16 VEC4 + `extras.scale`), `NORMAL` (byte4), `TEXCOORD_0` (uint16, v flipped as in rider.js), `JOINTS_0`, `WEIGHTS_0`, `_TUCK`, `_TALL`, `_NTUCK`, `_NTALL`, `_MASK` (byte4; x = cloth-wind weight).
- Same `extras`: `bones, bindO, bindF, J, R0, len[4] (arm/forearm/thigh/shin lengths), grip{L,R}, gax{L,R}, scale`.
- **Identical UV layout** so `rider_c/n/m/f` and the kit gates apply unchanged.
- Proportion edits happen in mesh + `J`/`len` (narrower shoulders, wider hips, shorter stature); the two-bone IK, hem solver, ragdoll (`ragdollInfo`), shadow layer and motion-vector part list are all bone-name driven and must keep working.
- Triangle budget within ~1.2× the male mesh (`info.triangles` printed by rider.js).
- Re-bake `_TUCK/_TALL` fold shapes for the new proportions (they are pose folds, not optional).

**Interim product decision:** until `rider_w.glb` exists, the Rider group offers **kit palettes only** (label the group "Kit", not "Gender"). Do not ship a placeholder silhouette or bone-scaled fake.
**Done when:** validator passes on the male GLB (self-test); selector hides absent variants; with a conforming test GLB dropped in, pose/IK/ragdoll/shadows work and kits apply.

## Phase 4 — the launch chooser panel (≈0.5–1 d)

Reuses `MAP-PICKER.md` wholesale for the Map group (build that spec first or together).
1. `ui.js`: menu line `item('Customize', open('look'))` after `Play` (before `Maps` if both exist; otherwise Customize contains the Map group and `Maps` line is omitted — **pick one entry point, do not ship two**).
2. Panel `look` (`.pn`, `h2 'Customize'`, `.rl` scroll, `.two` Back): three `h3` groups —
   - **Rider:** variant rows (Phase 3, only present ones) + kit choice row (`.ch` radiogroup of swatch buttons: colour dot + name text; `data-f='ch'` so left/right works).
   - **Bike:** paint choice row, same pattern.
   - **Map:** rows per `MAP-PICKER.md` §2 (thumbnail, title, stats, record, Current).
3. Live apply: new hook `on.look(look)` fired on every change; `main.js` assigns it next to the existing `ui.on` block (~line 351): `ui.on.look = L => { mods.rider?.kit?.(KITS[L.kit].a, KITS[L.kit].b); mods.rider?.bike?.paint?.(PAINTS[L.paint].c) }`; also apply once right after the rider module builds (boot path in `one()`), and store via `look.save`.
4. Map selection = dip + `location.assign` (MAP-PICKER §1); paint/kit apply instantly, no reload.
5. CSS: `[data-p=look] #look` visibility rule; swatch dots (`.sws button i{width:.95rem;height:.95rem;border-radius:50%;background:var(--c)}` with `--c` set inline from `hex`); forced-colors: dots get `border:1px solid` + names always visible; reduced-motion inherits existing block. Background dim/shade automatic (`[data-p]`).
6. Preview: the menu camera already looks down the wall from the start; **investigate whether the rider is drawn in menu mode** (`st.mode=='menu'`, `rider.update`/`setDemo`). If yes, kit/paint changes are visible live behind the panel — done. If not, do NOT add a turntable now; log it as P2 (photo-mode camera reuse).

**Done when:** acceptance checklist below passes with mouse, keyboard-only and gamepad; defaults unchanged; choices survive reload; map switch lands on the chosen route with its own records.

## Phase 5 — records, ghosts and sharing coherence (≈2 h)

- Records stay **per map**, not per look (avoid fragmenting bests).
- When ghost recording lands (POLISH-ROADMAP P1.1), store a look snapshot `{rider,kit,paint}` in the ghost payload and render the ghost with it.
- Share card (P2) prints kit/paint names. No backend, no accounts.

## Phase 6 — verification gates (run after every phase)

```bat
cd "C:\Users\cheth\Desktop\Awesome docs\down-the-wall"
node tests/ride.mjs
set "DTW_MAP=switchback"&& node tests/ride.mjs
node tools/check_rider.mjs site/assets/rider/rider.glb
node start.mjs 5221
```

- Headless numbers unchanged (classic 90.1 s / 109.2 s, 0 falls; switchback finishes both modes).
- Browser `http://localhost:5221/`: default look pixel-identical to pre-change (screenshot diff); each kit/paint applies live; panel focus/inert/scroll/reduced-motion/forced-colors behave like Settings; console clean (known shader warnings X3595/X4000 acceptable).
- Corrupt `wall.look` in localStorage → defaults, no crash.
- Missing `rider_w.glb` → option hidden, no error spam.

## Phase 7 — next features (backlog, prioritized)

Full detail in `POLISH-ROADMAP.md`; additions tied to this chooser:

| Priority | Feature | Why it fits |
|---|---|---|
| P0 | Fixed-dt autopilot; per-map medals; landing/speed feel; medal sting; zone-keyed hints | correctness + feel, ~1–2 d |
| P1 | Ghost race + tower splits (sample-based, carries look snapshot) | replayability headline |
| P1 | Trick scoring + combos | uses existing tricks/air time |
| P1 | Daily challenge (date-seeded obstacle shuffle + fog/season/sun modifiers) | variety without new geometry |
| P1 | **Unlockable kits/paints via medals** (e.g. gold on a map unlocks a livery) | progression that reuses the chooser; store unlocks in `wall.look.unlocks`; keep all defaults unlocked so nothing is paywalled |
| P2 | Photo mode + webm clip export + share card (prints look) | sharing; reuse camera + MediaRecorder |
| P2 | PWA offline install | real player reach |
| P2 | Menu rider turntable preview (only if Phase 4 found rider hidden in menu) | shows off the chooser |
| P3 | Mobile/touch | big bet, approval required |

**Do NOT build:** procedural routes/terrain (baked valley), realtime multiplayer/accounts/cloud saves (backend), Electron/Tauri, runtime npm deps, engine rewrite, grey veils over the canvas, hot-swap of track modules, bone-scaled "female" fake.

## Appendix — risk register

1. **Kit gates on full-res atlas** may catch stray islands → screenshot checklist per kit; fallback baked palettes (Phase 2.4).
2. **Linear vs sRGB colour confusion** → triples are linear; swatch hex is UI-only; verify against screenshots, not theory.
3. **Female GLB contract drift** → validator is mandatory; never wire an unvalidated mesh.
4. **Two entry points for maps** (Customize + Maps line) → ship one (Phase 4.1).
5. **Motion-vector parts list** assumes 14 rider parts; a variant with different part grouping breaks TAA → contract keeps grouping identical.
