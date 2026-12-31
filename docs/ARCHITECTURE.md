# Architecture of Down the Wall (as understood from the code, 2026-12-31)

This document is the contract for any new work. Everything below was read in the repository, not assumed. Line numbers refer to the state on 2026-12-31 (after the multi-map groundwork).

## 1. What this project is

A browser game: a mountain bike ride down ~1.8 km of the Great Wall, from the highest watchtower to a gate beside a lake. **No engine, no build step, no runtime dependencies.** Plain JavaScript ES modules; three.js r187 (vendored, with three small performance patches) for rendering; Jolt Physics 1.1.2 (WASM) for crashes and loose objects. Physics rides on a fixed-step simulation (240 steps/s) that runs headless in Node — the same code drives the game and the tests.

Distribution today: static hosting (Cloudflare Pages, live at `anstap-ride.pages.dev`). An npm CLI wrapper was reviewed and specced but **not built**; it is a delivery channel, not a change to the game.

## 2. Module map

| Module | Job |
|---|---|
| `js/track.js` | **The route. Pure data + maths, no three.js.** `PLANS` tables → axis tables (`H/X/Y/Z`), curvature/slope smoothing, towers, gaps, stairs (`STEPS`), fine surface (`FINE`), wheel envelope (`WHEEL`), ruin decay, walkway half-width, parapets, ramps, bridges, obstacles, spatial lookup (`locate/nearest`), lake level, sun vector. Everyone else asks it. |
| `js/ride.js` | The ride simulation: fixed-step, no rendering. Inputs → state; crashes, jumps, tricks. |
| `js/pilot.js` | Autopilot used by tests and `?bot=1`. Steers/brakes/jumps from track data (`GAPS`, `LEAP`, `zone('runup')`, `OBST`). |
| `js/main.js` | Composition root: renderer, quality ladder, input, camera, modes (`menu/play/pause/end`), loading orchestration, hints, events → sound. Exports `G` for tests. |
| `js/core.js` | `Pipe`: render targets and post passes; shared uniforms `U`; shader chunks (`COMMON/LIT/NOISE`); material factory `mat/fmat`. |
| `js/sky.js` | Sky, sun, clouds, environment; `sky.env/render/dist`. |
| `js/tex.js`, `js/tex_worker.js` | Texture pipeline: small copies first for the menu, full copies afterwards; `sharpen`. |
| `js/masonry.js`, `js/wall*.js` | Stone/tile/wood materials; near wall built brick-by-brick; far wall impostors. |
| `js/terrain*.js` | Mountains, lake, rocks; height maps from `assets/terrain/*.pak`; workers. |
| `js/route_check.js` | **Ground follows the route.** Hashes the route (`NUMBER` vs `ORIGINAL`); when moved, `raise(H)` slides terrain near the wall, cuts under gaps; `distances` keeps rocks clear; `onWall` keeps trees off the walkway. |
| `js/towers*.js` | Six towers: geometry, materials, lanterns/flags/fires. |
| `js/forest*.js`, `js/plants*.js` | Trees and grass placement (route-aware), wind. |
| `js/rider.js`, `js/bike.js` | Rider and bike meshes/poses (`drawPose`). |
| `js/phys.js`, `js/crash.js`, `js/loose.js` | Jolt WASM: falls, fruit baskets, carts. |
| `js/life.js` | Birds, leaves, dust. |
| `js/sound.js` | All audio; river at `zone('gap3')`, lake shore at `zone('land3').b`; surface-aware tyre/stair sounds. |
| `js/ui.js` | DOM interface over the canvas: menu, panels, HUD, hints, finish ceremony, records, settings, focus model. No three.js. |
| `js/multi.js`, `js/pak.js`, `js/pak_w.js`, `js/tick.js` | Instancing, packed asset containers, frame scheduling. |
| `index.html` | First paint: inline CSS, `window.__L` loading line, capability check, importmap, boot. |
| `css/ui.css` | Everything after first paint. |
| `tests/ride.mjs`, `tests/browser.mjs` | Headless full-ride gate; optional Playwright page check. |

## 3. Data flow: one table generates the world

