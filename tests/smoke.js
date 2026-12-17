// The Kitewright's Roost v0.3.0 — sim smoke tests: solver-certified
// pars, named free denials, wind chain-once, smoke/chimney/layer
// blocks, sealed depth systems + their bound behaviour (thermal lift,
// twine anchor/extra, gust schedule), score/rank/twine banking.
import {
  VERSION, LEVELS, createState, applyAction, solve, scoreFor, rankFor, twineBanked,
} from '../physics.js';

let passed = 0, failed = 0;
const check = (name, cond, extra) => {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
};

check('version is 0.3.0', VERSION === '0.3.0');
check('twelve roosts (M3)', LEVELS.length === 12);
check('M2 pars 13/16/20', LEVELS.slice(3, 6).map((l) => l.par).join('/') === '13/16/20');
check('roost 6 perch above the roofs (layer 2)', LEVELS[5].perch.layer === 2);
check('roost 5 ribbons over tall chimneys at layer 2', LEVELS[4].ribbons.filter((r) => r.layer === 2).length === 2);
check('M3 pars 18/22/24/23/26/27', LEVELS.slice(6).map((l) => l.par).join('/') === '18/22/24/23/26/27');
check('three districts 6/3/3', ['Terracotta Row','Slatewater Docks','Clocktower Heights']
  .map((d) => LEVELS.filter((l) => l.district === d).length).join('/') === '6/3/3');
check('roost 12 perch at layer 2, five ribbons',
  LEVELS[11].perch.layer === 2 && LEVELS[11].ribbons.length === 5);
for (const lv of LEVELS) {
  const line = solve(lv);
  check(`${lv.name}: solver certifies par ${lv.par}`, line && line.length === lv.par,
    line && line.length);
  check(`${lv.name}: budget is par+3`, lv.budget === lv.par + 3);
  const s = createState(lv);
  for (const a of line) applyAction(lv, s, a);
  check(`${lv.name}: solver line wins at par, rank S`,
    s.status === 'won' && s.moves === lv.par && rankFor(lv, s.moves) === 'S');
  check(`${lv.name}: twine banked on par win is 3`, twineBanked(lv, s) === 3);
  check(`${lv.name}: score positive`, scoreFor(lv, s) > 0, scoreFor(lv, s));
}

// Named free denials.
{
  const lv = LEVELS[0];
  const s = createState(lv);
  let r = applyAction(lv, s, 'bogus');
  check('unknown move denied by name, free', !r.ok && r.denial === 'unknown move' && s.moves === 0);
  s.x = 0; r = applyAction(lv, s, 'W');
  check('roof edge denied by name, free', !r.ok && r.denial === 'roof edge' && s.moves === 0);
  s.x = 3; s.y = 3; r = applyAction(lv, s, 'E'); // chimney at 4,3
  check('chimney denied by name, free', !r.ok && r.denial === 'chimney' && s.moves === 0);
  s.layer = 1; r = applyAction(lv, s, 'E');
  check('short chimney passable at layer 1', r.ok && s.x === 4);
  s.layer = 2; r = applyAction(lv, s, 'up');
  check('layer ceiling denied by name, free', !r.ok && r.denial === 'layer ceiling');
  s.layer = 0; r = applyAction(lv, s, 'down');
  check('layer floor denied by name, free', !r.ok && r.denial === 'layer floor');
  r = applyAction(lv, s, 'anchor');
  check('sealed twine denied by name', !r.ok && r.denial === 'twine is sealed');
  s.status = 'won'; r = applyAction(lv, s, 'E');
  check('round closed denied by name', !r.ok && r.denial === 'round closed');
}
{ // smoke + tall chimney (roost 2: smoke 5,2 L0; tall chimney 4,2)
  const lv = LEVELS[1];
  const s = createState(lv); s.x = 5; s.y = 3;
  let r = applyAction(lv, s, 'N');
  check('smoke column denied by name, free', !r.ok && r.denial === 'smoke column' && s.moves === 0);
  s.x = 4; s.y = 3; s.layer = 1; r = applyAction(lv, s, 'N');
  check('tall chimney blocks layer 1', !r.ok && r.denial === 'chimney');
  s.layer = 2; r = applyAction(lv, s, 'N');
  check('tall chimney passable at layer 2', r.ok && s.y === 2);
}
{ // wind push + chain at most once (roost 2: wind 6,2 E -> 7,2 wind N)
  const lv = LEVELS[1];
  const s = createState(lv); s.x = 5; s.y = 2; s.layer = 1;
  const r = applyAction(lv, s, 'E'); // land 6,2, pushed to 7,2, no second push north
  check('wind pushes one extra cell, chains once',
    r.ok && s.x === 7 && s.y === 2 && r.events.some((e) => e.type === 'wind'),
    `${s.x},${s.y}`);
  check('wind push costs no extra move', s.moves === 1);
}
{ // ribbon only at its layer (roost 3 ribbon 3,3 layer 1)
  const lv = LEVELS[2];
  const s = createState(lv); s.x = 2; s.y = 3; s.layer = 0;
  applyAction(lv, s, 'E');
  check('ribbon ignored at wrong layer', s.ribbons === 0);
  applyAction(lv, s, 'up');
  check('ribbon collected on climb into its layer', s.ribbons === 1);
}
{ // bound depth systems (M4 behaviour, unit-tested at M1)
  const lv = {
    name: 'systems probe', start: { x: 1, y: 3, layer: 0 }, perch: { x: 8, y: 3, layer: 0 },
    ribbons: [{ x: 4, y: 2, layer: 1 }], chimneys: [], smoke: [],
    wind: [{ x: 3, y: 3, dir: 'E' }], thermals: [{ x: 2, y: 3 }],
    gust: { every: 3, dir: 'S' },
    systems: { thermal: true, twine: true, gust: true }, par: 9, budget: 12,
  };
  const s = createState(lv, { twine: 5 });
  let r = applyAction(lv, s, 'E'); // thermal at 2,3 lifts free
  check('thermal lifts +1 layer free', r.ok && s.layer === 1 && s.moves === 1);
  r = applyAction(lv, s, 'anchor');
  check('anchor costs 2 twine, no move', r.ok && s.twine === 3 && s.moves === 1 && s.anchored);
  r = applyAction(lv, s, 'E'); // land wind 3,3; anchor eats the push; gust at move 3? moves=2 no
  check('anchor ignores wind push', r.ok && s.x === 3 && !s.anchored);
  r = applyAction(lv, s, 'E'); // move 3: gust S pushes to y=4
  check('gust fires every 3rd paid move', r.ok && s.y === 4 && r.events.some((e) => e.type === 'gust'),
    `${s.x},${s.y}`);
  r = applyAction(lv, s, 'extra');
  check('extra move costs 3 twine, budget +1', r.ok && s.twine === 0 && s.extraMoves === 1);
  r = applyAction(lv, s, 'anchor');
  check('anchor without twine denied by name', !r.ok && r.denial === 'anchor costs 2 twine');
  const line = solve(lv);
  check('solver handles bound systems', !!line, line && line.join(' '));
}
{ // budget exhaustion loses; rank bands
  const lv = LEVELS[0];
  const s = createState(lv);
  for (let i = 0; i < lv.budget; i++) applyAction(lv, s, i % 2 ? 'W' : 'E');
  check('alternating spam loses at budget', s.status === 'lost' && s.moves === lv.budget);
  check('rank bands S/A/B', rankFor(lv, lv.par) === 'S'
    && rankFor(lv, lv.par + 2) === 'A' && rankFor(lv, lv.par + 3) === 'B');
}

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
