// The Bonsai Master's Bench v0.5.0 — tail check: shipped files,
// version strings, identity hygiene.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

for (const f of ['index.html', 'style.css', 'game.js', 'physics.js', 'README.md',
  'docs/DEVLOG.md', 'favicon.svg', 'LICENSE', 'package.json']) {
  check('ships ' + f, fs.existsSync(path.join(ROOT, f)));
}
const pkg = JSON.parse(read('package.json'));
check('package version 0.5.0', pkg.version === '0.5.0', pkg.version);
check('package name bonsai-masters-bench', pkg.name === 'bonsai-masters-bench');
const index = read('index.html');
check('style cache-bust 0.5.0', index.includes('style.css?v=0.5.0'));
check('game cache-bust 0.5.0', index.includes('game.js?v=0.5.0'));
check('title present', index.includes("The Bonsai Master's Bench"));
check('unpkg three 0.160.0 import map',
  index.includes('https://unpkg.com/three@0.160.0/build/three.module.js'));
check('settings wired in markup',
  index.includes('set-shake') && index.includes('set-flash') &&
  index.includes('set-volume'));
check('hanging-scroll HUD shipped',
  index.includes('id="scroll"') && index.includes('id="tree-list"'));
const game = read('game.js');
check('game.js header version 0.5.0', game.includes("Bonsai Master's Bench v0.5.0"));
check('physics import cache-bust 0.5.0', game.includes('physics.js?v=0.5.0'));
check('depth system signs shipped', game.includes('buildSystemSigns'));
check('wire bend + repot shipped', game.includes('tryWire') && game.includes('tryRepot'));
check('bend/repot buttons shipped', index.includes('bend-btn') && index.includes('repot-btn'));
check('gold-tip overgrown marker shipped', game.includes('matTip'));
check('test hook window.__bonsai', game.includes('window.__bonsai'));
check('DPR capped at 1.75', game.includes('Math.min(window.devicePixelRatio || 1, 1.75)'));
check('deep links supported', game.includes("params.get('level')") &&
  game.includes("params.get('unlock')"));
check('ACES tone mapping', game.includes('ACESFilmicToneMapping'));
check('no neon identity', !/neon/i.test(game) && !/neon/i.test(index));
check('authored bench shipped',
  game.includes('buildPotAndTrunk') && game.includes('makePad') &&
  game.includes('spawnClippings'));
check('no heron leftovers', !/heron/i.test(game) && !/heron/i.test(index));
const physics = read('physics.js');
check('physics header version 0.5.0', physics.includes("Bonsai Master's Bench v0.5.0"));
check('physics VERSION 0.5.0', physics.includes("VERSION = '0.5.0'"));
check('sim has no DOM', !physics.includes('document.') && !physics.includes('window.'));
check('sim has no Math.random', !physics.includes('Math.random'));
check('depth systems seeded in sim',
  physics.includes('wireSwapEdges') && physics.includes('sunniestPads') &&
  physics.includes('applySeason') && physics.includes('rootStressFor'));
check('systems unsealed at M4',
  physics.includes('wire: true, seasons: true, roots: true'));
const readme = read('README.md');
check('README play link', readme.includes('https://namdev-muse.github.io/bonsai-masters-bench/'));
check('README lists trees',
  /First Shears/.test(readme) && /The Guarded Heart/.test(readme) &&
  /The Whole Silhouette/.test(readme) && /The Cedar Bench/.test(readme) &&
  /Copper Wire, Coiled/.test(readme) && /Before the Turning/.test(readme) &&
  /The Wired Branch/.test(readme) && /The Turning Season/.test(readme) &&
  /Roots in Shallow Clay/.test(readme) && /Wire and Weather/.test(readme) &&
  /The Repotting/.test(readme) && /The Master's Tree/.test(readme));
check('README controls', /Shift\+R/.test(readme) && /arrow keys/.test(readme));

console.log('tail-check: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
