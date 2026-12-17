# Devlog — The Kitewright's Roost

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
