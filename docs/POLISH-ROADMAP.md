# Polish & roadmap: making Down the Wall better without breaking its architecture

Priorities for a solo builder. Every item names where it lives, what "done" means, and rough effort. P0 = do with the map picker; P1 = next; P2/P3 = need human scope approval. The do-not-build list at the end is part of the spec.

## P0 — correctness & feel (≈1–2 days total)

### P0.1 Fixed-dt autopilot (correctness)
`pilot()` is called once per rendered frame with variable dt (`main.js` ~536), while `tests/ride.mjs` steps it at 1/60. Result: the demo bot's line varies with framerate (observed: browser run splashed at gap3 where headless did not).
**Change:** accumulate frame dt and call `pilot` in fixed 1/60 slices inside `sim()`/the bot branch, mirroring the test. **Done:** `?bot=1` produces the same fall count at 30, 60 and 144 Hz (throttle via devtools); headless numbers unchanged. Effort: 2–3 h.

### P0.2 Per-map medal times
`MEDALS = {gold:95,silver:115,bronze:150}` in `ui.js` is global; switchback is ~1 s slower for the same skill. **Change:** `MEDALS_BY_MAP` in `track.js` `MAP_META` (data, not DOM), `finish()` and the picker record line read the active map's table; suggested switchback `{gold:97,silver:118,bronze:153}` (taste decision — human confirms). **Done:** end screen and picker agree per map; classic unchanged. Effort: 2 h.

### P0.3 Landing feel
Hard landings currently read flat. **Change:** in `main.js` camera (`function camera`, look state ~145) add a short vertical dip scaled by impact (reuse existing shake toggle `settings.shake`), and a dust burst via `life.js` dust emitter at the contact point; gamepad rumble pulse on crash/landing where `navigator.getGamepads()[i].vibrationActuator` exists. **Done:** landing at >8 m/s visibly dips and puffs; `shake:false` and `calm()` disable it; no effect on physics. Effort: 3–4 h.

### P0.4 Speed feel
**Change:** FOV widens ~+6° at top speed (ease via existing `ez()`), wind gain in `sound.js` scales with `r.v`; both respect existing settings (`fov`, `volume`). **Done:** measurable FOV/gain curve, no motion sickness complaints at `calm()`, settings still authoritative. Effort: 2 h.

### P0.5 Medal sting
`ui.on.medal` hook already fires at 1.32 s. **Change:** `sound.js` adds three short stings (gold/silver/bronze) reusing existing bell/metal samples; wire in `main.js` `medal:k => snd?.ui?.(k)` path. **Done:** sting plays once per finish, silent at volume 0. Effort: 2 h.

### P0.6 Zone-keyed hints
Hints fire from state today; the leap hint is hardcoded text in `main.js` ~594. **Change:** drive hint ids from `K.zoneAt(r.s)` (gap approach, leap runup, first stairs) with the existing `seen` persistence; keep texts in `HINTS`. **Done:** hints appear at the right places on both maps and never repeat after learnt. Effort: 2–3 h.

## P1 — replayability (≈3–5 days)

### P1.1 Ghost race + tower splits (the headline feature)
Records exist; ghosts do not. **Approach (deliberate):** record **position+orientation samples at 20 Hz** during a run (≈40–80 KB), not inputs — playback needs no physics, so there is **zero cross-browser determinism risk**. Store best-run ghost per map in `localStorage` (key `ghost.<map>`), render as a translucent rider (reuse `rider.js` mesh with a ghost material), toggle in settings. Splits: at each `TOWERS[i].sm` show ±delta vs best in the HUD (reuse `.jm` popup styling, smaller).
**Done:** ghost replays smoothly at any framerate; splits show at all six towers; ghost of a deleted/older record never crashes; storage quota failure degrades to "no ghost". Effort: 2–3 d.

### P1.2 Trick scoring + combos
Whip/no-hands/superman + air time exist. **Change:** score = air time × trick multiplier × clean-landing bonus (impact below threshold), combo chain within 2 s of landing; popup via existing `ui.jump`-style element; new line on end screen; persisted best score per map. **Done:** score deterministic from sim state (headless-testable), no physics changes, `calm()` simplifies popups. Effort: 1–2 d.

### P1.3 Daily challenge (the "different approach" that fits the constraints)
A date-seeded variant **without new geometry**: seed = YYYYMMDD → deterministic shuffle of `OBST` fractions + a modifier set drawn from existing knobs (fog `uFog`, season `PAL`, sun ±few degrees, no-brakes, one-life). Same corridor, same kit. Local daily best + streak in `localStorage`; menu badge.
**Done:** same seed ⇒ identical obstacle layout on any machine (pure function, unit-testable in Node); modifiers never touch baked terrain; classic/switchback untouched. Effort: 1 d.

## P2 — sharing & reach (scope approval required)

- **Photo mode:** free camera + hide UI + render-on-demand capture (`preserveDrawingBuffer` stays off; render one frame then `toBlob`). 1 d.
- **Clip export:** `canvas.captureStream(30)` + `MediaRecorder` → webm download, last-N-seconds ring buffer optional. 1 d. Perf-gate: only on `high/medium`.
- **Share card:** client-side canvas PNG (route name, time, medal, route-line SVG) for social posts; per-map `og:` tags remain static (static host cannot render OG server-side — do not fake it). 0.5 d.
- **PWA:** service worker precache of the asset list (reuse `EARLY` + `MODS` as the manifest source), versioned cache keyed by a build hash; installable offline play for non-devs. 1–2 d incl. cache-invalidation testing. This is the real reach feature for players, more than npm.

## P3 — mobile/touch (big bet, approval required)
Virtual controls + UI reflow + phone GPU tuning against the existing `STEPS` ladder. 1–2 weeks. Only if the goal is players, not developer-demo appeal.

## Do NOT build (and why)

- **Procedural routes/terrain.** Mountains, shade and mist are baked for the classic corridor; `route_check` only adapts ground near the wall. Random routes look dark/broken. Variety comes from route tables + modifiers, not generation.
- **Real-time multiplayer, accounts, cloud saves.** Needs backend + netcode; contradicts the zero-dependency static-host architecture. Async ghost files give most of the fun for a fraction of the cost.
- **Electron/Tauri wrapper.** 100+ MB, signing, update plumbing; the browser is already the runtime.
- **Runtime npm deps in `site/`** (express/open/commander/etc.). The install graph stays empty; it is a security and maintenance feature.
- **Engine rewrite / Godot port.** Sunk-cost trap; the current architecture is the product's advantage.
- **New grey veils/gradients over the canvas for UI.** Legibility is solved with multiply shades + canvas filter; adding veils doubles the problem and breaks the look.
- **Hot-swap of track modules at runtime.** See MAP-PICKER §1.

## Suggested solo schedule

Week 1: map picker + P0. Week 2: P1.1 ghost+splits. Week 3: P1.2 scoring + P1.3 daily. Then decide P2 from player feedback, not from feature envy.
