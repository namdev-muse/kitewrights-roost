// The Kitewright's Roost v0.5.0 — pure deterministic sim.
// No DOM, no Three.js, no Math.random. Step the coral kite one cell
// N/E/S/W per tap over a 9x7 dawn-rooftop grid at height layer 0/1/2;
// climb/dive one layer costs a move. Chimneys block layer 0 (tall ones
// layer 1 too), smoke columns deny entry by name, wind tiles push the
// kite one extra cell after a step lands on them (chain at most once).
// Collect every sun-ribbon at its layer, then land on the roost perch
// within the move budget (par + 3).
// Depth systems bound at M4 (v0.5.0), one at a time: thermals from
// roost 7 (updraft cells lift +1 layer free), twine economy from
// roost 8 (spare moves bank as twine; 2 anchors against the next
// wind/gust push, 3 buys an extra move; each twine roost also grants
// a 6-twine kitewright's allowance, unspent allowance returns), gust
// schedule from roost 9 (every N paid moves a telegraphed gust pushes
// the kite one cell). Roosts 9-12 pars require all three: the solver
// line anchors, rides thermals and weathers gusts (asserted in tests).
export const VERSION = '0.5.0';
export const W = 9, H = 7, MAX_LAYER = 2;
export const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
export const ACTIONS = ['N', 'E', 'S', 'W', 'up', 'down', 'anchor', 'extra'];
export const ANCHOR_COST = 2, EXTRA_COST = 3;

const key = (x, y) => x + ',' + y;

