// The Bonsai Master's Bench v0.5.0 — pure-sim smoke tests.
import {
  VERSION, TREES, SEALED_TREES, SYSTEMS, SYSTEM_WAKES,
  neighboursOf, isBalanced, rankFor, createState, legalTrims,
  applyTrim, applyWire, applyRepot, solve, systemsOf,
  wireSwapEdges, seasonTurns, sunniestPads,
  applySeason, rootStressFor, rootHealthAfter, repotHealth,
  ROOT_HEALTH_MAX, treeById,
} from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

check('version 0.5.0', VERSION === '0.5.0', VERSION);
check('twelve open trees I-XII', TREES.length === 12 &&
  TREES[11].roman === 'XII');
check('no sealed scroll entries at M4', SEALED_TREES.length === 0);
check('pad counts 5/7/9/7/9/9/8/9/9/9/9/9',
  TREES.map((t) => t.pads.length).join(',') === '5,7,9,7,9,9,8,9,9,9,9,9');
for (const tree of TREES) {
  check('tree ' + tree.roman + ' densities in 0..2',
    tree.initial.every((d) => d >= 0 && d <= 2));
  check('tree ' + tree.roman + ' edges in range, no self-joins',
    tree.edges.every(([a, b]) => a !== b && a >= 0 && b < tree.pads.length));
  check('tree ' + tree.roman + ' graph connected', (() => {
    const seen = new Set([0]); const stack = [0];
    while (stack.length) {
      for (const n of neighboursOf(tree, stack.pop())) {
        if (!seen.has(n)) { seen.add(n); stack.push(n); }
      }
    }
    return seen.size === tree.pads.length;
  })());
  check('tree ' + tree.roman + ' budget above par', tree.budget > tree.par);
  const sol = solve(tree);
  check('tree ' + tree.roman + ' solver par matches stored par',
    sol && sol.par === tree.par, sol && sol.par);
  // solver line replayed through the pure sim wins at par, rank S
  let state = createState(tree);
  for (const act of sol.line) {
    const r = act.type === 'trim' ? applyTrim(tree, state, act.pad)
      : act.type === 'wire' ? applyWire(tree, state, act.target)
        : applyRepot(tree, state);
    if (!r.ok) { state = null; break; }
    state = r.state;
  }
  check('tree ' + tree.roman + ' solver line wins rank S',
    state && state.status === 'won' && state.rank === 'S' && state.cuts === tree.par,
    state && JSON.stringify(state));
}
check('treeById finds XII, rejects XIII', treeById(12).roman === 'XII' && treeById(13) === null);
check('M2 pars IV/V/VI 6/9/8 sawtooth',
  TREES.slice(3, 6).map((t) => t.par).join(',') === '6,9,8');
check('M4 pars VII-XII 6/8/8/9/8/10 to the climax',
  TREES.slice(6).map((t) => t.par).join(',') === '6,8,8,9,8,10');
check('M4 budgets par+4', TREES.slice(6).every((t) => t.budget === t.par + 4));
check('depth signs only on IV-VI, inert and named',
  !TREES[0].seed && !TREES[2].seed &&
  TREES[3].seed.map((x) => x.system).join(',') === 'wire' &&
  TREES[4].seed.map((x) => x.system).join(',') === 'wire,seasons' &&
  TREES[5].seed.map((x) => x.system).join(',') === 'seasons,roots' &&
  TREES.slice(6).every((t) => !t.seed));
check('every sign says sign only',
  TREES.slice(3, 6).every((t) => t.seed.every((x) =>
    x.sign.includes('sign only'))));
check('live systems wake VII wire, VIII seasons, IX roots, X-XII all',
  !!systemsOf(TREES[6]).wire && !systemsOf(TREES[6]).seasons &&
  !!systemsOf(TREES[7]).wire && !!systemsOf(TREES[7]).seasons &&
  !systemsOf(TREES[7]).roots &&
  TREES.slice(8).every((t) => {
    const s = systemsOf(t);
    return s.wire && s.seasons && s.roots;
  }));
check('wire joins name a real edge, two bends each',
  TREES.slice(6).every((t) => {
    const w = systemsOf(t).wire;
    return w.bends === 2 && t.edges.some(([a, b]) =>
      (a === w.join[0] && b === w.join[1]) || (a === w.join[1] && b === w.join[0]));
  }));

// Trim rules on tree I: [0,1,2,1,0], trim West shoulder (1).
const t1 = TREES[0];
const s0 = createState(t1);
check('neighbours of apex are shoulders',
  neighboursOf(t1, 2).join(',') === '1,3');
const r1 = applyTrim(t1, s0, 1);
check('trim thins pad, feeds neighbours, overgrown absorbs',
  r1.ok && r1.state.densities.join(',') === '1,0,2,1,0' &&
  r1.fed.join(',') === '0' && r1.absorbed.join(',') === '2',
  JSON.stringify(r1));
check('applyTrim does not mutate input state',
  s0.densities.join(',') === '0,1,2,1,0' && s0.cuts === 0);
const denial = applyTrim(t1, s0, 0);
check('sparse trim is a free named denial',
  !denial.ok && denial.reason === 'sparse' && s0.cuts === 0);
check('no-pad denial', applyTrim(t1, s0, 99).reason === 'no-pad');
check('legal trims exclude sparse pads',
  legalTrims(t1, s0).join(',') === '1,2,3');
check('isBalanced only all-ideal',
  isBalanced([1, 1, 1]) && !isBalanced([1, 2, 1]) && !isBalanced([0, 1]));
