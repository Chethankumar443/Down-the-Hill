# Down the Wall

A mountain bike ride down the Great Wall, 1.8 km from the highest watchtower to the gate by the lake. It runs in a browser. No engine, no build step, nothing to install: plain JavaScript modules, three.js for the picture, Jolt Physics for the falls.

Play the original: https://anstap-ride.pages.dev

## Start it

### Play via npm

Run it straight from npm with Node.js 18+:

```
npx down-the-wall
```

Or install it globally and launch with `play` (or `down-the-wall`):

```
npm install -g down-the-wall
play
```

To update an existing global install to the latest version:

```
npm install -g down-the-wall@latest
```

This starts a local HTTP server (port `5220`, or the next free port if busy) and opens the game in your default browser automatically.

| Flag | What it does |
|---|---|
| `-p, --port <n>` | Use a specific port (default `5220`) |
| `-m, --map <name>` | Launch directly on `classic` or `switchback` |
| `--daily` | Launch today's Daily Challenge |
| `--no-open` | Start the server without opening a browser tab |
| `-h, --help` | Print CLI help |

### From source

You need Node.js (18+) or Python 3. Open a terminal in this folder and run:

```
node start.mjs
```

or, if you have Python and no Node:

```
python start.py
```

Then open http://localhost:5220 in Chrome or Edge. A double click on `index.html` will not work because ES modules and Web Workers require an HTTP server. After any edit in `site/`, reload the page.

## What is in the game

- **Customize (`Kit`, `Bike`, `World`, `Map`):** Live 3D preview beside the menu. Pick jersey kits (including medal-unlockable **Imperial** and **Jade**), bike frame paints, world atmospheres (**Sunrise**, **Snow**, **Mist**, **Dusk**), and routes (**The Classic Ride** or **Switchback**).
- **Ghost race & tower splits:** Your best clean run per map is recorded at 20 Hz with its look snapshot and replayed as a translucent ghost, with live `±` split times at each watchtower.
- **Tricks & combos:** Whip, No-hands, and Superman tricks score points from air time, clean landings, and 2-second combo chains.
- **Daily challenge (`?daily=1`):** Date-seeded obstacle shuffle and modifiers (mist, sun shift, no-brakes, one-life) with streak tracking.
- **Photo mode, clips & share cards:** Pause to enter free-camera Photo mode (`Space` snaps a PNG) or record a `.webm` clip on High/Medium graphics; on the finish screen, export a `1200×630` PNG Share Card.
- **Mobile & offline PWA:** Touch devices get virtual steer/pedal/brake/jump controls and automatic GPU tuning (`?phone=1` previews touch controls on desktop). Installable offline via the web manifest and service worker.

## Keys

| Key | What it does |
|---|---|
| W / S | pedal / brake |
| A / D | lean and turn, in the air: whip |
| Space | hold, let go to jump. A longer hold jumps higher |
| Shift, E | in the air: no hands, superman |
| Mouse | look around |
| R | back to the last tower |
| Esc | pause |

A gamepad works too.

## See it drive by itself

- http://localhost:5220/?bot=1 the autopilot rides
- `?s=600` start 600 m down the wall, `?q=high` or `medium`, `low`, `tiny` fix the graphics
- `?m=terrain,wall,rider` load only these parts

## Other maps

Same kit, different route. Open `http://localhost:5220/?map=switchback`: tighter sweeps, longer stairs, a chicane before the third tower, wider gaps. The classic route is unchanged at `/`. Watch it ride itself: `?map=switchback&bot=1`.

- Every map reuses the same textures, towers, trees and rider: the whole world derives from the route tables (`PLANS` in `site/js/track.js`).
- The ground follows a new route while loading (`route_check.js`), but the mountains, their shade and the mist were made for the classic route. Keep new routes in the same valley and look at the whole ride before sharing it.
- A new route must keep six towers `T1`–`T6` (flat and straight), every named piece, three gaps in order (`gap1`–`gap3`), and the leap `runup` → `edge` → `loopA`…`loopG` → `leapLand`.
- Best run and longest jump are kept per map.
- Check another map without a picture: `set "DTW_MAP=switchback" && node tests/ride.mjs` on Windows, `DTW_MAP=switchback node tests/ride.mjs` on macOS/Linux.

## Check your changes

```
node tests/ride.mjs
```

This plays the whole ride in a second, without a picture. If the autopilot reaches the finish, your route is possible. For pictures and errors from the real page: `npm install playwright` once, then `node tests/browser.mjs`.

## Where to change what

