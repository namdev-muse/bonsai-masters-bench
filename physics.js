// The Bonsai Master's Bench v0.3.0 — pure simulation.
// No DOM, no rendering, no randomness: pad densities, the branch
// graph, trimming, ranks and the exact solver live here so the
// smoke and bot harnesses can certify every tree headlessly.
//
// One readable verb: TRIM a foliage pad. Trimming thins that pad
// by one density step and redirects its vigor to every pad joined
// to it by a branch: each neighbour grows by one step. Densities
// clamp at 0 (sparse) .. 2 (overgrown), so an overgrown neighbour
// absorbs redirected vigor and grows no further. Trimming a
// sparse pad is a named, free denial. A tree is shaped when every
// pad is ideal (1) inside the cut budget; par is the solver-
// optimal number of cuts.

export const VERSION = '0.3.0';

export const DENSITY_NAMES = ['sparse', 'ideal', 'overgrown'];

// Depth systems are sealed at M1: flags false, pure helpers bound
// and smoke-tested below, exact binding rules recorded in the
// sprint GOAL.md. They wake at trees VII (wire), VIII (seasons)
// and IX (roots); X-XII combine them.
export const SYSTEMS = { wire: false, seasons: false, roots: false };
export const SYSTEM_WAKES = { wire: 'VII', seasons: 'VIII', roots: 'IX' };

// --- Wire (VII): wiring a pad bends it, swapping one neighbour
// edge to another pad. Pure helper: returns the new edge list, or
// null when the swap is illegal (no such edge, self-join, or the
// new join already exists). Edges are stored sorted [lo, hi].
export function wireSwapEdges(edges, pad, oldNeighbour, newPad) {
  if (pad === newPad || pad === oldNeighbour) return null;
  const key = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
  const have = new Set(edges.map(([a, b]) => key(a, b)));
  if (!have.has(key(pad, oldNeighbour))) return null;
  if (have.has(key(pad, newPad))) return null;
  const out = edges
    .filter(([a, b]) => key(a, b) !== key(pad, oldNeighbour))
    .map(([a, b]) => [a, b]);
  out.push(pad < newPad ? [pad, newPad] : [newPad, pad]);
  return out.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}

// --- Seasons (VIII): every 5th cut the season turns and the
// sunniest (topmost) pads gain +1 density, clamped at overgrown.
export const SEASON_EVERY = 5;
export function seasonTurns(cuts) {
  return cuts > 0 && cuts % SEASON_EVERY === 0;
}
export function sunniestPads(tree) {
  const top = Math.max(...tree.pads.map((p) => p.y));
  const out = [];
  tree.pads.forEach((p, i) => { if (p.y >= top - 0.35) out.push(i); });
  return out;
}
export function applySeason(tree, densities) {
  const out = densities.slice();
  for (const i of sunniestPads(tree)) out[i] = Math.min(2, out[i] + 1);
  return out;
}

// --- Roots (IX): trimming an ideal (or sparse, were it legal)
// pad stresses the roots; root health is a budget and repotting
// restores it. Exact numbers are solver-certified at M4; the
// seeded constants and helpers are bound now.
export const ROOT_HEALTH_MAX = 6;
export const REPOT_RESTORE = 3;
export function rootStressFor(densityBefore) {
  return densityBefore <= 1 ? 1 : 0;
}
export function rootHealthAfter(health, densityBefore) {
  return Math.max(0, health - rootStressFor(densityBefore));
}
export function repotHealth(health) {
  return Math.min(ROOT_HEALTH_MAX, health + REPOT_RESTORE);
}