```mermaid
flowchart TD
  PLANS["track.js PLANS (per map)"] --> AXIS["axis tables H/X/Y/Z + slope/curv"]
  AXIS --> SURF["STEPS / FINE / WHEEL (what a wheel feels)"]
  AXIS --> PLACE["TOWERS / GAPS / RAMPS / BRIDGES / OBST / ruin / parapet / half"]
  PLACE --> RIDE["ride.js physics"]
  PLACE --> BUILD["wall / towers / forest / plants builders"]
  AXIS --> TERR["route_check.raise: ground adapts when route hash changes"]
  PLACE --> UI["ui.js: tower ticks, records, hints"]
  RIDE --> PILOT["pilot.js autopilot (tests + ?bot=1)"]
```

Consequences you must respect:

- **A new map is a new route table, not new assets.** Textures, towers, trees, rider, sounds all derive from the route or are shared. This is why "different maps, same kit" is cheap here.
- **The finish self-levels:** after integrating heights, the whole wall is shifted so the last tower's end sits at `GATE = 122.0996` (lake level). `LAKE = axisY(FINISH) - 6.8`.
- **The terrain is the only baked exception.** Mountains, their shade (`assets/terrain/field.pak`) and tower interior light were computed for the classic route and sun (`SUNV`). `route_check.js` adapts ground within `REACH = 110 m` of the wall at load; beyond that, the baked world stays. New routes must stay in the same valley corridor or they look dark/broken. Final-quality new terrain would require baking `near.pak` (2048×2048 heights, 2 m cells) — the baking scripts are **not** in this package.

### Route invariants (load-bearing, verified consumers)

- Exactly **six `T` pieces**, ids `T1…T6`, each **flat and straight** (slope 0, turn 0). `TOWERS` kinds are assigned by index (`start, hall, ruin, hall, pavilion, gate`); `FINISH = TOWERS[5].s1`.
- **Named tags are API.** Consumers: `track.js` itself (`ruin`: land1/T3/bottom/land2/leapLand/avenueB; `half`: yard; `parapet`/`leapGap`/`RAMPS`/`LEAP`: loopA/loopG/gap2; `OBST`: ruinA/B/C, sweep1/2, crest, land2, leapLand, finalStraight, bottom, avenueA/B, lakeSweep), `pilot.js` (`GAPS[1]`, `zone('runup')`, `LEAP`), `ride.js` (`zone('edge')`), `sound.js` (`gap3`, `land3`), `plants_place.js` (`yard` + region tags), `towers.js`/`wall_gen.js` (`yard`), `main.js` (zone-keyed hints/camera). Keep every tag; numbers may change; unnamed pieces may be added freely.
- **Three gaps in order** `gap1, gap2, gap3` (pilot indexes `GAPS[1]`; bridges auto-span every gap; gap2 gets a plank ramp).
- **The great leap chain:** `runup → edge → loopA(+90) → loopB → loopC(−90) → loopD → loopE(−90) → loopF → loopG(+90) → leapLand`. `RAMPS[0]` sits at `loopA.a − 7.5` and launches straight where the wall turns away; `LEAP.s1 = leapLand.a`. Parapet openings at loopA/loopG are part of the trick.
- Keep total length ≈1.8 km so medal times and the loading-line profile stay meaningful.

## 4. Multi-map mechanism (shipped groundwork)

- `track.js`: `const PLANS = { classic: [...], switchback: [...] }`; `const pick = (globalThis.process?.env?.DTW_MAP || new URLSearchParams(globalThis.location?.search || '').get('map') || 'classic').toLowerCase()`; `export const MAP = PLANS[pick] ? pick : 'classic'`; `const PLAN = PLANS[MAP]`.
- **All track tables are computed at module import.** There is no hot-swap. Changing map therefore means a page load with a different query string (see `MAP-PICKER.md`).
- `route_check.js`: `ORIGINAL = -241442610` is the classic route hash; `MOVED = NUMBER !== ORIGINAL` gates ground adaptation. Classic must keep hashing to `ORIGINAL`.
- `ui.js`: records key `BK = MAP === 'classic' ? 'best' : 'best.' + MAP` (old records survive); tower fractions computed as `(w.sm - START)/(FINISH - START)` with first/last clamped to 0/1.