// Stage fields: start/perch {x,y,layer}, ribbons [{x,y,layer}],
// chimneys [{x,y,tall}], smoke [{x,y,layer}], wind [{x,y,dir}],
// thermals [{x,y}], gust {every,dir}|null,
// systems {thermal,twine,gust} — which depth systems are bound.
// par is solver-certified (tests/smoke.js re-derives it); budget = par+3.
export const LEVELS = [
  {
    name: 'First Flight over Terracotta Row', district: 'Terracotta Row',
    hint: 'Step with the arrows or brass pads. Gather both sun-ribbons, then land on the brass roost perch.',
    start: { x: 1, y: 3, layer: 0 }, perch: { x: 7, y: 3, layer: 0 },
    ribbons: [{ x: 3, y: 3, layer: 0 }, { x: 5, y: 2, layer: 0 }],
    chimneys: [{ x: 4, y: 3, tall: false }, { x: 6, y: 4, tall: false }, { x: 2, y: 5, tall: false }],
    smoke: [], wind: [], thermals: [], gust: null,
    systems: { thermal: false, twine: false, gust: false }, par: 8,
  },
  {
    name: 'Streamers over the Coop', district: 'Terracotta Row',
    hint: 'Painted arrows are wind: land on one and it shoves you a cell further. Smoke columns refuse you by name.',
    start: { x: 0, y: 5, layer: 0 }, perch: { x: 8, y: 1, layer: 0 },
    ribbons: [{ x: 2, y: 3, layer: 0 }, { x: 5, y: 4, layer: 0 }, { x: 6, y: 1, layer: 0 }],
    chimneys: [
      { x: 3, y: 5, tall: false }, { x: 4, y: 2, tall: true }, { x: 6, y: 3, tall: false },
      { x: 2, y: 1, tall: false }, { x: 7, y: 5, tall: false },
    ],
    smoke: [{ x: 5, y: 2, layer: 0 }, { x: 3, y: 4, layer: 0 }],
    wind: [{ x: 1, y: 4, dir: 'N' }, { x: 4, y: 4, dir: 'E' }, { x: 6, y: 2, dir: 'E' }, { x: 7, y: 2, dir: 'N' }],
    thermals: [], gust: null,
    systems: { thermal: false, twine: false, gust: false }, par: 13,
  },
  {
    name: 'Two Storeys of Dawn', district: 'Terracotta Row',
    hint: 'Space (or the climb pad) trades a move for a layer of height. Ribbons only count at their own layer.',
    start: { x: 1, y: 5, layer: 0 }, perch: { x: 7, y: 5, layer: 0 },
    ribbons: [{ x: 3, y: 3, layer: 1 }, { x: 5, y: 3, layer: 2 }, { x: 6, y: 4, layer: 1 }],
    chimneys: [
      { x: 4, y: 4, tall: true }, { x: 4, y: 2, tall: false }, { x: 2, y: 2, tall: false },
      { x: 6, y: 2, tall: true }, { x: 3, y: 5, tall: false },
    ],
    smoke: [],
    wind: [{ x: 2, y: 4, dir: 'E' }],
    thermals: [], gust: null,
    systems: { thermal: false, twine: false, gust: false }, par: 13,
  },
  {
    name: 'Smoke Lane, Streamer Lane', district: 'Terracotta Row',
    hint: 'Smoke only bars its own layer — climb over the lane, and let the streamers chain you around it.',
    start: { x: 0, y: 6, layer: 0 }, perch: { x: 8, y: 0, layer: 0 },
    ribbons: [{ x: 2, y: 4, layer: 0 }, { x: 5, y: 3, layer: 1 }, { x: 7, y: 1, layer: 0 }],
    chimneys: [
      { x: 3, y: 6, tall: false }, { x: 4, y: 4, tall: true }, { x: 6, y: 5, tall: false },
      { x: 2, y: 1, tall: false }, { x: 7, y: 3, tall: true },
    ],
    smoke: [{ x: 3, y: 3, layer: 0 }, { x: 6, y: 2, layer: 0 }, { x: 5, y: 5, layer: 0 }],
    wind: [{ x: 1, y: 5, dir: 'N' }, { x: 3, y: 4, dir: 'E' }, { x: 5, y: 2, dir: 'E' }, { x: 7, y: 2, dir: 'N' }],
    thermals: [], gust: null,
    systems: { thermal: false, twine: false, gust: false }, par: 13,
  },
  {
    name: 'Weathervane Heights', district: 'Terracotta Row',
    hint: 'Tall chimneys bar layers 0 and 1 — their ribbons wait at layer 2, above the weathervanes.',
    start: { x: 0, y: 3, layer: 0 }, perch: { x: 8, y: 3, layer: 0 },
    ribbons: [{ x: 3, y: 2, layer: 2 }, { x: 5, y: 4, layer: 2 }, { x: 6, y: 2, layer: 1 }],
    chimneys: [
      { x: 3, y: 2, tall: true }, { x: 5, y: 4, tall: true }, { x: 4, y: 3, tall: true },
      { x: 2, y: 5, tall: false }, { x: 7, y: 5, tall: false }, { x: 6, y: 1, tall: false },
    ],
    smoke: [{ x: 4, y: 1, layer: 1 }, { x: 6, y: 4, layer: 0 }],
    wind: [{ x: 2, y: 3, dir: 'E' }, { x: 7, y: 2, dir: 'S' }],
    thermals: [], gust: null,
    systems: { thermal: false, twine: false, gust: false }, par: 16,
  },
  {
    name: 'The Perch Above the Roofs', district: 'Terracotta Row',
    hint: 'The perch itself hangs at layer 2. Gather low, climb late, and land high.',
    start: { x: 0, y: 6, layer: 0 }, perch: { x: 8, y: 1, layer: 2 },
    ribbons: [
      { x: 2, y: 3, layer: 1 }, { x: 4, y: 5, layer: 0 },
      { x: 6, y: 2, layer: 2 }, { x: 7, y: 4, layer: 1 },
    ],
    chimneys: [
      { x: 3, y: 4, tall: true }, { x: 5, y: 3, tall: true }, { x: 6, y: 5, tall: false },
      { x: 2, y: 1, tall: false }, { x: 7, y: 6, tall: false },
    ],
    smoke: [{ x: 4, y: 2, layer: 1 }, { x: 6, y: 3, layer: 0 }, { x: 3, y: 6, layer: 0 }],
    wind: [{ x: 1, y: 4, dir: 'N' }, { x: 4, y: 4, dir: 'E' }, { x: 6, y: 1, dir: 'E' }],
    thermals: [], gust: null,
    systems: { thermal: false, twine: false, gust: false }, par: 20,
  },
  {
    name: 'Saltwind Lane', district: 'Slatewater Docks',
    hint: 'Slatewater Docks: spiral thermals lift the kite a layer for free — step into the updraft, save the climb.',
    start: { x: 0, y: 6, layer: 0 }, perch: { x: 8, y: 0, layer: 1 },
    ribbons: [{ x: 2, y: 4, layer: 0 }, { x: 4, y: 2, layer: 1 }, { x: 6, y: 4, layer: 0 }, { x: 7, y: 1, layer: 1 }],
    chimneys: [
      { x: 3, y: 5, tall: false }, { x: 5, y: 3, tall: true }, { x: 6, y: 6, tall: false },
      { x: 2, y: 1, tall: false }, { x: 7, y: 4, tall: true },
    ],
    smoke: [{ x: 4, y: 4, layer: 0 }, { x: 6, y: 2, layer: 1 }],
    wind: [{ x: 1, y: 5, dir: 'N' }, { x: 3, y: 3, dir: 'E' }, { x: 5, y: 1, dir: 'E' }, { x: 7, y: 2, dir: 'N' }],
    thermals: [{ x: 4, y: 2 }, { x: 7, y: 1 }], gust: null,
    systems: { thermal: true, twine: false, gust: false }, par: 16,
  },
  {
    name: 'The Mast Forest', district: 'Slatewater Docks',
    hint: 'Twine unseals: anchor (F, 2 twine) to refuse the next push, or buy an extra move (B, 3 twine). Thermals still lift free.',
    start: { x: 0, y: 3, layer: 0 }, perch: { x: 8, y: 4, layer: 0 },
    ribbons: [{ x: 2, y: 1, layer: 1 }, { x: 4, y: 5, layer: 0 }, { x: 6, y: 2, layer: 1 }, { x: 7, y: 5, layer: 0 }],
    chimneys: [
      { x: 3, y: 3, tall: true }, { x: 5, y: 3, tall: true }, { x: 4, y: 1, tall: false },
      { x: 6, y: 5, tall: false }, { x: 2, y: 5, tall: true }, { x: 7, y: 2, tall: false },
    ],
    smoke: [{ x: 4, y: 3, layer: 1 }, { x: 5, y: 5, layer: 0 }, { x: 3, y: 0, layer: 0 }],
    wind: [{ x: 1, y: 3, dir: 'E' }, { x: 4, y: 4, dir: 'E' }, { x: 6, y: 3, dir: 'N' }],
    thermals: [{ x: 2, y: 1 }, { x: 6, y: 2 }], gust: null,
    systems: { thermal: true, twine: true, gust: false }, par: 20,
  },
  {
    name: "The Harbourmaster's Perch", district: 'Slatewater Docks',
    hint: 'Gusts unseal: every 5th move a north gust shoves the kite — watch the countdown, anchor or ride it.',
    start: { x: 0, y: 6, layer: 0 }, perch: { x: 8, y: 6, layer: 1 },
    ribbons: [
      { x: 1, y: 3, layer: 0 }, { x: 3, y: 4, layer: 2 }, { x: 5, y: 1, layer: 1 },
      { x: 6, y: 4, layer: 0 }, { x: 7, y: 2, layer: 1 },
    ],
    chimneys: [
      { x: 2, y: 4, tall: true }, { x: 4, y: 3, tall: true }, { x: 6, y: 2, tall: false },
      { x: 3, y: 6, tall: false }, { x: 7, y: 5, tall: true }, { x: 5, y: 5, tall: false },
    ],
    smoke: [{ x: 4, y: 5, layer: 0 }, { x: 6, y: 3, layer: 1 }, { x: 2, y: 1, layer: 0 }],
    wind: [{ x: 1, y: 5, dir: 'N' }, { x: 4, y: 2, dir: 'E' }, { x: 6, y: 1, dir: 'S' }],
    thermals: [{ x: 3, y: 4 }, { x: 8, y: 6 }], gust: { every: 5, dir: 'N' },
    systems: { thermal: true, twine: true, gust: true }, par: 21,
  },
  {
    name: 'Bells Over Slate', district: 'Clocktower Heights',
    hint: 'Clocktower Heights: a north gust every 4th move. Thermals, twine and timing — par needs all three.',
    start: { x: 0, y: 0, layer: 0 }, perch: { x: 8, y: 6, layer: 1 },
    ribbons: [{ x: 2, y: 2, layer: 1 }, { x: 4, y: 0, layer: 2 }, { x: 5, y: 4, layer: 0 }, { x: 7, y: 3, layer: 1 }],
    chimneys: [
      { x: 3, y: 1, tall: true }, { x: 5, y: 2, tall: true }, { x: 2, y: 5, tall: false },
      { x: 6, y: 5, tall: true }, { x: 4, y: 4, tall: false }, { x: 7, y: 0, tall: false },
    ],
    smoke: [{ x: 4, y: 2, layer: 0 }, { x: 6, y: 3, layer: 1 }, { x: 3, y: 4, layer: 0 }],
    wind: [{ x: 1, y: 1, dir: 'S' }, { x: 4, y: 3, dir: 'E' }, { x: 6, y: 4, dir: 'S' }],
    thermals: [{ x: 2, y: 2 }, { x: 7, y: 3 }], gust: { every: 4, dir: 'N' },
    systems: { thermal: true, twine: true, gust: true }, par: 20,
  },
  {
    name: 'The Weathervane Court', district: 'Clocktower Heights',
    hint: 'A court of weathervanes under a south gust every 4th move — anchor the shoves you cannot ride.',
    start: { x: 4, y: 6, layer: 0 }, perch: { x: 4, y: 0, layer: 2 },
    ribbons: [
      { x: 1, y: 4, layer: 0 }, { x: 7, y: 4, layer: 0 }, { x: 2, y: 2, layer: 1 },
      { x: 6, y: 2, layer: 1 }, { x: 4, y: 3, layer: 2 },
    ],
    chimneys: [
      { x: 4, y: 4, tall: true }, { x: 4, y: 2, tall: true }, { x: 2, y: 3, tall: false },
      { x: 6, y: 3, tall: false }, { x: 1, y: 1, tall: true }, { x: 7, y: 1, tall: true },
    ],
    smoke: [{ x: 3, y: 5, layer: 0 }, { x: 5, y: 5, layer: 0 }, { x: 4, y: 1, layer: 1 }],
    wind: [{ x: 1, y: 3, dir: 'N' }, { x: 7, y: 3, dir: 'N' }, { x: 4, y: 5, dir: 'N' }],
    thermals: [{ x: 6, y: 2 }, { x: 4, y: 3 }], gust: { every: 4, dir: 'S' },
    systems: { thermal: true, twine: true, gust: true }, par: 22,
  },
  {
    name: "The Kitewright's Own Roost", district: 'Clocktower Heights',
    hint: 'The kitewright\'s own roost: south gust every 5th move, two thermals, five ribbons — spend twine like a kitewright.',
    start: { x: 0, y: 6, layer: 0 }, perch: { x: 8, y: 0, layer: 2 },
    ribbons: [
      { x: 2, y: 3, layer: 0 }, { x: 3, y: 1, layer: 2 }, { x: 5, y: 5, layer: 1 },
      { x: 6, y: 2, layer: 2 }, { x: 7, y: 5, layer: 0 },
    ],
    chimneys: [
      { x: 3, y: 3, tall: true }, { x: 5, y: 2, tall: true }, { x: 4, y: 5, tall: false },
      { x: 6, y: 4, tall: true }, { x: 2, y: 5, tall: false }, { x: 7, y: 1, tall: false },
      { x: 1, y: 1, tall: false },
    ],
    smoke: [
      { x: 4, y: 3, layer: 1 }, { x: 6, y: 6, layer: 0 },
      { x: 5, y: 0, layer: 0 }, { x: 2, y: 2, layer: 1 },
    ],
    wind: [{ x: 1, y: 4, dir: 'N' }, { x: 4, y: 4, dir: 'E' }, { x: 6, y: 3, dir: 'N' }, { x: 7, y: 3, dir: 'E' }],
    thermals: [{ x: 3, y: 1 }, { x: 7, y: 4 }], gust: { every: 5, dir: 'S' },
    systems: { thermal: true, twine: true, gust: true }, par: 24,
  },
];
for (const lv of LEVELS) {
  lv.budget = lv.par + 3;
  lv.twineGrant = lv.systems.twine ? 6 : 0; // kitewright's allowance
}

