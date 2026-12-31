// The Bonsai Master's Bench v1.0.0 — pure simulation.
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

export const VERSION = '1.0.0';

export const DENSITY_NAMES = ['sparse', 'ideal', 'overgrown'];

// Depth systems unsealed at M4: the copper wire wakes at VII,
// the turning season at VIII, the shallow roots at IX, and
// X-XII combine all three. Each tree declares its live systems
// in tree.systems; trees I-VI keep them as inert signs only.
export const SYSTEMS = { wire: true, seasons: true, roots: true };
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

// --- The twelve open trees (M1: I-III, M2: IV-VI, M3: VII-XII,
// M4: depth systems live from VII). Pad positions are authored canopy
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
    sub: 'The copper wire wakes · eight pads',
    hint: 'The copper wire wakes: press B and click a pad to bend the west crown join to it — vigor flows the new way. A bend is not a cut; you have two.',
    budget: 10, par: 6,
    systems: { wire: { join: [3, 4], bends: 2 } },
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
    initial: [1, 2, 0, 2, 0, 0, 0, 0],
  },
  {
    id: 8, roman: 'VIII', name: 'The Turning Season',
    sub: 'The turning season wakes · nine pads',
    hint: 'The season wakes: every fifth cut the sunniest pad — the apex — grows in the sun. The chip counts down; finish before a turning, or spend it well. The wire still bends (B).',
    budget: 12, par: 8,
    systems: { wire: { join: [3, 4], bends: 2 }, seasons: true },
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
    sub: 'The shallow roots wake · nine pads',
    hint: 'The roots wake: trimming an ideal pad strains them (health 3). At zero, ideal pads refuse the shears — repot with R to restore them, for a cut.',
    budget: 12, par: 8,
    systems: { wire: { join: [3, 4], bends: 2 }, seasons: true, roots: { health: 3 } },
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
    initial: [0, 0, 1, 0, 0, 1, 0, 2, 1],
  },
  {
    id: 10, roman: 'X', name: 'Wire and Weather',
    sub: 'A zigzag cascade · nine pads',
    hint: 'Wire, weather and roots together on a zigzag cascade: bend the join (B), mind the fifth-cut turning, and keep the roots sound.',
    budget: 13, par: 9,
    systems: { wire: { join: [5, 6], bends: 2 }, seasons: true, roots: { health: 3 } },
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
    initial: [0, 1, 2, 1, 0, 1, 2, 2, 1],
  },
  {
    id: 11, roman: 'XI', name: 'The Repotting',
    sub: 'Full west fork, starving east crown · nine pads',
    hint: 'A full west fork, a starving east crown — and shallow roots. Plan the repot before the roots force it on you.',
    budget: 12, par: 8,
    systems: { wire: { join: [4, 5], bends: 2 }, seasons: true, roots: { health: 3 } },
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
    initial: [2, 2, 1, 1, 0, 1, 1, 0, 0],
  },
  {
    id: 12, roman: 'XII', name: 'The Master\'s Tree',
    sub: 'The final silhouette · nine pads',
    hint: 'The master\'s tree: two bends, a turning season, roots at health 2, ten cuts at par. Read every join before the first snip.',
    budget: 14, par: 10,
    systems: { wire: { join: [1, 3], bends: 2 }, seasons: true, roots: { health: 2 } },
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
    initial: [2, 1, 2, 1, 0, 0, 0, 2, 1],
  },
];

// All twelve trees are open from M3; no sealed scroll entries
// remain (the depth systems themselves stay sealed until M4).
export const SEALED_TREES = [];

export function treeById(id) {
  return TREES.find((t) => t.id === id) || null;
}

