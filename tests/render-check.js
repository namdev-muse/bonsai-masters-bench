// The Bonsai Master's Bench v0.1.0 — headless render check.
// Captures menu / tree I / mid-shape / win / fail / tree III /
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
  check('hook version 0.1.0', version === '0.1.0', version);
  check('menu mode at boot', await page.evaluate(() => window.__bonsai.mode()) === 'menu');
  const menuText = await page.evaluate(() => document.getElementById('menu').innerText);
  check('menu title', menuText.includes('Bonsai'));
  check('menu lists tree I open', menuText.includes('First Shears'));
  check('menu lists tree III open', menuText.includes('The Whole Silhouette'));
  check('menu has 3 open + 9 sealed entries', await page.evaluate(() =>
    document.querySelectorAll('#tree-list .tree-entry').length === 12 &&
    document.querySelectorAll('#tree-list .tree-entry.sealed').length === 9));
  check('menu sealed system chips',
    menuText.includes('Copper wire — sealed until tree VII') &&
    menuText.includes('Turning season — sealed until tree VIII') &&
    menuText.includes('Shallow roots — sealed until tree IX'));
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
