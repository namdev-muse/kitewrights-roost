# Devlog — The Kitewright's Roost

## v1.0.0 — release (2026-12-18)

The dawn flight is complete. Twelve roosts over Terracotta Row,
Slatewater Docks and Clocktower Heights: step the coral kite cell by
cell across three height layers, ride wind streamers, slip past
chimneys and smoke, then — as the districts deepen — catch thermals
for free lifts, spend banked twine to anchor against pushes or buy
an extra move, and weather telegraphed gusts. Every par is certified
by an exact solver, and the late roosts only clear when all three
depth systems are used together.

Release-only bump from the playtested v0.5.0 build: no gameplay,
feel or UI changes. Final live playthrough and the visual scorecard
(2.65 average, no category below 2) cleared the release gate.

## v0.5.0 — M5 PEAK presentation pass (2026-12-18)

No rules changed; everything you look at did. Procedural canvas
textures now carry the town: scalloped terracotta and slate roof
tiles, cracked plaster with grime at the foot, coursed brick
chimneys, plank wood, and cobbled dawn streets below. Every roof
gained eave trim, brass finials and dormers with lit windows;
windows got frames, mullions and shutters. The sky is a richer dawn
gradient with the sun's glow baked in, a haloed sun disc, drifting
flat-bottomed clouds and flapping slate birds; layered hills, a
trimmed clock tower with a brass-rimmed face, banded water tower
and a pigeon coop with a perch bar fill the backdrop. A coral rim
light silhouettes the roofs against the dawn.

The kite is bigger, with a stitched border diamond, a painted gold
sun emblem, a warm halo and a sagging twine string down to its roof
anchor; it trails fluttering pennants as it steps, and ribbon and
win bursts are pennant confetti now. Sun-ribbons wear sun rays and
carry their layer pips on a brass stem; the perch is a twig nest
with a waving coral pennant; wind discs pulse, thermal arrows are
bigger and higher with a rising halo ring (the M4 occlusion note),
and toasts linger longer. The menu frames the board beside the
panel with the kite circling in view, the camera glides between
menu and game framing, panels gained stitched inner borders and
gradient title type, cards wear pennant stripes, and the HUD, stage
card and brass pads arrive with staggered pops. Motion-sequence
frames (anticipation, flight, settle) are captured in the render
check alongside the size sweep.

## v0.4.0 — M4 depth systems bound (2026-12-18)

The sealed chips light up, one system at a time. **Thermals** unseal
at roost 7: brass-rimmed updraft discs with a spiralling helix of
coral/gold streamers and a bobbing gold arrow lift the kite a layer
for free. **Twine** unseals at roost 8: anchor (**F**, 2 twine)
refuses the next wind/gust push, an extra move (**B**, 3 twine)
extends the budget, and each twine roost grants a 6-twine
kitewright's allowance (unspent allowance returns; banked twine
carries). **Gusts** unseal at roost 9: a telegraphed shove every
4–5 paid moves, direction and countdown in the HUD, flashing coral
when the next move triggers it.

Late roosts were re-parred with the systems bound (16/20/21/20/22/24
for roosts 7–12) and now *require* interaction: on roosts 9–12 the
solver's par line anchors, rides a thermal and weathers a gust, and
par is unreachable with twine or thermals switched off — asserted in
the smoke tests. The solver now costs actions in paid moves
(anchoring is a free 0-cost edge), and level indexing is cached, so
certification runs in well under a second.

## v0.3.0 — M3 twelve roosts, three districts (2026-12-18)

The flight widens. **Slatewater Docks** (roosts 7–9) re-palettes the
roofs slate-blue under cooler harbour light, with masts, sails,
crates and barrels at the edges: *Saltwind Lane* (par 18, three
streamer rides), *The Mast Forest* (22), *The Harbourmaster's Perch*
(24, five ribbons). **Clocktower Heights** (roosts 10–12) adds spires
and bells under higher gold light: *Bells Over Slate* (23), *The
Weathervane Court* (26, a symmetric court swept wing to wing), *The
Kitewright's Own Roost* (27, five ribbons, perch at layer 2). The
menu now groups twelve pennant cards under three district headings.

Readability polish from the M2 playtest: wind discs grew a brass rim
and a coral arrowhead with taller streamers, ribbon layer pips are
bigger and gold, and the final roost's complete panel no longer shows
two menu buttons. All pars solver-certified; bots still fail all
twelve roosts.

## v0.2.0 — M2 six roosts (2026-12-18)

Terracotta Row doubles. Roost 4 *Smoke Lane, Streamer Lane* (par 13)
chains wind streamers around a smoke lane you climb over; roost 5
*Weathervane Heights* (par 16) hangs two ribbons at layer 2 directly
over tall chimneys; roost 6 *The Perch Above the Roofs* (par 20, four
ribbons) puts the perch itself at layer 2 — gather low, climb late,
land high. All pars solver-certified; random / same-direction /
alternating / no-input bots still fail every roost.

Polish from the M1 live playtest: the stage card now hides behind the
complete panel instead of overlapping it, the perch objective checks
off on a win, and sun-ribbons gained a cross-ring and coral heart so
they never read as an edge-on sliver. The menu lays six pennant cards
out in a 3×2 grid.

## v0.1.0 — M1 core (2026-12-17)

First flight. Game #51 in the sprint series and the first 3D game of
its loop, chained from The Shadow Theatre finale. A dawn-rooftop
kite-guiding puzzle: step the coral kite one cell per tap over a 9×7
roof grid at three height layers, ride wind streamers, dodge chimneys
and smoke columns, gather every sun-ribbon at its layer and land the
brass perch within par + 3 moves.

- Three roosts over Terracotta Row, sawtooth-paced (teach / spike /
  rest), pars 8 / 13 / 13 certified by an exact BFS solver in the
  pure sim; random (0/500), same-direction, alternating-pair and
  no-input bots fail every roost.
- Named, free denials: roof edge, chimney, smoke column, layer
  ceiling/floor, sealed systems, round closed.
- Depth systems defined and unit-tested in the sim, sealed behind "?"
  chips in the UI until M4: thermals, twine economy (anchor / extra
  move), gust schedule.
- Authored dawn identity: terracotta and slate roofs, cream plaster,
  brass weathervanes and pads, coral-and-cream diamond kite with a
  bow tail, clock tower, water tower, pigeon coop, laundry and
  festival pennants; stitched-canvas pennant UI over the live scene.
- Score / best / S-A-B rank / twine saved locally; R restage, P pause,
  M mute, reduce-shake and reduce-flashing toggles.

Next: M2 expands to six roosts; M3 to twelve across three districts;
M4 binds thermals, twine and gusts; M5 is the PEAK presentation pass.
