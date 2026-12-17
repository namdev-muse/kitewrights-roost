# Devlog — The Kitewright's Roost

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
