# Spec: map picker in the main menu

**Goal:** let a player choose a route from the main menu, in the existing visual and interaction language, without touching the render pipeline or the route architecture.
**Non-goals:** no hot-swapping of track data, no new screen, no router/library, no new assets beyond generated route thumbnails, no changes to classic behaviour.

## 1. Key architectural decision: switching map = page load

`track.js` computes every table **at module import** (axis, surfaces, towers, obstacles…). There is one module instance per page. Therefore:

- **Chosen approach:** selecting a map navigates to the same page with `?map=<name>` (full load). The existing loading line (`window.__L`) runs again — consistent, honest, and zero new machinery. Settings and per-map records already persist in `localStorage`.
- **Rejected:** cache-busted re-import of `track.js` at runtime (duplicates module instances, doubles memory, every consumer holds the old instance); refactoring track into a factory (invasive rewrite of the most load-bearing file).
- Use the existing dip primitive so words leave before the reload: set `H.dataset.cut = ''`, then `location.assign(url)` after ~220 ms (same timing as `go()`).

URL construction: keep the pathname, replace only the `map` param, **drop** `bot`, `man`, `s`, `v`, `leap`, `tricks` (a chosen map starts clean); keep `q`/`rs` if present (explicit debug intent).

## 2. UX specification

- Main menu (`mn` in `ui.js`) gains one line: **`Maps`**, inserted between `Play` and `Settings`: `item('Maps', open('maps'))`. Same `.it` styling; no icon required on the menu line.
- Opens panel `maps` — same position/typography as `settings` (`.pn`, `h2` "Maps", `.rl` scroll region, `.two` row with `Back`).
- Panel body: a vertical **radiogroup** of map rows (`.mps`), one per entry in `MAPS`:
  - route-line **thumbnail** (inline SVG or `<img>` of the generated file, ~7rem wide, stroke `#fff` at .8 opacity; current map's line in `var(--sun)`),
  - **title** (e.g. "The Classic Ride", "Switchback") and one-line blurb,
  - **stats line**: `1.8 km · 6 towers · 3 gaps`,
  - **record line**: best run `clock(time)` + medal word if any, else "No run yet"; a small `Current` tag on the active map.
  - Row = `button` with `role="radio"`, `aria-checked`, `data-f="mp"`, `tabIndex` 0 when checked else −1 (same roving pattern as `.ch`).
- Selecting a row: mark checked immediately, then dip + navigate (§1). Selecting the current map just closes the panel (no reload).
- Background treatment: **automatic** via `[data-p] #c` dim + `.sc.f` (see ARCHITECTURE §6). Add nothing.
- Keyboard: W/S/↑/↓ move between rows (`move`), A/D/←/→ change selection (`side`, new `mp` case behaving like `ch`), Enter/Space activate, Esc closes (`back`). Gamepad: d-pad/stick + A/B already route through the same functions.
- `calm()`: no row transitions; `forced-colors`: focus outline like `.it:focus`.
- Panel taller than window: `.rl` + `fit()` adds `.pn.long` — inherits existing scroll behaviour.

## 3. Data contract (additive exports in `track.js`)

```js
export const MAPS = Object.keys(PLANS)                     // ['classic','switchback']
export const MAP_META = {
  classic:    { title: 'The Classic Ride', blurb: 'The original line down the wall, sunrise to the lake gate.' },
  switchback: { title: 'Switchback',       blurb: 'Tighter sweeps, longer stairs, a chicane before the third tower, wider gaps.' },
}
```

Keep this in `track.js` (pure data, no DOM) so headless tools and the UI share one source of truth. New maps add one `PLANS` entry + one `MAP_META` entry.

## 4. Authoring script: `tools/map_preview.mjs` (new, dev-only)

Generates thumbnails + stats **at authoring time** (matches the project's prepacked-asset philosophy; zero runtime cost, no track refactor):

1. For each name in `MAPS`: set `process.env.DTW_MAP = name`, then `const K = await import('../site/js/track.js?i=' + i++)` (query cache-bust gives a fresh module instance per map in Node).
2. Read `K.X, K.Z, K.LEN, K.BOUNDS, K.TOWERS, K.GAPS`. Sample every 8th axis point; normalize into `viewBox="0 0 120 64"` with 6-unit padding; **flip Z** (north up): `y = 64 - (z - minZ)/spanZ * 52 - 6`.
3. Emit `site/assets/ui/map_<name>.svg`: one `<path>` polyline (stroke `#fff`, width 1.6, round caps, `fill:none`), tower ticks as short verticals at `K.at(w.sm)` positions, gaps as dashed breaks (skip samples inside `g.a…g.b`).
4. Emit `site/assets/ui/maps.json`: `{ "<name>": { title, blurb, km: +(LEN/1000).toFixed(1), towers, gaps, svg: "map_<name>.svg" } }` (title/blurb from `MAP_META`).
5. Run: `node tools/map_preview.mjs`. Commit the outputs. Re-run whenever a route table changes.

The script is a tool, not shipped runtime code; keep it out of any future npm `files` allowlist unless tests need it.

## 5. `ui.js` changes (exact insertion points)

1. Import: extend the existing track import to `import { MAP, MAPS, MAP_META, TOWERS as TW, START, FINISH } from './track.js'`.
2. Menu: `const mn = el('nav','', item('Play', go('play','play'),'big'), item('Maps', open('maps')), item('Settings', open('settings')), item('Controls', open('controls')))`.
3. Metadata: `let MI = null; fetch('assets/ui/maps.json').then(r=>r.ok?r.json():null).then(j=>{MI=j; if(P=='maps') drawMaps()}).catch(()=>{})` at makeUI start (tiny file; panel works without it).
4. `keyFor = name => name === 'classic' ? 'best' : 'best.' + name` (reuse for `BK`).
5. `drawMaps()`: build `.mps` rows from `MAPS` (+ `MI` when present, else `MAP_META` and no thumbnail/stats); record line from `store.get(keyFor(name))`; medal word via the same thresholds source used by `finish` (see POLISH-ROADMAP P0 per-map medals; until then use `MEDALS`).
6. Panel: `panel('maps','Maps', el('div','rl', mps), el('div','two', item('Back', () => close())))`; register `maps: D.getElementById('maps')` in the `pn` map.
7. `side()`: add `else if (f == 'mp') { const s=[...e.parentNode.children], n=s[s.indexOf(e)+d]; n?.click() }` (mirror of the `ch` case).
8. Row click: if `name == MAP` → `close()`; else set aria-checked/roving tabindex, `H.dataset.cut=''`, `setTimeout(() => location.assign(urlFor(name)), 220)`.
9. `open('maps')` needs no special case beyond `sync()` (only `controls` redraws); call `drawMaps()` once at build and refresh record lines in `foot()`-adjacent places if cheap.

## 6. `ui.css` additions (append near the settings block)

```css
[data-p=maps] #maps{opacity:1;visibility:visible;transform:none;transition:opacity .32s .15s var(--ease),transform .5s .15s var(--ease)}
.mps{display:flex;flex-direction:column;gap:1.1rem;width:min(40rem,calc(100vw - 2*var(--m)))}
.mp{display:flex;align-items:center;gap:1.4rem;padding:.4rem 0;position:relative;outline:0}
.mp .th{flex:none;width:7rem;height:3.7rem}
.mp .th svg,.mp .th img{width:100%;height:100%;fill:none;stroke:#fff;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.8}
.mp[aria-checked=true] .th svg,.mp[aria-checked=true] .th img{stroke:var(--sun);opacity:1}
.mp .mt{display:block;font-size:1.42rem;color:rgba(255,255,255,.84)}
.mp[aria-checked=true] .mt{color:#fff;font-weight:600}
.mp .ms,.mp .mr{display:block;font-size:1.05rem;color:rgba(255,255,255,.72)}
.mp::after{content:"";position:absolute;left:0;right:0;bottom:0;height:max(1.5px,.11rem);background:currentColor;transform:scaleX(0);transition:transform .3s var(--ease)}
.mp[aria-checked=true]::after{transform:none}
.mp:focus .mt{color:#fff}
@media (forced-colors:active){.mp:focus{outline:2px solid}}
```

Reduced motion: add `.mp::after,.mp .mt` to the existing `prefers-reduced-motion` transition-none list. Pre-paint, dimming, `.pn.long` scrolling and focus handling need **no** new rules.

## 7. Acceptance criteria (binary)

1. Menu shows `Play / Maps / Settings / Controls`; mouse, keyboard and gamepad can open Maps and return with Esc/B.
2. Panel lists every `MAPS` entry with title, blurb, stats, record line; active map marked `Current` and checked.
3. Choosing another map dips, reloads with `?map=<name>`, and the ride/HUD/records belong to that map; choosing the current map only closes.
4. Records stay separate per map; classic records under the old `wall.best` key are untouched.
5. Background dim/shade identical to Settings panel; no new veil, gradient or render pass.
6. Focus never escapes the panel (`inert`), first row focused on open, opener restored on close; roving tabindex correct.
7. Short window (≤700 px height): panel scrolls via `.rl`, Back stays visible.
8. `prefers-reduced-motion` and `forced-colors` behave like existing panels.
9. `node tests/ride.mjs` and `DTW_MAP=switchback` variant unchanged (classic 90.1/109.2 s, 0 falls).
10. With `maps.json`/SVGs deleted, panel still lists maps and switching still works (graceful degradation).

## 8. Verification

- Gates from `HANDOFF.md` §4.
- Manual: open `http://localhost:5221/`, exercise criteria 1–8 with keyboard only, then gamepad; resize to 640×480 and 1280×700; toggle reduced motion in OS; check console clean.
- Regenerate thumbnails after any route edit: `node tools/map_preview.mjs`.

## 9. Risks / rollback

All changes additive; rollback = remove the menu item, panel, CSS block, exports and tool. Classic path untouched. Main risk is focus-model regressions — test criterion 6 explicitly. Effort: ~0.5–1 day including the script and checks.