## 5. Render pipeline (how the background is drawn)

Renderer (`main.js`): `WebGLRenderer({antialias:false, depth:false, stencil:false, preserveDrawingBuffer: TEST})`, `NoToneMapping`, `LinearSRGBColorSpace`, `autoClear=false`, pixel ratio 1 (internal scaling instead). `Pipe` (`core.js`) owns targets and passes. Per picture (`Pipe.render`, core.js ~524-550):

1. `res → geo` (MRT: color + depth/velocity),
2. `ao → rA` (half-res ambient occlusion),
3. `vol → rV` (1/2 or 1/3-res volumetric mist; steps `uVN` by quality),
4. `sky.render` (sky/clouds; steps `uCW` by quality),
5. `comp → rC` (composite + aerial perspective using geo/ao/vol),
6. `taa → h1` (temporal AA/sharpen with history `h0`),
7. `dn`/`up` pyramid (bloom-style down/up samples) to the canvas.

Quality: `LEVEL {high,medium,low,tiny}` + auto ladder `STEPS` (12 rungs of sharpness/detail/size/cost); auto adjusts only in `play`/`menu`; upward size changes only in menu (one long picture). Shadow map 2048, or 1024 below `medium`.

**Menu background is the live world**, not a picture: `menuCam()` holds a calm hand-held view at `MENU = {s:21.6, t:-.9, y:1.9, yaw:-3, pitch:-8, fov:52}` — the same view as `assets/ui/menu.webp`, which is only the *loading* backdrop. `loop()` runs rAF; in `pause` it renders still frames (40 then stops); `document.hidden` skips.

**Do not add new render passes or veils for UI.** UI legibility is achieved in CSS (§6), which is free and already tuned.

## 6. UI compositing stack (background "the same way")

Layers, bottom → top:

1. `canvas#c` — the live world.
2. `#bg` — gradient + `assets/ui/menu.webp`, visible **only during load / error** (`[data-s=load]`, `.bad`).
3. `.sc.v` / `.sc.f` — `mix-blend-mode: multiply` shades (picture turned down like less light; **no grey veil**). `.sc.v` on for non-play screens; `.sc.f` on for load, pause, end and **any open panel** (`[data-p]`).
4. `#ui` — DOM: `#home` (title + `.sl` slot holding `#ld` loading words, `#mn` menu, `#nt` error), panels `.pn`, `#hud`, `.ht` hints, `.jm` jump popup, `.ca` charge arc, `#ft` records footer.
5. `#cut` — the dip to dark between places (`[data-cut]`), used by `go()` in ui.js.

Panel dimming is automatic: `[data-s=pause] #c, [data-p] #c { filter:brightness(.70) contrast(.96) }`. **A new panel gets correct background treatment for free** by using the existing `.pn` + `data-p` machinery.

Other conventions that new UI must inherit:

- **Pre-paint during load:** `[data-s=load] .pn, ... { visibility:visible; opacity:.004 }` so brushes exist before first click (avoids a 0.2–1 s hitch). New `.pn` panels inherit this automatically.
- **Position/typography:** `.pn { left:var(--m); bottom:var(--b) }`, `h2` 3.4rem, menu lines `.it` (sliding underline `::before`, focus shifts text 2.5rem), `.big` for primary action, `.two` for the Back row, `.rl` scroll region + `.pn.long` when taller than the window (`fit()`).
- **Focus model:** every focusable control carries `data-f` (`''` menu-line, `ch` choice, `r` range, `sw` switch). `stops(root)` collects them; `move/side/back` serve keyboard and gamepad identically; `sync()` sets `html[data-s]`/`[data-p]`, manages `inert`, focuses first stop. Panels register in the `pn` map and need a CSS visibility rule `[data-p=<id>] #<id>`.
- **Motion:** WAAPI + CSS transitions with `--ease`; `calm()` shortens/removes; `@media (prefers-reduced-motion:reduce)` block at the end of ui.css; `forced-colors` outlines.
- **Metrics:** rem-based, `html{font-size:clamp(...)}`; HUD rule lengths snapped to whole device pixels by `rule()`; text carries `--edge` shadows for ≥3:1 over the brightest sky.
- **Icons:** inline stroke SVG (`key()`, mouse glyph, charge arc, loading wall line): `fill:none; stroke:#fff; stroke-width:1.7; round caps/joins`. See `ICONS-SHAPER.md`.

