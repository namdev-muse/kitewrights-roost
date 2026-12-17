// The Kitewright's Roost v0.4.0 — bot gates: random (0/500 seeded per
// roost), same-direction, alternating-pair and no-input bots must fail
// every roost; the solver line must win at par. Anti-slop proof that
// one-strategy play never clears.
import { LEVELS, createState, applyAction, solve, paidMoves } from '../physics.js';

let passed = 0, failed = 0;
const check = (name, cond, extra) => {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
};
const ACTS = ['N', 'E', 'S', 'W', 'up', 'down'];
function runBot(lv, choose) {
  const s = createState(lv);
  for (let i = 0; i < lv.budget + 4 && s.status === 'playing'; i++) {
    const a = choose(i);
    if (a) applyAction(lv, s, a);
    else break;
  }
  return s.status;
}

for (const lv of LEVELS) {
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let wins = 0;
  for (let t = 0; t < 500; t++) {
    if (runBot(lv, () => ACTS[Math.floor(rnd() * ACTS.length)]) === 'won') wins++;
  }
  check(`${lv.name}: random bot 0/500`, wins === 0, wins + ' wins');
  for (const a of ACTS) {
    check(`${lv.name}: same-direction ${a} fails`, runBot(lv, () => a) !== 'won');
  }
  const pairs = [['E', 'W'], ['N', 'S'], ['E', 'N'], ['up', 'down'], ['E', 'up']];
  for (const [a, b] of pairs) {
    check(`${lv.name}: alternating ${a}/${b} fails`,
      runBot(lv, (i) => (i % 2 ? b : a)) !== 'won');
  }
  check(`${lv.name}: no-input fails`, runBot(lv, () => null) !== 'won');
  const line = solve(lv);
  const s = createState(lv);
  for (const a of line) applyAction(lv, s, a);
  check(`${lv.name}: solver line wins at par ${lv.par}`,
    s.status === 'won' && s.moves === lv.par && paidMoves(line) === lv.par);
}

console.log(`bot: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