const indexCache = new WeakMap();
export function indexLevel(level) {
  const cached = indexCache.get(level);
  if (cached) return cached;
  const chim = new Map(), smoke = new Set(), wind = new Map(), therm = new Set();
  for (const c of level.chimneys || []) chim.set(key(c.x, c.y), c);
  for (const s of level.smoke || []) smoke.add(key(s.x, s.y) + ',' + s.layer);
  for (const w of level.wind || []) wind.set(key(w.x, w.y), w.dir);
  for (const t of level.thermals || []) therm.add(key(t.x, t.y));
  const idx = { chim, smoke, wind, therm };
  indexCache.set(level, idx);
  return idx;
}

// Why a cell cannot be entered at a layer, or null if free.
export function blockReason(level, idx, x, y, layer) {
  if (x < 0 || x >= W || y < 0 || y >= H) return 'roof edge';
  const c = idx.chim.get(key(x, y));
  if (c && (layer === 0 || (c.tall && layer === 1))) return 'chimney';
  if (idx.smoke.has(key(x, y) + ',' + layer)) return 'smoke column';
  return null;
}

export function createState(level, opts = {}) {
  return {
    x: level.start.x, y: level.start.y, layer: level.start.layer,
    ribbons: 0, moves: 0, status: 'playing', // playing|won|lost
    twine: (opts.twine || 0) + (level.twineGrant || 0), anchored: false, extraMoves: 0,
    lastEvents: [],
  };
}

