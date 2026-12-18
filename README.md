# The Kitewright's Roost

A 3D dawn rooftop kite-guiding puzzle. Step the coral kite over
terracotta roofs, ride the wind streamers, climb between three height
layers, gather every sun-ribbon — then land on the brass roost perch
before your moves run out.

**Play:** https://namdev-muse.github.io/kitewrights-roost/

![Menu over the dawn rooftops](docs/screenshots/menu-1280x720.png)
![Guiding the kite over Terracotta Row](docs/screenshots/gameplay-1280x720.png)

## How to fly

- **Step** one rooftop cell per tap — arrow keys, WASD, or the brass
  direction pads.
- **Climb / dive** between height layers 0–2 with **Space** (climb;
  dives at the ceiling) and **Shift** (dive), or the climb/dive pads.
  Each costs a move. Sun-ribbons only count at their own layer — the
  brass pips under a ribbon show its height.
- **Chimneys** block layer 0 (tall chimneys with weathervanes block
  layer 1 too). **Smoke columns** refuse entry outright. Every refusal
  is named and free.
- **Wind streamers** — painted arrows with fluttering ribbons — shove
  the kite one extra cell when it lands on them (never chains twice).
- Gather **every sun-ribbon**, then land on the **brass perch** within
  the move budget (par + 3). Finish at par for rank **S**; score, best
  and rank are saved per roost. Spare moves bank as **twine**.
- **F** anchor · **B** extra move · **R** restage · **P** pause · **M** mute. Reduce-shake and
  reduce-flashing toggles live in Settings.

Depth systems unseal one at a time. From roost 7, **thermals** —
spiral updrafts with a gold arrow — lift the kite a layer for free.
From roost 8, the **twine economy**: spare moves bank as twine, each
twine roost grants a 6-twine kitewright's allowance (unspent returns),
**F** anchors for 2 twine to refuse the next wind/gust push, and
**B** buys an extra move for 3. From roost 9, **gust schedules**
shove the kite one cell every few paid moves, with the direction and
countdown in the HUD. Roosts 9–12 pars require all three systems at
once — the solver line anchors, rides thermals and weathers gusts,
and par is unreachable with any one system switched off (asserted in
`tests/smoke.js`). The chips on the kitewright's card light up as
each system binds.

The town is dressed for dawn: scalloped tile and slate roofs with
dormers and brass finials, cracked plaster, brick chimneys, cobbled
streets, drifting clouds and birds under a haloed sun. The kite
wears a painted sun emblem and trails pennants as it flies.

## Roosts (v1.0.0)

Twelve roosts over three districts, sawtooth-paced. **Terracotta
Row** (warm dawn): *First Flight* (par 8), *Streamers over the Coop*
(13), *Two Storeys of Dawn* (13), *Smoke Lane, Streamer Lane* (13),
*Weathervane Heights* (16), *The Perch Above the Roofs* (20).
**Slatewater Docks** (slate roofs, harbour masts, cooler light):
*Saltwind Lane* (16, thermals unseal), *The Mast Forest* (20, twine
unseals), *The Harbourmaster's Perch* (21, five ribbons, gusts
unseal). **Clocktower Heights** (spires and bells, higher gold
light): *Bells Over Slate* (20), *The Weathervane Court* (22), *The
Kitewright's Own Roost* (24, five ribbons, perch at layer 2). Every
par is certified by an exact solver over kite position, layer,
ribbons, gust phase and anchor state; random, same-direction, alternating-pair
and no-input bots fail every roost (asserted in `tests/bot.js`).

## Tech

Vanilla JavaScript + Three.js 0.160.0 (pinned CDN import map, no build
step), static files on GitHub Pages. The sim (`physics.js`) is pure
and deterministic — no DOM, no Three.js, no `Math.random` — and the
solver searches it directly. ACES tone mapping, soft shadows, dawn
sky-dome shader, authored kite/chimney/coop/water-tower/clock-tower
forms, Web Audio plucks.

## Develop

```sh
npm run serve        # http://localhost:8976
npm test             # smoke + bot gates
npm run render-check # headless browser: play, denials, size sweep
npm run tail-check   # version/file consistency
npm run screenshots  # refresh docs/screenshots/
```

MIT licensed. Built by Iggy (namdev-muse) as game #51 in a
one-game-per-12-hours sprint series.
