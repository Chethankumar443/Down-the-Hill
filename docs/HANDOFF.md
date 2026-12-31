# Handoff: Down the Wall — map picker, polish, icons

**For:** the coding agent that will implement this (Antigravity CLI or equivalent).
**From:** architectural review of the repository as it stands on 2026-12-31.
**Status of this handoff:** specification only. No code was changed to produce it, except the multi-map groundwork already shipped earlier the same day (see §2).

Read the documents in this order:

1. `ARCHITECTURE.md` — how the existing game works. **Read it fully before editing anything.** It is the contract: the implementation must extend this architecture, not replace it.
2. `TODO.md` — the current build request: launch-section chooser (rider / costume / bike paint / map), phased 0–7 with acceptance criteria and the female-rider asset contract.
3. `MAP-PICKER.md` — the map group of that chooser, in full detail.
4. `POLISH-ROADMAP.md` — prioritized polish and new-feature ideas, with acceptance criteria and a do-not-build list.
5. `ICONS-SHAPER.md` — icon art direction and the workflow using https://shaper.ui8.dev/.

## 1. Rules for the implementer

- **Additive changes only.** New panels, new exports, new CSS rules. Do not rewrite `track.js`, `core.js`, `ui.js` structure, the loading line, or the render pipeline.
- **Zero runtime dependencies.** No npm packages in `site/`. No build step. Plain ESM + the existing importmap (`three` → `vendor/three.module.js`).
- **Same visual language.** Menus are DOM over the live WebGL canvas; the picture is dimmed by the existing CSS (`[data-p] #c` filter + `.sc.f` multiply shade), never by a new grey veil or gradient. Icons are inline stroke SVG (see `ICONS-SHAPER.md`).
- **Same interaction model.** One focus model for mouse, keyboard and gamepad (`[data-f]` stops, `move/side/back` in `ui.js`). Every new control must work with W/S/A/D + arrows, Enter/Space, Esc, and gamepad d-pad/A/B.
- **Respect `calm()`** (`prefers-reduced-motion`) and `forced-colors` exactly as existing panels do.
- **Verify before claiming done.** Gates in §4. A feature is not done until its acceptance criteria pass.
- If a spec detail conflicts with what the code actually does, **the code wins** — stop and report the conflict instead of forcing the spec.

## 2. Groundwork already shipped (do not redo)

- `site/js/track.js`: `PLAN` became `PLANS { classic, switchback }`; `export const MAP` selected by `?map=<name>` (browser) or `DTW_MAP=<name>` (Node). Unknown names fall back to `classic`. Classic numbers are byte-identical to the original route.
- `site/js/ui.js`: records are stored per map (`BK`: `best` for classic, `best.<map>` otherwise); menu/HUD tower fractions are computed from `track.js` (`TOWERS`, `START`, `FINISH`) instead of hardcoded constants.
- `tests/ride.mjs`: output lines are prefixed with `[map]`.
- `README.md`: "Other maps" section documents the invariants and commands.

Verified at ship time: classic headless ride identical to baseline (90.1 s / 109.2 s, 0 falls both modes); switchback finishes both modes (1 fall in leap mode, within the project's ≤2 gate); `route_check.MOVED` is `false` for classic and `true` for switchback; browser render of switchback checked visually with no console errors.

## 3. Execution order

1. **Map picker** (`MAP-PICKER.md`) — includes the small `track.js` export additions and the `tools/map_preview.mjs` authoring script.
2. **P0 polish** (`POLISH-ROADMAP.md` §1): fixed-dt autopilot, per-map medal times, landing/speed feel, medal sting, zone-keyed hints.
3. **Icons** (`ICONS-SHAPER.md`) — needed by the picker thumbnails' companion glyphs and later features; do the license gate first.
4. **P1 replayability** (ghost + splits, then trick scoring) only after 1–3 are verified.
5. Anything in the do-not-build list requires a human decision, not agent initiative.

## 4. Verification gates (run after every step)

```bat
cd "C:\Users\cheth\Desktop\Awesome docs\down-the-wall"
node tests/ride.mjs
set "DTW_MAP=switchback"&& node tests/ride.mjs
node start.mjs 5221
```

- Headless: both maps finish in both leap modes (`leap=1` and `leap=0`), ≤2 falls each. Classic numbers must stay 90.1 s / 109.2 s, 0 falls — any drift means a regression in shared code.
- Browser: open `http://localhost:5221/` and `http://localhost:5221/?map=switchback`. Check the feature's manual checklist in its spec. Console must show no errors (pre-existing three.js shader *warnings* X3595/X4000 are known and acceptable).
- Optional real-browser automation: `npm install playwright` once, then `node tests/browser.mjs`.
- Port note: 5220 may be occupied by an unrelated older session serving a different copy of the folder. Always verify against your own server port.

## 5. Open decisions reserved for the human

- Whether to publish the npm CLI package (plan reviewed, not built; name `down-the-wall` was free on 2026-12-31).
- Whether Shaper-exported art may ship in the MIT package (license gate in `ICONS-SHAPER.md`).
- Any P2/P3 roadmap item (photo mode, clips, PWA, mobile) — scope approval required.
- Per-map medal thresholds (suggested values in `POLISH-ROADMAP.md`, taste decision).