// --- The twelve open trees (M1: I-III, M2: IV-VI, M3: VII-XII;
// depth systems still sealed, shown as inert signs). Pad positions are authored canopy
// coordinates (x across, y up, z depth); edges are the branch
// joins along which vigor redirects. Initial densities, pars and
// budgets are solver-certified (tests/bot.js): the solver wins at
// par rank S, greedy trim-the-fullest fails II and III, random
// legal trimming wins at most 5% on II and III, no-input fails.
export const TREES = [
  {
    id: 1, roman: 'I', name: 'First Shears',
    sub: 'A teaching pine · five pads',
    hint: 'Click a pad to trim it: it thins by one, and every joined neighbour grows by one. Bring every pad to ideal.',
    budget: 7, par: 3,
    pads: [
      { name: 'West skirt', x: -2.45, y: 2.95, z: 0.15 },
      { name: 'West shoulder', x: -1.35, y: 3.95, z: -0.1 },
      { name: 'Apex', x: 0.05, y: 4.8, z: 0 },
      { name: 'East shoulder', x: 1.4, y: 3.95, z: -0.1 },
      { name: 'East skirt', x: 2.5, y: 2.95, z: 0.15 },
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
    initial: [0, 1, 2, 1, 0],
  },
  {
    id: 2, roman: 'II', name: 'The Guarded Heart',
    sub: 'Full crowns over a sparse heart · seven pads',
    hint: 'The fullest pads guard a sparse heart. A neighbour already overgrown absorbs redirected vigor and grows no further.',
    budget: 11, par: 7,
    pads: [
      { name: 'Heart pad', x: 0, y: 2.75, z: 0.25 },
      { name: 'West skirt', x: -2.5, y: 2.95, z: 0.1 },
      { name: 'East shoulder', x: 1.45, y: 3.45, z: -0.05 },
      { name: 'East skirt', x: 2.75, y: 2.8, z: 0.15 },
      { name: 'Apex', x: 0.25, y: 4.7, z: 0 },
      { name: 'West crown', x: -1.85, y: 4.55, z: -0.1 },
      { name: 'North crown', x: 1.15, y: 5.55, z: -0.25 },
    ],
    edges: [[0, 1], [0, 2], [2, 3], [2, 4], [4, 5], [4, 6]],
    initial: [0, 1, 0, 1, 2, 2, 2],
  },
  {
    id: 3, roman: 'III', name: 'The Whole Silhouette',
    sub: 'Nine pads, one silhouette · the first bench test',
    hint: 'Nine pads, one silhouette — every cut feeds its neighbours, so read the branch joins before you shear.',
    budget: 12, par: 8,
    pads: [
      { name: 'Heart pad', x: 0, y: 2.8, z: 0.3 },
      { name: 'West shoulder', x: -1.7, y: 3.5, z: 0 },
      { name: 'East shoulder', x: 1.6, y: 3.4, z: 0 },
      { name: 'East skirt', x: 2.9, y: 2.75, z: 0.15 },
      { name: 'East crown', x: 2.35, y: 4.55, z: -0.15 },
      { name: 'East tip', x: 3.45, y: 5.15, z: -0.3 },
      { name: 'West crown', x: -2.65, y: 4.5, z: -0.1 },
      { name: 'North-west crown', x: -1.25, y: 5.4, z: -0.25 },
      { name: 'Apex', x: 0.35, y: 6.0, z: -0.1 },
    ],
    edges: [[0, 1], [0, 2], [2, 3], [2, 4], [4, 5], [1, 6], [6, 7], [7, 8]],
    initial: [0, 0, 0, 1, 0, 1, 1, 2, 2],
  },
  {
    id: 4, roman: 'IV', name: 'The Cedar Bench',
    sub: 'A windswept pine, resting · seven pads',
    hint: 'A resting tree after the silhouette. The coiled copper wire on the bench is only a sign — it wakes in VII. Number keys trim a pad directly.',
    budget: 10, par: 6,
    seed: [{ system: 'wire', sign: 'Copper wire coiled on the bench — a sign only, it wakes in VII' }],
    pads: [
      { name: 'Heart pad', x: -0.1, y: 2.8, z: 0.3 },
      { name: 'West shoulder', x: -1.7, y: 3.5, z: 0 },
      { name: 'East shoulder', x: 1.5, y: 3.4, z: 0 },
      { name: 'East crown', x: 2.4, y: 4.4, z: -0.15 },
      { name: 'East tip', x: 3.3, y: 5.2, z: -0.3 },
      { name: 'West crown', x: -2.6, y: 4.5, z: -0.1 },
      { name: 'Windswept apex', x: -1.2, y: 5.5, z: -0.25 },
    ],
    edges: [[0, 1], [0, 2], [2, 3], [3, 4], [1, 5], [5, 6]],
    initial: [0, 1, 0, 0, 1, 0, 2],
  },
  {
    id: 5, roman: 'V', name: 'Copper Wire, Coiled',
    sub: 'Two full crowns, one fork · nine pads',
    hint: 'The spike: full crowns at both ends of the fork. Copper rings mark a join the wire will one day bend — today they change nothing.',
    budget: 13, par: 9,
    seed: [
      { system: 'wire', sign: 'Copper rings on a join — sign only, still sealed' },
      { system: 'seasons', sign: 'Low sun behind the crown — sign only, still sealed' },
    ],
    pads: [
      { name: 'West skirt', x: -2.9, y: 2.9, z: 0.15 },
      { name: 'West shoulder', x: -1.8, y: 3.6, z: 0 },
      { name: 'Fork pad', x: -0.3, y: 4.0, z: 0 },
      { name: 'East shoulder', x: 1.1, y: 4.5, z: -0.1 },
      { name: 'East crown', x: 2.5, y: 5.1, z: -0.25 },
      { name: 'North shoulder', x: -0.9, y: 5.0, z: -0.2 },
      { name: 'North crown', x: -1.8, y: 5.7, z: -0.3 },
      { name: 'North-west tip', x: -2.8, y: 6.15, z: -0.35 },
      { name: 'Apex', x: -1.1, y: 6.35, z: -0.3 },
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [6, 7], [7, 8]],
    initial: [2, 0, 0, 0, 2, 0, 0, 0, 1],
  },
  {
    id: 6, roman: 'VI', name: 'Before the Turning',
    sub: 'A sparse heart with three arms · nine pads',
    hint: 'Three arms drink from one sparse heart — every cut near the heart feeds three pads at once. Roots grip the rim; they stir in IX.',
    budget: 12, par: 8,
    seed: [
      { system: 'seasons', sign: 'Low sun behind the crown — sign only, still sealed' },
      { system: 'roots', sign: 'Roots grip the pot rim — sign only, still sealed' },
    ],
    pads: [
      { name: 'Heart pad', x: 0, y: 3.0, z: 0.3 },
      { name: 'West shoulder', x: -1.8, y: 3.7, z: 0 },
      { name: 'East shoulder', x: 1.7, y: 3.6, z: 0 },
      { name: 'North shoulder', x: 0.2, y: 4.6, z: -0.2 },
      { name: 'West crown', x: -2.9, y: 4.6, z: -0.15 },
      { name: 'East crown', x: 2.9, y: 4.5, z: -0.15 },
      { name: 'North crown', x: 0.9, y: 5.5, z: -0.3 },
      { name: 'North-west tip', x: -0.6, y: 6.0, z: -0.35 },
      { name: 'Apex', x: 0.7, y: 6.35, z: -0.3 },
    ],
    edges: [[0, 1], [0, 2], [0, 3], [1, 4], [2, 5], [3, 6], [6, 7], [7, 8]],
    initial: [0, 1, 0, 0, 1, 2, 0, 0, 1],
  },
  {
    id: 7, roman: 'VII', name: 'The Wired Branch',
    sub: 'Two crowns, one wired join · eight pads',
    hint: 'Two crowns joined by one wired branch — a cut on either crown feeds across the join. The copper rings are a sign only; the wire is still sealed.',
    budget: 10, par: 6,
    seed: [{ system: 'wire', join: [3, 4], sign: 'Copper rings on the crown join — sign only, still sealed' }],
    pads: [
      { name: 'Heart pad', x: -0.1, y: 2.8, z: 0.3 },
      { name: 'West shoulder', x: -1.8, y: 3.6, z: 0 },
      { name: 'East shoulder', x: 1.6, y: 3.5, z: 0 },
      { name: 'West crown', x: -2.8, y: 4.6, z: -0.15 },
      { name: 'East crown', x: 2.7, y: 4.5, z: -0.15 },
      { name: 'North shoulder', x: 1.7, y: 5.4, z: -0.25 },
      { name: 'North crown', x: 0.7, y: 6.0, z: -0.3 },
      { name: 'Apex', x: -0.5, y: 6.4, z: -0.3 },
    ],
    edges: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 4], [4, 5], [5, 6], [6, 7]],
    initial: [1, 2, 0, 0, 0, 0, 2, 1],
  },
  {
    id: 8, roman: 'VIII', name: 'The Turning Season',
    sub: 'Full east fork, starving west arm · nine pads',
    hint: 'Full pads guard the east fork while the west arm starves. The low sun is a sign only; the season is still sealed.',
    budget: 13, par: 9,
    seed: [
      { system: 'wire', join: [3, 4], sign: 'Copper rings on the fork join — sign only, still sealed' },
      { system: 'seasons', sign: 'Low sun behind the crown — sign only, still sealed' },
    ],
    pads: [
      { name: 'West skirt', x: -2.9, y: 2.9, z: 0.15 },
      { name: 'West shoulder', x: -1.9, y: 3.7, z: 0 },
      { name: 'West crown', x: -1.0, y: 4.6, z: -0.1 },
      { name: 'Fork pad', x: 0.1, y: 5.0, z: -0.15 },
      { name: 'East fork', x: 1.3, y: 4.3, z: 0 },
      { name: 'East skirt', x: 2.8, y: 3.4, z: 0.15 },
      { name: 'East crown', x: 2.6, y: 5.2, z: -0.2 },
      { name: 'North shoulder', x: 0.6, y: 5.9, z: -0.3 },
      { name: 'Apex', x: -0.3, y: 6.45, z: -0.3 },
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [4, 6], [3, 7], [7, 8]],
    initial: [1, 0, 0, 0, 1, 2, 2, 0, 1],
  },
  {
    id: 9, roman: 'IX', name: 'Roots in Shallow Clay',
    sub: 'Wide and low, roots over the rim · nine pads',
    hint: 'A wide, low tree: two forks, one thin bridge between them. Roots grip the rim as a sign only; they are still sealed.',
    budget: 12, par: 8,
    seed: [
      { system: 'wire', join: [3, 4], sign: 'Copper rings on the bridge join — sign only, still sealed' },
      { system: 'seasons', sign: 'Low sun behind the crown — sign only, still sealed' },
      { system: 'roots', sign: 'Roots grip the pot rim — sign only, still sealed' },
    ],
    pads: [
      { name: 'West skirt', x: -3.0, y: 3.0, z: 0.15 },
      { name: 'West fork', x: -2.0, y: 3.8, z: 0 },
      { name: 'West tip', x: -3.1, y: 4.7, z: -0.1 },
      { name: 'North-west crown', x: -1.2, y: 4.9, z: -0.15 },
      { name: 'North shoulder', x: 0.0, y: 5.3, z: -0.2 },
      { name: 'East fork', x: 1.2, y: 4.6, z: 0 },
      { name: 'East skirt', x: 2.9, y: 3.6, z: 0.15 },
      { name: 'East shoulder', x: 2.2, y: 5.5, z: -0.25 },
      { name: 'East tip', x: 3.4, y: 6.1, z: -0.3 },
    ],
    edges: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [5, 7], [7, 8]],
    initial: [2, 1, 1, 0, 0, 0, 1, 0, 2],
  },
  {
    id: 10, roman: 'X', name: 'Wire and Weather',
    sub: 'A zigzag cascade · nine pads',
    hint: 'A zigzag cascade — every pad has at most two neighbours, so vigor walks the branch step by step. Wire and sun are signs only.',
    budget: 14, par: 10,
    seed: [
      { system: 'wire', join: [5, 6], sign: 'Copper rings on a cascade join — sign only, still sealed' },
      { system: 'seasons', sign: 'Low sun behind the crown — sign only, still sealed' },
      { system: 'roots', sign: 'Roots grip the pot rim — sign only, still sealed' },
    ],
    pads: [
      { name: 'West tip', x: -3.1, y: 3.1, z: 0.15 },
      { name: 'West fork', x: -2.2, y: 4.0, z: 0 },
      { name: 'West shoulder', x: -1.4, y: 3.4, z: 0.1 },
      { name: 'Heart pad', x: -0.4, y: 4.3, z: -0.05 },
      { name: 'East shoulder', x: 0.6, y: 3.7, z: 0.1 },
      { name: 'East crown', x: 1.5, y: 4.7, z: -0.1 },
      { name: 'North shoulder', x: 2.3, y: 4.1, z: 0 },
      { name: 'North crown', x: 2.9, y: 5.2, z: -0.2 },
      { name: 'Apex', x: 2.2, y: 6.2, z: -0.3 },
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]],
    initial: [2, 1, 0, 0, 0, 0, 1, 1, 2],
  },
  {
    id: 11, roman: 'XI', name: 'The Repotting',
    sub: 'Full west fork, starving east crown · nine pads',
    hint: 'A full west fork and a starving east crown. Every sign here is still sealed — shape with the shears alone.',
    budget: 13, par: 9,
    seed: [
      { system: 'wire', join: [4, 5], sign: 'Copper rings on the north join — sign only, still sealed' },
      { system: 'seasons', sign: 'Low sun behind the crown — sign only, still sealed' },
      { system: 'roots', sign: 'Roots grip the pot rim — sign only, still sealed' },
    ],
    pads: [
      { name: 'West skirt', x: -3.0, y: 2.9, z: 0.15 },
      { name: 'West fork', x: -1.9, y: 3.8, z: 0 },
      { name: 'West tip', x: -3.2, y: 4.8, z: -0.1 },
      { name: 'North shoulder', x: -0.9, y: 4.7, z: -0.1 },
      { name: 'North crown', x: 0.2, y: 5.6, z: -0.2 },
      { name: 'East shoulder', x: 1.4, y: 5.0, z: -0.1 },
      { name: 'East fork', x: 2.3, y: 4.2, z: 0 },
      { name: 'East crown', x: 3.1, y: 5.1, z: -0.15 },
      { name: 'Apex', x: 2.5, y: 6.2, z: -0.3 },
    ],
    edges: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]],
    initial: [1, 2, 1, 0, 0, 0, 1, 0, 2],
  },
  {
    id: 12, roman: 'XII', name: 'The Master\'s Tree',
    sub: 'The final silhouette · nine pads',
    hint: 'The master\'s tree. Two overgrown crowns, a sparse east arm, eleven cuts at par. Read every join before the first snip.',
    budget: 15, par: 11,
    seed: [
      { system: 'wire', join: [1, 3], sign: 'Copper rings on the north join — sign only, still sealed' },
      { system: 'seasons', sign: 'Low sun behind the crown — sign only, still sealed' },
      { system: 'roots', sign: 'Roots grip the pot rim — sign only, still sealed' },
    ],
    pads: [
      { name: 'West skirt', x: -3.7, y: 2.9, z: 0.15 },
      { name: 'West fork', x: -2.2, y: 3.9, z: 0 },
      { name: 'West crown', x: -3.8, y: 5.2, z: -0.1 },
      { name: 'North fork', x: -1.0, y: 5.0, z: -0.15 },
      { name: 'North shoulder', x: 0.1, y: 5.7, z: -0.2 },
      { name: 'East shoulder', x: 1.3, y: 5.1, z: -0.1 },
      { name: 'East crown', x: 2.5, y: 5.8, z: -0.2 },
      { name: 'East tip', x: 3.7, y: 4.8, z: -0.1 },
      { name: 'Apex', x: 2.9, y: 6.5, z: -0.3 },
    ],
    edges: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]],
    initial: [2, 1, 2, 1, 0, 0, 0, 0, 1],
  },
];