export function budgetOf(level, state) { return level.budget + (state ? state.extraMoves : 0); }

function collect(level, state, events) {
  level.ribbons.forEach((r, i) => {
    if (!(state.ribbons & (1 << i)) && r.x === state.x && r.y === state.y && r.layer === state.layer) {
      state.ribbons |= (1 << i);
      events.push({ type: 'ribbon', index: i });
    }
  });
}

function settle(level, idx, state, events) {
  collect(level, state, events);
  const all = state.ribbons === (1 << level.ribbons.length) - 1;
  if (all && state.x === level.perch.x && state.y === level.perch.y && state.layer === level.perch.layer) {
    state.status = 'won';
    events.push({ type: 'won' });
  } else if (state.moves >= budgetOf(level, state)) {
    state.status = 'lost';
    events.push({ type: 'lost' });
  }
}

// A push (wind tile or gust): one extra cell if legal, else stay put.
// Anchored kite ignores the push and spends the anchor.
function push(level, idx, state, dir, kind, events) {
  if (state.anchored) {
    state.anchored = false;
    events.push({ type: 'anchored', kind, dir });
    return;
  }
  const [dx, dy] = DIRS[dir];
  const nx = state.x + dx, ny = state.y + dy;
  const blocked = blockReason(level, idx, nx, ny, state.layer);
  if (blocked) { events.push({ type: 'push-blocked', kind, dir, reason: blocked }); return; }
  state.x = nx; state.y = ny;
  events.push({ type: kind, dir });
  collect(level, state, events);
}