## 7. UI state machine

- Screens `S`: `load → menu → play ⇄ pause → end`, plus `error`. Panels `P`: `settings`, `controls` (and `pause`/`end` are screens whose panels live in `pn`).
- `show(s)` handles pointer-lock exit, hint clearing, charge reset, `L.done()` when leaving load, `busy` guard on end (650 ms), `foot()` refresh on menu.
- `go(name,to)` = the dip: words out (0.13 s) → `#cut` dark at 205 ms → handler → picture back over two drawn frames (≤700/900 ms guards). `ui.dip=false` opts out.
- `open(p)/close()` set `P`, `sync()`; `opener` restores focus.
- Storage keys (`wall.` prefix): `settings`, `hints`, `load` (loading-time memory), `best` / `best.<map>` (records).
- Finish ceremony: `finish({time,jump,falls,medals})` fills end screen, medal line animates at 1.32 s (`calm()`: 200 ms), `on.medal(kind)` hook for sound.
- Hints: `HINTS` texts (keyboard + gamepad variants), `seen` set persisted, `hint(id)/did(id)`; main.js chooses ids by zone/state.
- Auto-pause on pointer-lock loss / hidden / blur (`ui.autoPause`, disabled for `?bot`/`?man`).

## 8. Loading pipeline

- `index.html` `window.__L`: compositor-driven animations (bike along the wall line, reveal, digits, wheels) whose **playback rate** is steered by estimated remaining work; a `fetch` wrapper counts bytes of every GET; `EARLY` prefetches ~70 assets and `MODS` modulepreloads all modules; `go(p,word)`, `done()`, `say()` (error), `at(p)` (hold for pictures), `early()`.
- `main.js`: weighted parts list `LIST` (`?m=` subsets) with weights `WT`; builds modules via `mod()` (retry ×3 with cache-bust); shaders compiled in idle slices (`P.post()`, `P.idle()`); textures small-first then full (`tex.js`); `ui.load(progress, word)` feeds the line; `ui.ready()` opens the menu.
- A stale `EARLY` list is harmless; a wrong `MB` constant only makes the speed estimate less even. **If you add assets fetched before the menu, add them to `EARLY` and adjust `MB`.**

## 9. Query parameters (existing surface)

`?bot=1` autopilot · `?man` manual+test flags · `?noui` stub UI · `?m=a,b` module subset · `?s=<m>&v=<m/s>` start offset/speed · `?q=high|medium|low|tiny` · `?rs=<scale>` · `?leap=0` skip great leap · `?tricks` bot tricks · `?sharp=0`, `?tmax=<ms>` sharpen controls · `?dbg=<shader>` terrain debug · `?wood=0` · **`?map=<name>`** (new).

## 10. Tests

- `node tests/ride.mjs`: headless, terrain set to −999 (wall only), pilot rides with `leap=1` and `leap=0`; pass = finish both, ≤2 falls each. Run after any change to `track.js`/`ride.js`/`pilot.js`. Per-map: `DTW_MAP=<name>`.
- `node tests/browser.mjs` (needs `npm install playwright`): real page, pictures and console errors.
- `main.js` exports `G` (renderer, pipe, ride, tune, `snap()`) for instrumentation.

## 11. licences and distribution

Code MIT; generated assets MIT; Poly Haven scans and Freesound/Versilian sounds CC0; three.js & Jolt MIT (vendored, patched); Hanken Grotesk subset OFL 1.1. All documented in `licenses/README.md` — **anything new that ships must be added there**. Static hosting is the player channel; npm CLI (zero-dep, `bin` + `files` allowlist) is the planned developer channel.