// All twelve trees are open from M3; no sealed scroll entries
// remain (the depth systems themselves stay sealed until M4).
export const SEALED_TREES = [];

export function treeById(id) {
  return TREES.find((t) => t.id === id) || null;
}

export function neighboursOf(tree, pad) {
  const out = [];
  for (const [a, b] of tree.edges) {
    if (a === pad) out.push(b);
    else if (b === pad) out.push(a);
  }
  return out.sort((x, y) => x - y);
}

export function isBalanced(densities) {
  return densities.every((d) => d === 1);
}

export function rankFor(cuts, par, budget) {
  if (cuts <= par) return 'S';
  if (cuts <= par + 2) return 'A';
  if (cuts <= budget) return 'B';
  return null;
}

export function createState(tree) {
  return {
    treeId: tree.id,
    densities: tree.initial.slice(),
    cuts: 0,
    status: 'shaping', // shaping | won | spent
    rank: null,
  };
}

export function legalTrims(tree, state) {
  if (state.status !== 'shaping') return [];
  const out = [];
  state.densities.forEach((d, i) => { if (d > 0) out.push(i); });
  return out;
}

// Pure trim. Returns { ok:false, reason } for a free named denial,
// or { ok:true, state, trimmed, fed, absorbed } where fed lists
// neighbours that grew and absorbed lists overgrown neighbours
// that took the vigor without growing. The input state is never
// mutated.
export function applyTrim(tree, state, pad) {
  if (state.status !== 'shaping') {
    return { ok: false, reason: 'settled', pad };
  }
  if (!Number.isInteger(pad) || pad < 0 || pad >= tree.pads.length) {
    return { ok: false, reason: 'no-pad', pad };
  }
  if (state.densities[pad] === 0) {
    return { ok: false, reason: 'sparse', pad };
  }
  const densities = state.densities.slice();
  densities[pad] -= 1;
  const fed = [];
  const absorbed = [];
  for (const n of neighboursOf(tree, pad)) {
    if (densities[n] >= 2) absorbed.push(n);
    else { densities[n] += 1; fed.push(n); }
  }
  const cuts = state.cuts + 1;
  const next = { treeId: tree.id, densities, cuts, status: 'shaping', rank: null };
  if (isBalanced(densities)) {
    next.status = 'won';
    next.rank = rankFor(cuts, tree.par, tree.budget);
  } else if (cuts >= tree.budget) {
    next.status = 'spent';
  }
  return { ok: true, state: next, trimmed: pad, fed, absorbed };
}

// Exact breadth-first solver over the density tuple (3^n states,
// n <= 9 so far). Returns { par, line } — a shortest trim sequence
// to all-ideal — or null when unreachable. This certifies par;
// it is never shown to the player (no oracle).
export function solve(tree, fromDensities = tree.initial) {
  const start = fromDensities.slice();
  if (isBalanced(start)) return { par: 0, line: [] };
  const keyOf = (d) => d.join(',');
  const parent = new Map([[keyOf(start), null]]);
  const via = new Map();
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    for (let i = 0; i < tree.pads.length; i++) {
      if (cur[i] === 0) continue;
      const next = cur.slice();
      next[i] -= 1;
      for (const n of neighboursOf(tree, i)) {
        next[n] = Math.min(2, next[n] + 1);
      }
      const k = keyOf(next);
      if (parent.has(k)) continue;
      parent.set(k, keyOf(cur));
      via.set(k, i);
      if (isBalanced(next)) {
        const line = [];
        let ck = k;
        while (parent.get(ck) !== null) {
          line.push(via.get(ck));
          ck = parent.get(ck);
        }
        line.reverse();
        return { par: line.length, line };
      }
      queue.push(next);
    }
  }
  return null;
}