function thermalLift(level, idx, state, events) {
  if (!level.systems.thermal) return;
  if (!idx.therm.has(key(state.x, state.y))) return;
  if (state.layer >= MAX_LAYER) return;
  if (blockReason(level, idx, state.x, state.y, state.layer + 1)) return;
  state.layer += 1;
  events.push({ type: 'thermal' });
  collect(level, state, events);
}

// Apply one action. Returns {ok, denial?, events}. Denials are named
// and free: state is returned unchanged and no move is spent.
export function applyAction(level, state, action) {
  const idx = indexLevel(level);
  const events = [];
  const deny = (denial) => ({ ok: false, denial, events: [{ type: 'denial', denial }] });
  if (!ACTIONS.includes(action)) return deny('unknown move');
  if (state.status !== 'playing') return deny('round closed');

  if (action === 'anchor' || action === 'extra') {
    if (!level.systems.twine) return deny('twine is sealed');
    const cost = action === 'anchor' ? ANCHOR_COST : EXTRA_COST;
    if (state.twine < cost) return deny(action === 'anchor' ? 'anchor costs 2 twine' : 'extra move costs 3 twine');
    if (action === 'anchor' && state.anchored) return deny('already anchored');
    state.twine -= cost;
    if (action === 'anchor') { state.anchored = true; events.push({ type: 'anchor-set' }); }
    else { state.extraMoves += 1; events.push({ type: 'extra-move' }); }
    state.lastEvents = events;
    return { ok: true, events };
  }

  // Paid moves: step / climb / dive.
  if (action === 'up' || action === 'down') {
    const nl = state.layer + (action === 'up' ? 1 : -1);
    if (nl > MAX_LAYER) return deny('layer ceiling');
    if (nl < 0) return deny('layer floor');
    const blocked = blockReason(level, idx, state.x, state.y, nl);
    if (blocked) return deny(blocked);
    state.layer = nl;
    events.push({ type: action });
  } else {
    const [dx, dy] = DIRS[action];
    const nx = state.x + dx, ny = state.y + dy;
    const blocked = blockReason(level, idx, nx, ny, state.layer);
    if (blocked) return deny(blocked);
    state.x = nx; state.y = ny;
    events.push({ type: 'step', dir: action });
  }
  state.moves += 1;
  collect(level, state, events);
  thermalLift(level, idx, state, events);
  // Wind tile: chain at most once per move.
  const windDir = idx.wind.get(key(state.x, state.y));
  if (windDir && action !== 'up' && action !== 'down') {
    push(level, idx, state, windDir, 'wind', events);
    thermalLift(level, idx, state, events);
  }
  // Gust schedule: every N paid moves, after the move resolves.
  if (level.systems.gust && level.gust && state.moves % level.gust.every === 0) {
    push(level, idx, state, level.gust.dir, 'gust', events);
    thermalLift(level, idx, state, events);
  }
  settle(level, idx, state, events);
  state.lastEvents = events;
  return { ok: true, events };
}

