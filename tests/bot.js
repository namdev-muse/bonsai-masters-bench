// The Bonsai Master's Bench v0.5.0 — bot certification.
// Solver wins at par rank S on every tree (wire bends and repots
// included from VII); each live depth system is load-bearing by
// ablation (solver with the rule off is dearer, cheaper or
// unwinnable — never the same par); random play wins at most 5%
// from II on; greedy trim-the-fullest fails II-XII; no-input
// fails everywhere. Deterministic seeded RNG.
import {
  TREES, createState, legalTrims, applyTrim, applyWire, applyRepot,
  solve, systemsOf,
} from '../physics.js';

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
function playLine(tree, line) {
  let state = createState(tree);
  for (const act of line) {
    const r = act.type === 'trim' ? applyTrim(tree, state, act.pad)
      : act.type === 'wire' ? applyWire(tree, state, act.target)
        : applyRepot(tree, state);
    if (!r.ok) return null;
    state = r.state;
  }
  return state;
}
const fmtLine = (line) => line.map((a) =>
  a.type === 'trim' ? 'T' + a.pad : a.type === 'wire' ? 'W' + a.target : 'R').join(' ');
const TRIALS = 2000;
for (const tree of TREES) {
  const sys = systemsOf(tree);
  const sol = solve(tree);
  const end = sol && playLine(tree, sol.line);
  check('tree ' + tree.roman + ' solver wins at par ' + tree.par + ' rank S',
    !!end && end.status === 'won' && end.rank === 'S' && end.cuts === tree.par);
  console.log('    tree ' + tree.roman + ' ' + tree.name + ': pads ' +
    tree.pads.length + ', par ' + tree.par + ', budget ' + tree.budget +
    ', solver line ' + (sol ? fmtLine(sol.line) : 'NONE'));

  // Ablation: every live system must be load-bearing.
  if (sys.wire) {
    check('tree ' + tree.roman + ' solver line bends the wire',
      sol.line.some((a) => a.type === 'wire'));
    const off = solve(tree, { disable: ['wire'], maxCuts: tree.par + 1 });
    console.log('    tree ' + tree.roman + ' ablation no-wire par ' +
      (off ? off.par : '> ' + (tree.par + 1)));
    check('tree ' + tree.roman + ' wire load-bearing (no-wire dearer)',
      !off || off.par > tree.par, off && off.par);
  }
  if (sys.seasons) {
    const off = solve(tree, { disable: ['seasons'], maxCuts: tree.par + 1 });
    console.log('    tree ' + tree.roman + ' ablation no-season par ' +
      (off ? off.par : '> ' + (tree.par + 1)));
    check('tree ' + tree.roman + ' season load-bearing (par changes)',
      !off || off.par !== tree.par, off && off.par);
  }
  if (sys.roots) {
    check('tree ' + tree.roman + ' solver line repots',
      sol.line.some((a) => a.type === 'repot'));
    const off = solve(tree, { disable: ['roots'], maxCuts: tree.par - 1 });
    console.log('    tree ' + tree.roman + ' ablation no-roots par ' +
      (off ? off.par : '>= ' + tree.par));
    check('tree ' + tree.roman + ' roots load-bearing (no-roots cheaper)',
      !!off && off.par < tree.par, off && off.par);
  }

  // Random play: mostly random legal trims, sometimes a random
  // bend or repot where those systems live.
  const rand = rng(1000 + tree.id * 77);
  let wins = 0;
  for (let trial = 0; trial < TRIALS; trial++) {
    let s = createState(tree);
    let guard = 0;
    while (s.status === 'shaping' && guard++ < 60) {
      const roll = rand();
      if (sys.wire && s.bendsLeft > 0 && roll < 0.1) {
        const r = applyWire(tree, s, Math.floor(rand() * tree.pads.length));
        if (r.ok) { s = r.state; continue; }
      }
      if (sys.roots && roll >= 0.1 && roll < 0.18) {
        const r = applyRepot(tree, s);
        if (r.ok) { s = r.state; continue; }
      }
      const legal = legalTrims(tree, s);
      if (!legal.length) {
        // roots spent with only ideal pads: a random player repots
        const r = sys.roots ? applyRepot(tree, s) : { ok: false };
        if (r.ok) { s = r.state; continue; }
        break;
      }
      s = applyTrim(tree, s, legal[Math.floor(rand() * legal.length)]).state;
    }
    if (s.status === 'won') wins++;
  }
  const rate = wins / TRIALS;
  console.log('    tree ' + tree.roman + ' random play wins ' + wins + '/' +
    TRIALS + ' (' + (rate * 100).toFixed(1) + '%)');
  if (tree.id >= 2) {
    check('tree ' + tree.roman + ' random win rate <= 5%', rate <= 0.05, rate);
  }

  // Greedy: always trim the most overgrown pad, ties reading
  // order; never bends, never repots (repots only when the roots
  // leave it no legal trim at all).
  let g = createState(tree);
  let guard = 0;
  while (g.status === 'shaping' && guard++ < 60) {
    const legal = legalTrims(tree, g);
    if (!legal.length) {
      const r = sys.roots ? applyRepot(tree, g) : { ok: false };
      if (!r.ok) break;
      g = r.state;
      continue;
    }
    const max = Math.max(...legal.map((i) => g.densities[i]));
    g = applyTrim(tree, g, legal.find((i) => g.densities[i] === max)).state;
  }
  console.log('    tree ' + tree.roman + ' greedy ends ' + g.status +
    ' after ' + g.cuts + ' cuts, densities ' + g.densities.join(','));
  if (tree.id >= 2) {
    check('tree ' + tree.roman + ' greedy trim-the-fullest fails', g.status !== 'won');
  }

  const idle = createState(tree);
  check('tree ' + tree.roman + ' no-input does not win', idle.status === 'shaping');
}
console.log('bot: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