| You want to change | Open | Look for |
|---|---|---|
| The route: length, turns, stairs, gaps | `site/js/track.js` | `PLANS` (one table per map), one line per piece: length in m, turn in degrees (+ is right), slope, kind (`d` paved, `s` stairs, `g` gap, `T` tower), name |
| Ramps, plank bridges, things in the way | `site/js/track.js` | `RAMPS`, `BRIDGES`, `OBST` |
| How the bike rides: grip, brakes, jump, air | `site/js/ride.js` | `T`, one line with all numbers |
| The camera and the mouse | `site/js/main.js` | `function camera` |
| The bike's paint and logo | `site/js/bike.js`, `site/assets/rider/bike_k.*` | `paint under clear coat` |
| The sun | `site/js/track.js` | `SUNV`: direction and height in degrees |
| Season, colour of the leaves | `site/js/forest.js` | `PAL`, three colours per kind of tree |
| Mist and haze | `site/js/core.js` | `uFog` |
| Colour of the final picture | `site/js/core.js` | `uG`: bloom, contrast, saturation, gain |
| Menu, keys, hints, medals | `site/js/ui.js`, `site/css/ui.css` | `CONTROLS`, `HINTS`, `MEDALS` |
| Steps of the automatic quality | `site/js/main.js` | `STEPS` |

Three things to know before you change the route:

1. **Keep every piece that has a name.** The code looks for `'sweep1'`, `'T3'` and so on. Change their numbers, add new pieces without a name, but do not delete a named one.
2. **The ground follows you.** The mountains were made for the old route. When a route in `PLANS` changes, `site/js/route_check.js` notices it and lifts the ground under the new wall while the game loads. The last gate always stays at the height of the lake. This is made for trying things out. The mountains, their shade and the mist stay where they were, so a route that turns towards a mountain gets dark. Look at the whole new route before you share it.
3. **Towers stay flat and straight.** Slope 0 and turn 0 for every `T`.

If you move the sun, know that the shade of the mountains (`assets/terrain/field.pak`) and the light inside the towers were calculated for the old sun. A few degrees are fine.

## What each file does

| File in `site/js` | Job |
|---|---|
| `track.js` | the route: the only place that knows where the wall is. Everybody else asks it |
| `ride.js` | the ride itself: 240 steps a second, no picture, no three.js |
| `pilot.js` | the autopilot for tests |
| `main.js` | puts the parts together: input, camera, modes, loading, automatic quality |
| `core.js`, `sky.js` | the picture: air, sun, shadows, mist, sharpening over time, colour |
| `tex.js`, `tex_worker.js` | pictures: small ones first, full ones after the menu |
| `masonry.js` | stone, tile and wood for everything that is built |
| `terrain*.js` | mountains, lake, rocks, boulders |
| `route_check.js` | moves the ground when you change the route |
| `wall*.js` | the wall: every brick near you is a real brick |
| `towers*.js` | six towers with doors, lanterns, flags, fires |
| `forest*.js`, `plants*.js` | trees and grass, and the wind in them |
| `rider.js`, `bike.js` | the man and the bike |
| `phys.js`, `crash.js`, `loose.js` | Jolt Physics: falls and fruit baskets |
| `life.js` | birds, falling leaves, dust |
| `sound.js` | all sound |
| `ui.js` | menu, settings, result |
| `multi.js`, `pak.js`, `pak_w.js`, `tick.js` | many pieces in one draw, packed files, pauses for the page |

World: metres, `+y` up, `-z` north, `+x` east. `s` is the distance along the wall, `t` the metres to the right of its middle.

The files in `site/assets` ending in `.pak`, `.bin` and `.glb` are packed, `pak.js` and the workers next to it open them. A normal 3D program will not read them. The scripts that made the mountains, the towers, the trees and the rider before the game are not in this package.

## Put it online for free

Cloudflare Pages costs nothing for this and does not count visits. The game has about 190 files, the largest is 2 MB.

By hand: make a free account at cloudflare.com, open Workers & Pages, create a Pages project, choose to upload files, and drop the `site` folder there.

By command, better for updates:

```
npx wrangler login
npx wrangler pages project create my-game --production-branch main
npx wrangler pages deploy site --project-name my-game --branch main
```

Your game is then at `https://my-game.pages.dev` (if the name is free). Any other host for static files works too, for example GitHub Pages or Netlify.

For a link with a picture in posts and chats, write the full address into `og:url`, `og:image` and `twitter:image` at the top of `site/index.html`.

## Differences from the live game

- The code is laid out one statement per line so you can read it. The live version is the same code made small.
- The biggest pictures are compressed a little more, so that everything fits into one download. Pictures are AVIF only: a browser older than 2022 shows the smaller copies.
- `route_check.js` is only in this package.

## Licence

The code is MIT: use it, change it, sell it, keep the licence file. Scans and sounds are CC0. three.js and Jolt Physics are MIT, the font is under the Open Font License. Details: `licenses/README.md`.