check('ranks S/A/B/none',
  rankFor(3, 3, 7) === 'S' && rankFor(5, 3, 7) === 'A' &&
  rankFor(7, 3, 7) === 'B' && rankFor(8, 3, 7) === null);
// Budget exhaustion: trim apex back and forth on tree I never balances.
let spend = createState(t1);
for (let i = 0; i < t1.budget; i++) {
  const legal = legalTrims(t1, spend);
  const pick = legal.includes(2) ? 2 : legal[0];
  spend = applyTrim(t1, spend, pick).state;
}
check('budget spent without balance is spent status or won honestly',
  spend.cuts === t1.budget && spend.status !== 'shaping', JSON.stringify(spend));
check('settled state denies further trims',
  applyTrim(t1, spend, 0).reason === 'settled');

// Depth systems unsealed at M4, helpers bound.
check('wire/seasons/roots unsealed at M4',
  SYSTEMS.wire === true && SYSTEMS.seasons === true && SYSTEMS.roots === true);
check('system wakes VII/VIII/IX',
  SYSTEM_WAKES.wire === 'VII' && SYSTEM_WAKES.seasons === 'VIII' && SYSTEM_WAKES.roots === 'IX');
const swapped = wireSwapEdges(t1.edges, 2, 1, 0);
check('wire swap moves a join',
  swapped && swapped.some(([a, b]) => a === 0 && b === 2) &&
  !swapped.some(([a, b]) => a === 1 && b === 2), JSON.stringify(swapped));
check('wire swap rejects duplicate join', wireSwapEdges(t1.edges, 2, 1, 3) === null);
check('wire swap rejects self join', wireSwapEdges(t1.edges, 2, 1, 2) === null);
check('wire swap rejects missing edge', wireSwapEdges(t1.edges, 0, 2, 3) === null);
check('season turns every 5th cut',
  seasonTurns(5) && seasonTurns(10) && !seasonTurns(0) && !seasonTurns(4));
const sunny = sunniestPads(TREES[2]);
check('sunniest pads are the topmost', sunny.includes(8) && sunny.length >= 1,
  sunny.join(','));
const seasoned = applySeason(TREES[2], TREES[2].initial);
check('season growth clamps at overgrown',
  seasoned.every((d) => d <= 2) && seasoned[8] === 2);
check('root stress only from ideal/sparse trims',
  rootStressFor(2) === 0 && rootStressFor(1) === 1 && rootStressFor(0) === 1);
check('root health floors at 0, repot restores capped',
  rootHealthAfter(0, 1) === 0 && repotHealth(ROOT_HEALTH_MAX) === ROOT_HEALTH_MAX &&
  repotHealth(1) === 4);

// Live wire (VII): bend moves the join, is not a cut, denials free.
const t7 = TREES[6];
const w0 = createState(t7);
check('VII starts with two bends, partner east crown',
  w0.bendsLeft === 2 && w0.wirePartner === 4);
const wb = applyWire(t7, w0, 6);
check('bend joins west crown to north crown, no cut spent',
  wb.ok && wb.state.cuts === 0 && wb.state.bendsLeft === 1 &&
  wb.state.edges.some(([a, b]) => a === 3 && b === 6) &&
  !wb.state.edges.some(([a, b]) => a === 3 && b === 4));
check('bend does not mutate input state', w0.wirePartner === 4 && w0.bendsLeft === 2);
check('bend to anchor denied by name', applyWire(t7, w0, 3).reason === 'anchor');
check('bend to existing neighbour denied',
  applyWire(t7, w0, 1).reason === 'already-joined');
check('bend on a sleeping tree denied', applyWire(t1, s0, 2).reason === 'no-wire');
const wSpent = applyWire(t7, applyWire(t7, w0, 6).state, 4).state;
check('third bend denied, no bends left',
  wSpent.bendsLeft === 0 && applyWire(t7, wSpent, 6).reason === 'no-bends');
// Live season (VIII): the 5th cut turns the season on the apex.
const t8 = TREES[7];
let s8 = createState(t8);
s8 = applyWire(t8, s8, 5).state;
const seasonEvents = [];
for (const pad of [5, 5, 6, 6, 4]) {
  const r = applyTrim(t8, s8, pad);
  seasonEvents.push(r.season);
  s8 = r.state;
}
check('season fires only on the 5th cut, apex named',
  seasonEvents.slice(0, 4).every((e) => e === null) &&
  !!seasonEvents[4] &&
  [...seasonEvents[4].fed, ...seasonEvents[4].absorbed].join(',') === '8',
  JSON.stringify(seasonEvents));
// Live roots (IX): ideal trims strain, zero denies, repot restores.
const t9 = TREES[8];
let s9 = createState(t9);
check('IX roots start at health 3', s9.rootHealth === 3);
s9 = { ...s9, rootHealth: 0 };
const idealPad = s9.densities.indexOf(1);
check('ideal trim denied when roots spent',
  applyTrim(t9, s9, idealPad).reason === 'roots');
check('legal trims exclude ideal pads when roots spent',
  legalTrims(t9, s9).every((i) => s9.densities[i] === 2));
const repotted = applyRepot(t9, s9);
check('repot restores 3 health and costs a cut',
  repotted.ok && repotted.state.rootHealth === 3 && repotted.state.cuts === 1);
check('repot denied when roots sound',
  applyRepot(t9, { ...createState(t9), rootHealth: ROOT_HEALTH_MAX }).reason === 'sound');
check('repot denied on a sleeping tree', applyRepot(t1, s0).reason === 'no-roots');

console.log('smoke: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
