// The Bonsai Master's Bench v0.3.0 — headless render check.
// Captures menu / tree I / mid-shape / win / fail / tree III / VI / XII /
// portrait / wide and asserts version, menu entries, sealed
// system chips, settings, sparse denial, keyboard focus, the
// solver-line win at par rank S, greedy fail on tree II, the
// deep link, and no page errors.
import path from 'node:path';
import { launchGame, makeChecker, GAME_DIR } from './browser-harness.js';

const shots = path.join(GAME_DIR, 'docs', 'screenshots');
const { check, summary } = makeChecker('render-check');
const game = await launchGame({ width: 1600, height: 900 });
const { page } = game;
try {
  await game.goto('');
  const version = await page.evaluate(() => window.__bonsai.version);
  check('hook version 0.3.0', version === '0.3.0', version);
  check('menu mode at boot', await page.evaluate(() => window.__bonsai.mode()) === 'menu');
  const menuText = await page.evaluate(() => document.getElementById('menu').innerText);
  check('menu title', menuText.includes('Bonsai'));
  check('menu lists tree I open', menuText.includes('First Shears'));
  check('menu lists tree III open', menuText.includes('The Whole Silhouette'));
  check('menu lists tree VI open', menuText.includes('Before the Turning'));
  check('menu lists tree XII open', menuText.includes("The Master's Tree"));
  check('menu has 12 open + 0 sealed entries', await page.evaluate(() =>
    document.querySelectorAll('#tree-list .tree-entry').length === 12 &&
    document.querySelectorAll('#tree-list .tree-entry.sealed').length === 0));
  check('menu sign-only system chips',
    menuText.includes('Copper wire — sign only from tree VII, still sealed') &&
    menuText.includes('Turning season — sign only from tree VIII, still sealed') &&
    menuText.includes('Shallow roots — sign only from tree IX, still sealed'));
  const settings = await page.evaluate(() => window.__bonsai.settings());
  check('settings present', typeof settings.shake === 'boolean' &&
    typeof settings.flash === 'boolean' && typeof settings.volume === 'number',
    JSON.stringify(settings));
  check('settings controls in DOM', await page.evaluate(() =>
    !!document.getElementById('set-shake') && !!document.getElementById('set-flash') &&
    !!document.getElementById('set-volume')));
  await game.shot(path.join(shots, 'menu.png'));

  // Tree I: denial first (focus starts on the sparse west skirt),
  // then the solver line 1,3,2 to a par win.
  await page.evaluate(() => window.__bonsai.startLevel(1));
  await page.waitForTimeout(600);
  let state = await page.evaluate(() => window.__bonsai.state());
  check('tree I shaping', state.tree === 1 && state.status === 'shaping');
  check('tree I par 3 budget 7', state.par === 3 && state.budget === 7,
    JSON.stringify(state));
  check('tree I initial densities', state.densities.join(',') === '0,1,2,1,0');
  await game.shot(path.join(shots, 'tree1.png'));
  await page.keyboard.press('Enter'); // sparse denial, free
  await page.waitForTimeout(250);
  state = await page.evaluate(() => window.__bonsai.state());
  check('sparse denial cost nothing', state.cuts === 0);
  check('sparse denial named', await page.evaluate(() =>
    document.getElementById('readout').textContent.includes('sparse')));
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  state = await page.evaluate(() => window.__bonsai.state());
  check('arrow keys move the focus ring', state.focus !== 0, state.focus);
  const legal = await page.evaluate(() => window.__bonsai.legal());
  check('legal trims exclude sparse', legal.join(',') === '1,2,3', legal.join(','));
  await page.evaluate(() => window.__bonsai.trimPad(1));
  await page.waitForTimeout(450);
  state = await page.evaluate(() => window.__bonsai.state());
  check('trim fed skirt, apex absorbed',
    state.densities.join(',') === '1,0,2,1,0' && state.cuts === 1,
    JSON.stringify(state.densities));
  await game.shot(path.join(shots, 'mid.png'));
  await page.evaluate(() => window.__bonsai.trimPad(3));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__bonsai.trimPad(2));
  await page.waitForTimeout(400);
  state = await page.evaluate(() => window.__bonsai.state());
  check('tree I won at par rank S',
    state.status === 'won' && state.rank === 'S' && state.cuts === 3,
    JSON.stringify(state));
  await page.waitForTimeout(1100);
  check('end card shown', await page.evaluate(() =>
    !document.getElementById('endcard').classList.contains('hidden')));
  await game.shot(path.join(shots, 'win.png'));

  // Tree II: greedy trim-the-fullest spends the budget and fails.
  await page.evaluate(() => window.__bonsai.startLevel(2));
  await page.waitForTimeout(500);
  state = await page.evaluate(() => window.__bonsai.state());
  check('tree II par 7 budget 11', state.par === 7 && state.budget === 11);
  for (let i = 0; i < 14; i++) {
    const done = await page.evaluate(() => {
      const s = window.__bonsai.state();
      if (s.status !== 'shaping') return true;
      const max = Math.max(...s.densities);
      window.__bonsai.trimPad(s.densities.indexOf(max));
      return false;
    });
    await page.waitForTimeout(150);
    if (done) break;
  }
  state = await page.evaluate(() => window.__bonsai.state());
  check('greedy tree II fails live', state.status === 'spent', state.status);
  await page.waitForTimeout(1100);
  await game.shot(path.join(shots, 'fail.png'));

  // Deep link to tree III; one cut of the solver line.
  await game.goto('?level=3');
  await page.waitForTimeout(600);
  state = await page.evaluate(() => window.__bonsai.state());
  check('deep link level=3, par 8', state.tree === 3 && state.par === 8,
    JSON.stringify(state));
  check('tree III has 9 pads', state.densities.length === 9);
  await game.shot(path.join(shots, 'tree3.png'));
  const ev = await page.evaluate(() => window.__bonsai.trimPad(3));
  check('tree III trim event reports fed neighbours',
    ev.ok && ev.fed.includes(2), JSON.stringify(ev));

  // Tree VI (hardest new): seed chips owned by season/roots,
  // solver line 1,4,5,8,7,6,7,8 wins at par 8 rank S.
  await game.goto('?level=6');
  await page.waitForTimeout(600);
  state = await page.evaluate(() => window.__bonsai.state());
  check('deep link level=6, par 8 budget 12',
    state.tree === 6 && state.par === 8 && state.budget === 12,
    JSON.stringify(state));
  check('tree VI seed chips name season + roots signs', await page.evaluate(() => {
    const t = document.getElementById('rule-chips').innerText;
    return t.includes('Low sun behind the crown — sign only') &&
      t.includes('Roots grip the pot rim — sign only') &&
      t.includes('Copper wire — sealed until tree VII');
  }));
  await game.shot(path.join(shots, 'tree6.png'));
  for (const pad of [1, 4, 5, 8, 7, 6, 7, 8]) {
    await page.evaluate((i) => window.__bonsai.trimPad(i), pad);
    await page.waitForTimeout(220);
  }
  state = await page.evaluate(() => window.__bonsai.state());
  check('tree VI won at par rank S',
    state.status === 'won' && state.rank === 'S' && state.cuts === 8,
    JSON.stringify(state));
  await page.waitForTimeout(1100);
  await game.shot(path.join(shots, 'tree6-win.png'));

  // Tree IV: wire sign chip, hover note names pad + key.
  await page.evaluate(() => window.__bonsai.startLevel(4));
  await page.waitForTimeout(600);
  state = await page.evaluate(() => window.__bonsai.state());
  check('tree IV par 6 budget 10', state.par === 6 && state.budget === 10);
  check('tree IV wire sign chip + key in hover note', await page.evaluate(() =>
    document.getElementById('rule-chips').innerText.includes('wakes in VII') &&
    document.getElementById('hover-note').textContent.includes('Pad 1')));
  await game.shot(path.join(shots, 'tree4.png'));

  // Tree XII (climax): all three signs named, solver line
  // 0,0,2,2,3,1,8,7,6,7,8 wins at par 11 rank S.
  await game.goto('?level=12');
  await page.waitForTimeout(600);
  state = await page.evaluate(() => window.__bonsai.state());
  check('deep link level=12, par 11 budget 15',
    state.tree === 12 && state.par === 11 && state.budget === 15,
    JSON.stringify(state));
  check('tree XII all three sign chips, sign only', await page.evaluate(() => {
    const t = document.getElementById('rule-chips').innerText;
    return (t.match(/sign only/g) || []).length === 3 &&
      !t.includes('sealed until');
  }));
  await game.shot(path.join(shots, 'tree12.png'));
  for (const pad of [0, 0, 2, 2, 3, 1, 8, 7, 6, 7, 8]) {
    await page.evaluate((i) => window.__bonsai.trimPad(i), pad);
    await page.waitForTimeout(200);
  }
  state = await page.evaluate(() => window.__bonsai.state());
  check('tree XII won at par rank S',
    state.status === 'won' && state.rank === 'S' && state.cuts === 11,
    JSON.stringify(state));
  await page.waitForTimeout(1100);
  await game.shot(path.join(shots, 'tree12-win.png'));

  // Tree VII: wire sign chip on the crown join.
  await page.evaluate(() => window.__bonsai.startLevel(7));
  await page.waitForTimeout(600);
  state = await page.evaluate(() => window.__bonsai.state());
  check('tree VII par 6 budget 10, 8 pads',
    state.par === 6 && state.budget === 10 && state.densities.length === 8);
  check('tree VII wire sign chip', await page.evaluate(() =>
    document.getElementById('rule-chips').innerText
      .includes('Copper rings on the crown join — sign only')));
  await game.shot(path.join(shots, 'tree7.png'));

  // Pause + mute keys.
  await page.keyboard.press('p');
  await page.waitForTimeout(250);
  check('P rests the shears', await page.evaluate(() => window.__bonsai.mode()) === 'paused');
  await page.keyboard.press('p');
  await page.waitForTimeout(200);
  check('P resumes', await page.evaluate(() => window.__bonsai.mode()) === 'playing');

  // Portrait + wide sweeps.
  await page.setViewportSize({ width: 760, height: 1100 });
  await page.waitForTimeout(650);
  await game.shot(path.join(shots, 'portrait.png'));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.__bonsai.menu());
  await page.waitForTimeout(750);
  await game.shot(path.join(shots, 'wide.png'));

  check('no page errors', game.errors.length === 0, game.errors.join(' | '));
} finally {
  await game.close();
}
process.exit(summary() ? 1 : 0);