export function cloneState(s) { return { ...s, lastEvents: [] }; }

// Exact solver: Dijkstra over kite pos + layer + ribbon mask (+ gust
// phase and anchor when bound), costed in PAID moves — anchoring is a
// free action, so it is a 0-cost edge and the returned path may hold
// more actions than par. 'extra' is a rescue purchase, never on an
// optimal line, so it is excluded. Twine is generous in solver runs;
// shipped pars need at most the 6-twine allowance (asserted in tests).
export function solve(level) {
  level = { ...level, budget: 9999 }; // par = true shortest line
  const start = createState(level, { twine: level.systems.twine ? 99 : 0 });
  const phase = (s) => (level.systems.gust && level.gust ? s.moves % level.gust.every : 0);
  const skey = (s) => [s.x, s.y, s.layer, s.ribbons, phase(s), s.anchored ? 1 : 0].join(',');
  const acts = ['N', 'E', 'S', 'W', 'up', 'down'];
  if (level.systems.twine) acts.push('anchor');
  const dist = new Map([[skey(start), 0]]);
  let frontier = [{ state: start, path: [] }];
  let best = null;
  while (frontier.length) {
    const next = [];
    for (const { state, path } of frontier) {
      for (const a of acts) {
        const s = cloneState(state);
        const r = applyAction(level, s, a);
        if (!r.ok) continue;
        const p = [...path, a];
        if (s.status === 'won') {
          if (!best || s.moves < best.moves) best = { moves: s.moves, path: p };
          continue;
        }
        if (s.status !== 'playing') continue;
        const k = skey(s);
        if (dist.has(k) && dist.get(k) <= s.moves) continue;
        dist.set(k, s.moves);
        (a === 'anchor' ? frontier : next).push({ state: s, path: p });
      }
    }
    frontier = next;
    if (best && frontier.length
      && Math.min(...frontier.map((f) => f.state.moves)) >= best.moves) break;
  }
  return best ? best.path : null;
}

export function paidMoves(path) {
  return path.filter((a) => a !== 'anchor' && a !== 'extra').length;
}

// Paid moves until the next gust shove (1 = the very next move), or
// null when gusts are not bound on this roost.
export function gustCountdown(level, state) {
  if (!level.systems.gust || !level.gust) return null;
  return level.gust.every - (state.moves % level.gust.every);
}

export function scoreFor(level, state) {
  const ribbons = level.ribbons.filter((_, i) => state.ribbons & (1 << i)).length;
  let score = ribbons * 100;
  if (state.status === 'won') {
    score += 300 + Math.max(0, budgetOf(level, state) - state.moves) * 25;
    if (state.moves <= level.par) score += 150;
  }
  return score;
}

export function rankFor(level, moves) {
  if (moves <= level.par) return 'S';
  if (moves <= level.par + 2) return 'A';
  return 'B';
}

// Spare moves banked as twine on a win (unspent allowance returns).
export function twineBanked(level, state) {
  return state.status === 'won' ? Math.max(0, budgetOf(level, state) - state.moves) : 0;
}