export function neighboursOf(tree, pad, edges = tree.edges) {
  const out = [];
  for (const [a, b] of edges) {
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

// Live depth systems for a tree (M4). Wire: the copper-ringed
// join [anchor, partner] can be bent so the anchor joins another
// pad instead; a bend is not a cut, and each tree grants a small
// number. Seasons: every 5th cut the sunniest pads grow.
// Roots: trimming an ideal pad stresses the roots; at zero
// health ideal trims are denied until a repot (costs a cut,
// restores REPOT_RESTORE) settles them.
export function systemsOf(tree) {
  return tree.systems || {};
}

export function createState(tree) {
  const sys = systemsOf(tree);
  return {
    treeId: tree.id,
    densities: tree.initial.slice(),
    edges: tree.edges.map(([a, b]) => [a, b]),
    cuts: 0,
    status: 'shaping', // shaping | won | spent
    rank: null,
    wirePartner: sys.wire ? sys.wire.join[1] : null,
    bendsLeft: sys.wire ? sys.wire.bends : 0,
    bendsUsed: 0,
    rootHealth: sys.roots ? sys.roots.health : ROOT_HEALTH_MAX,
    repots: 0,
  };
}

export function legalTrims(tree, state) {
  if (state.status !== 'shaping') return [];
  const sys = systemsOf(tree);
  const out = [];
  state.densities.forEach((d, i) => {
    if (d === 0) return;
    if (sys.roots && d === 1 && state.rootHealth <= 0) return;
    out.push(i);
  });
  return out;
}

// Shared end-of-cut resolution (GOAL.md order): the trim/feed
// already happened; then the season turns on every 5th cut and
// root stress lands; no system fires on the cut that balances
// the tree. Win is checked after the season (a turning can
// settle the crown), then the spent budget.
function resolveCut(tree, state, densities, cuts, rootStress) {
  const sys = systemsOf(tree);
  let rootHealth = state.rootHealth;
  let season = null;
  if (!isBalanced(densities)) {
    if (sys.seasons && seasonTurns(cuts)) {
      const fed = [];
      const absorbed = [];
      for (const i of sunniestPads(tree)) {
        if (densities[i] >= 2) absorbed.push(i);
        else { densities[i] += 1; fed.push(i); }
      }
      season = { fed, absorbed };
    }
    if (sys.roots && rootStress) {
      rootHealth = Math.max(0, rootHealth - 1);
    }
  }
  const next = {
    ...state,
    densities,
    edges: state.edges.map(([a, b]) => [a, b]),
    cuts,
    rootHealth,
    status: 'shaping',
    rank: null,
  };
  if (isBalanced(densities)) {
    next.status = 'won';
    next.rank = rankFor(cuts, tree.par, tree.budget);
  } else if (cuts >= tree.budget) {
    next.status = 'spent';
  }
  return { state: next, season };
}

// Pure trim. Returns { ok:false, reason } for a free named denial
// ('sparse', or 'roots' when the roots are spent and the pad is
// ideal), or { ok:true, state, trimmed, fed, absorbed, season,
// rootStress } where fed lists neighbours that grew, absorbed
// lists overgrown neighbours that took the vigor without
// growing, and season names the turning's growth when it fires.
// The input state is never mutated.
export function applyTrim(tree, state, pad) {
  if (state.status !== 'shaping') {
    return { ok: false, reason: 'settled', pad };
  }
  if (!Number.isInteger(pad) || pad < 0 || pad >= tree.pads.length) {
    return { ok: false, reason: 'no-pad', pad };
  }
  const sys = systemsOf(tree);
  const before = state.densities[pad];
  if (before === 0) {
    return { ok: false, reason: 'sparse', pad };
  }
  if (sys.roots && before === 1 && state.rootHealth <= 0) {
    return { ok: false, reason: 'roots', pad };
  }
  const densities = state.densities.slice();
  densities[pad] -= 1;
  const fed = [];
  const absorbed = [];
  for (const n of neighboursOf(tree, pad, state.edges)) {
    if (densities[n] >= 2) absorbed.push(n);
    else { densities[n] += 1; fed.push(n); }
  }
  const rootStress = !!(sys.roots && before === 1 && !isBalanced(densities));
  const { state: next, season } = resolveCut(
    tree, state, densities, state.cuts + 1, rootStress);
  return { ok: true, state: next, trimmed: pad, fed, absorbed, season, rootStress };
}

// Pure wire bend: move the copper join's free end from its
// current partner to `target`, so the anchor pad joins target
// instead. Not a cut; spends one bend. Denials are named and
// free: 'no-wire', 'no-bends', 'anchor', 'already-joined'
// (target is the partner or already a neighbour of the anchor).
export function applyWire(tree, state, target) {
  const sys = systemsOf(tree);
  if (state.status !== 'shaping') return { ok: false, reason: 'settled', target };
  if (!sys.wire) return { ok: false, reason: 'no-wire', target };
  if (!Number.isInteger(target) || target < 0 || target >= tree.pads.length) {
    return { ok: false, reason: 'no-pad', target };
  }
  const anchor = sys.wire.join[0];
  if (target === anchor) return { ok: false, reason: 'anchor', target };
  if (state.bendsLeft <= 0) return { ok: false, reason: 'no-bends', target };
  const edges = wireSwapEdges(state.edges, anchor, state.wirePartner, target);
  if (!edges) return { ok: false, reason: 'already-joined', target };
  const next = {
    ...state,
    densities: state.densities.slice(),
    edges,
    wirePartner: target,
    bendsLeft: state.bendsLeft - 1,
    bendsUsed: state.bendsUsed + 1,
  };
  return { ok: true, state: next, anchor, from: state.wirePartner, target };
}

// Pure repot: settle the roots in fresh clay. Costs a cut (the
// season counts it), restores REPOT_RESTORE health up to the
// cap. Denied free when the roots are already sound.
export function applyRepot(tree, state) {
  const sys = systemsOf(tree);
  if (state.status !== 'shaping') return { ok: false, reason: 'settled' };
  if (!sys.roots) return { ok: false, reason: 'no-roots' };
  if (state.rootHealth >= ROOT_HEALTH_MAX) {
    return { ok: false, reason: 'sound' };
  }
  const densities = state.densities.slice();
  const { state: next, season } = resolveCut(
    tree, { ...state, rootHealth: repotHealth(state.rootHealth) },
    densities, state.cuts + 1, false);
  next.repots = state.repots + 1;
  return { ok: true, state: next, season, health: next.rootHealth };
}

// Exact solver over (densities, wire partner, bends left, cuts
// modulo the season, root health), breadth-first by cuts — wire
// bends are free actions closed within each cut layer. Returns
// { par, line } with line actions {type:'trim',pad} |
// {type:'wire',target} | {type:'repot'}, or null when no win
// exists within maxCuts. opts.disable (e.g. ['wire']) ablates a
// system for the load-bearing evidence in tests/bot.js. This
// certifies par; it is never shown to the player (no oracle).
export function solve(tree, opts = {}) {
  const sys = systemsOf(tree);
  const disable = new Set(opts.disable || []);
  const wireOn = !!sys.wire && !disable.has('wire');
  const seasonsOn = !!sys.seasons && !disable.has('seasons');
  const rootsOn = !!sys.roots && !disable.has('roots');
  const maxCuts = opts.maxCuts ?? Math.max(tree.budget, tree.par + 4);
  const n = tree.pads.length;
  const anchor = sys.wire ? sys.wire.join[0] : -1;
  const startPartner = sys.wire ? sys.wire.join[1] : -1;
  const sun = sunniestPads(tree);
  const pow3 = Array.from({ length: n }, (_, i) => 3 ** i);
  const total = 3 ** n;
  const digits = new Uint8Array(total * n);
  for (let c = 0; c < total; c++) {
    let x = c;
    for (let i = 0; i < n; i++) { digits[c * n + i] = x % 3; x = (x / 3) | 0; }
  }
  const encode = (d) => d.reduce((a, v, i) => a + v * pow3[i], 0);
  const balancedCode = encode(Array(n).fill(1));
  const nbrCache = new Map();
  const nbrs = (partner) => {
    let m = nbrCache.get(partner);
    if (m) return m;
    m = Array.from({ length: n }, () => []);
    for (const [a, b] of tree.edges) {
      let A = a, B = b;
      if (sys.wire && ((a === anchor && b === startPartner) ||
          (a === startPartner && b === anchor))) { A = anchor; B = partner; }
      m[A].push(B); m[B].push(A);
    }
    nbrCache.set(partner, m);
    return m;
  };
  const pack = (s) => (((s.code * 16 + (s.partner + 1)) * 4 + s.bends) * 8 + s.health);
  const vkey = (s, layer) => pack(s) * SEASON_EVERY + (layer % SEASON_EVERY);
  const start = {
    code: encode(tree.initial),
    partner: startPartner,
    bends: wireOn ? sys.wire.bends : 0,
    health: rootsOn ? sys.roots.health : ROOT_HEALTH_MAX,
  };
  const parent = new Map();
  const visited = new Set([vkey(start, 0)]);
  let frontier = [start];
  for (let layer = 0; layer <= maxCuts; layer++) {
    const queue = [...frontier];
    const layerStates = [];
    for (let qi = 0; qi < queue.length; qi++) {
      const s = queue[qi];
      layerStates.push(s);
      if (s.code === balancedCode && layer > 0) {
        const line = [];
        let k = vkey(s, layer);
        while (parent.has(k)) { const p = parent.get(k); line.push(p.act); k = p.prev; }
        return { par: layer, line: line.reverse() };
      }
      if (wireOn && s.bends > 0) {
        const existing = nbrs(s.partner)[anchor];
        for (let x = 0; x < n; x++) {
          if (x === anchor || x === s.partner || existing.includes(x)) continue;
          const ns = { code: s.code, partner: x, bends: s.bends - 1, health: s.health };
          const k = vkey(ns, layer);
          if (visited.has(k)) continue;
          visited.add(k);
          parent.set(k, { prev: vkey(s, layer), act: { type: 'wire', target: x } });
          queue.push(ns);
        }
      }
    }
    if (layer === maxCuts) break;
    const next = [];
    const cuts = layer + 1;
    const seasonNow = seasonsOn && seasonTurns(cuts);
    for (const s of layerStates) {
      const base = s.code * n;
      const nb = nbrs(s.partner);
      const push = (ns, act) => {
        const k = vkey(ns, cuts);
        if (visited.has(k)) return;
        visited.add(k);
        parent.set(k, { prev: vkey(s, layer), act });
        next.push(ns);
      };
      for (let i = 0; i < n; i++) {
        const di = digits[base + i];
        if (di === 0) continue;
        if (rootsOn && di === 1 && s.health <= 0) continue;
        let code = s.code - pow3[i];
        for (const m of nb[i]) if (digits[base + m] < 2) code += pow3[m];
        let health = s.health;
        if (code !== balancedCode) {
          if (seasonNow) {
            for (const p of sun) if (digits[code * n + p] < 2) code += pow3[p];
          }
          if (rootsOn && di === 1) health = Math.max(0, health - 1);
        }
        push({ code, partner: s.partner, bends: s.bends, health },
          { type: 'trim', pad: i });
      }
      if (rootsOn && s.health < ROOT_HEALTH_MAX) {
        let code = s.code;
        if (seasonNow) {
          for (const p of sun) if (digits[code * n + p] < 2) code += pow3[p];
        }
        push({
          code, partner: s.partner, bends: s.bends,
          health: Math.min(ROOT_HEALTH_MAX, s.health + REPOT_RESTORE),
        }, { type: 'repot' });
      }
    }
    frontier = next;
    if (!frontier.length) break;
  }
  return null;
}
