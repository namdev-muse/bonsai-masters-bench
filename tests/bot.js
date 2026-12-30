// The Bonsai Master's Bench v0.1.0 — bot certification.
// Solver wins at par rank S on every tree; random legal trimming
// wins at most 5% on II/III; greedy trim-the-fullest fails II and
// III; no-input fails everywhere. Deterministic seeded RNG.
import { TREES, createState, legalTrims, applyTrim, solve } from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const TRIALS = 2000;
for (const tree of TREES) {
  const sol = solve(tree);
  let state = createState(tree);
  for (const pad of sol.line) state = applyTrim(tree, state, pad).state;
  check('tree ' + tree.roman + ' solver wins at par ' + tree.par + ' rank S',
    state.status === 'won' && state.rank === 'S' && state.cuts === tree.par);
  console.log('    tree ' + tree.roman + ' ' + tree.name + ': pads ' +
    tree.pads.length + ', par ' + tree.par + ', budget ' + tree.budget +
    ', solver line ' + sol.line.join(','));

  // random legal trimming
  const rand = rng(1000 + tree.id * 77);
  let wins = 0;
  for (let trial = 0; trial < TRIALS; trial++) {
    let s = createState(tree);
    while (s.status === 'shaping') {
      const legal = legalTrims(tree, s);
      if (!legal.length) break;
      s = applyTrim(tree, s, legal[Math.floor(rand() * legal.length)]).state;
    }
    if (s.status === 'won') wins++;
  }
  const rate = wins / TRIALS;
  console.log('    tree ' + tree.roman + ' random legal wins ' + wins + '/' +
    TRIALS + ' (' + (rate * 100).toFixed(1) + '%)');
  if (tree.id >= 2) {
    check('tree ' + tree.roman + ' random win rate <= 5%', rate <= 0.05, rate);
  }

  // greedy: always trim the most overgrown pad, ties reading order
  let g = createState(tree);
  while (g.status === 'shaping') {
    const max = Math.max(...g.densities);
    if (max === 0) break;
    g = applyTrim(tree, g, g.densities.indexOf(max)).state;
  }
  console.log('    tree ' + tree.roman + ' greedy ends ' + g.status +
    ' after ' + g.cuts + ' cuts, densities ' + g.densities.join(','));
  if (tree.id >= 2) {
    check('tree ' + tree.roman + ' greedy trim-the-fullest fails', g.status !== 'won');
  }

  // no input
  const idle = createState(tree);
  check('tree ' + tree.roman + ' no-input does not win', idle.status === 'shaping');
}
console.log('bot: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
