# Icons: art direction + workflow with Shaper (shaper.ui8.dev)

## 1. What Shaper is (verified 2026-12-31)

UI8's free browser tool: draw shapes/glyphs on a connective-dot grid, type shapes, merge them into soft blob compositions, use symmetry and ready-made glyphs, optionally stand the design up in 3D, and **export PNG, SVG or GLB**. Sources: UI8 Dribbble shot "Shaper" (Nov 2026), designzig collection page, launch posts. The site itself is a JS app (no server-rendered description).

**What it is good for here:** exploring glyph silhouettes (route line, tower, medal rosette, ghost rider, camera, flag) quickly, and exporting clean SVG outlines.
**What it is NOT for:** the menu's visual language is *thin stroke line-icons*, not filled blobs or 3D renders. Use Shaper for silhouette exploration, then normalize exports into the repo's stroke language (§2). Do not ship GLB/3D renders in the UI — they cost megabytes and clash with the line language.

## 2. Art-direction contract (from the existing code)

- **Language:** inline stroke SVG. Existing examples: `key()` arrows/mouse in `ui.js`, the charge arc (`.ca`), the loading wall line (`#ln` in index.html). Rules in `ui.css`: `fill:none; stroke:#fff; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round` (`.k svg,.mouse svg`).
- **Palette tokens:** `--sun:#ffd9a3`; ink `17,14,18`; medal gold `#ffd36b`, silver `#dbe7f7`, bronze `#f5ad79`; lacquer red / lantern gold appear in tower art (`assets/towers`, `towers.js`) — sample from there if an accent is needed. White stroke is the default; accents only for state (current map, medal won).
- **Contrast:** HUD text carries `--edge` shadows for ≥3:1 against the brightest sky (comment in ui.css). Icons over the live picture need the same treatment (thin dark edge/shadow), never a grey plate.
- **Metrics:** rem-based sizes like existing glyphs (`.k svg` ≈ .95em; mouse 1.72×2.5rem). New icons scale with `html{font-size:clamp(...)}`.
- **Accessibility:** `forced-colors` outlines exist for controls; icons are decorative (`aria-hidden`) unless they carry meaning alone, in which case pair with text (the repo always pairs).
- **Motion:** icons don't animate on their own; state transitions reuse existing `--ease` timings and `calm()`.

## 3. Workflow (step by step)

1. **License gate first.** Shaper is free to use, but the license of *exported assets* is not stated on the page. Before any export ships in the MIT code / npm package, confirm UI8's terms permit redistribution and modification; record the answer and provenance in `licenses/README.md`. **If unclear:** use Shaper only as a sketch reference and hand-author the final SVG in-repo (keeps the package MIT-clean). This gate is a human decision (HANDOFF §5).
2. In Shaper: draw the glyph on the grid at 24×24 logical units; use symmetry for rosettes/flags; merge points for soft silhouettes; keep 2D.
3. Export **SVG** (primary) and **PNG @2x** (only where a raster is needed: og/share imagery). Skip GLB unless a marketing hero ever needs it.
4. Normalize the SVG: strip fills/transforms/styles, set `viewBox="0 0 24 24"`, `fill:none`, `stroke:currentColor`, `stroke-width:1.7`, round caps/joins; simplify paths (Shaper blobs can be dense — reduce points until the silhouette reads at 16 px).
5. Integrate the way the repo already does: inline via `el()`/`innerHTML` in `ui.js` (like `key()`), or as `<img>`/CSS mask for static files under `site/assets/ui/`. Prefer inline for anything that changes color with state (`currentColor`).
6. Add sizing rules next to `.k svg` in `ui.css`; add the dark edge shadow when placed over the live picture.
7. Check at 16 px, 24 px and 2× DPR over a bright sky frame; check `forced-colors` and reduced-motion; add provenance line to `licenses/README.md`.

## 4. Icon inventory (what to make, where it goes)

| Icon | Use | Priority |
|---|---|---|
| Route line / switchback glyph | Maps panel rows (companion to generated thumbnails), menu `Maps` line optional | with picker |
| Tower / gate tick | splits HUD marker (P1.1) | P1 |
| Ghost rider outline | ghost toggle in settings + ghost label | P1 |
| Medal rosette (3 tiers) | end screen + picker record line (currently CSS dots; optional upgrade) | P1 |
| Flag / split flag | daily challenge badge (P1.3) | P1 |
| Camera | photo mode (P2) | P2 |
| Film frame / clip | clip export (P2) | P2 |
| Share arrow | share card (P2) | P2 |
| Speaker / wind | sound settings row (optional; settings currently text-only — keep text-first) | optional |

Restraint rule: the existing menu is **text-only and elegant**. Add icons where they speed scanning (map rows, HUD markers), not as decoration on every line.

## 5. Acceptance criteria

1. Every shipped icon matches §2 stroke/palette/metrics; reads at 16 px.
2. ≥3:1 contrast over the brightest sky frame (screenshot check), no grey plates.
3. State colors via `currentColor`; forced-colors and reduced-motion verified.
4. License gate passed and provenance recorded, or icon hand-authored in-repo.
5. No raster icons in the menu; total added asset weight < 50 KB (SVGs are ~1 KB each).

Effort: 0.5–1 day for the picker-era set, including the license check.
