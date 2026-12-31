// The Bonsai Master's Bench v1.0.0 — headless render check.
// Captures menu / tree I / mid-shape / win / fail / tree III / VI /
// VII / IX / XII / portrait / wide and asserts version, menu
// entries, live system chips, settings, sparse denial, keyboard
// focus, the solver-line win at par rank S, greedy fail on tree
// II, wire bend, season turning, roots denial + repot, the deep
// link, and no page errors.
import path from 'node:path';
import { launchGame, makeChecker, GAME_DIR } from './browser-harness.js';

const shots = path.join(GAME_DIR, 'docs', 'screenshots');
const { check, summary } = makeChecker('render-check');
const game = await launchGame({ width: 1600, height: 900 });
const { page } = game;
try {
  await game.goto('');
  const version = await page.evaluate(() => window.__bonsai.version);
  check('hook version 1.0.0', version === '1.0.0', version);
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
  check('menu system wake chips',
    menuText.includes('Copper wire — wakes in tree VII') &&
    menuText.includes('Turning season — wakes in tree VIII') &&
    menuText.includes('Shallow roots — wakes in tree IX'));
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

  // Tree XII (climax): all three systems live, solver line
  // W4 T1 W5 T0 T0 T2 R T2 T1 T8 T8 T7 wins at par 10 rank S.
  await game.goto('?level=12');
  await page.waitForTimeout(600);
  state = await page.evaluate(() => window.__bonsai.state());
  check('deep link level=12, par 10 budget 14, roots health 2',
    state.tree === 12 && state.par === 10 && state.budget === 14 &&
    state.rootHealth === 2 && state.bendsLeft === 2 && state.seasonIn === 5,
    JSON.stringify(state));
  check('tree XII live system chips owned by each system', await page.evaluate(() => {
    const t = document.getElementById('rule-chips').innerText;
    return t.includes('Copper wire — bend the West fork join (B)') &&
      t.includes('Turning season — Apex grows in 5 cuts') &&
      t.includes('Shallow roots') && t.includes('repot (R)');
  }));
  await game.shot(path.join(shots, 'tree12.png'));
  for (const act of ['W4', 'T1', 'W5', 'T0', 'T0', 'T2', 'R', 'T2', 'T1', 'T8', 'T8', 'T7']) {
    await page.evaluate((a) => {
      if (a === 'R') return window.__bonsai.repot();
      if (a[0] === 'W') return window.__bonsai.wirePad(Number(a[1]));
      return window.__bonsai.trimPad(Number(a[1]));
    }, act);
    await page.waitForTimeout(200);
  }
  state = await page.evaluate(() => window.__bonsai.state());
  check('tree XII won at par rank S with bends + repot',
    state.status === 'won' && state.rank === 'S' && state.cuts === 10 &&
    state.bendsUsed === 2 && state.repots === 1,
    JSON.stringify(state));
  await page.waitForTimeout(1100);
  await game.shot(path.join(shots, 'tree12-win.png'));

  // Tree VII: wire live — bend by keyboard (B then number key),
  // solver line T3 W6 T0 T3 T6 T3 T1 wins at par 6.
  await page.evaluate(() => window.__bonsai.startLevel(7));
  await page.waitForTimeout(600);
  state = await page.evaluate(() => window.__bonsai.state());
  check('tree VII par 6 budget 10, 8 pads, two bends',
    state.par === 6 && state.budget === 10 && state.densities.length === 8 &&
    state.bendsLeft === 2 && state.wirePartner === 4);
  check('tree VII live wire chip, season/roots sealed chips', await page.evaluate(() => {
    const t = document.getElementById('rule-chips').innerText;
    return t.includes('Copper wire — bend the West crown join (B)') &&
      t.includes('Turning season — sealed until tree VIII') &&
      t.includes('Shallow roots — sealed until tree IX');
  }));
  await game.shot(path.join(shots, 'tree7.png'));
  await page.evaluate(() => window.__bonsai.trimPad(3));
  await page.waitForTimeout(250);
  await page.keyboard.press('b');
  await page.waitForTimeout(200);
  check('B arms wire mode', await page.evaluate(() =>
    window.__bonsai.state().wireMode === true));
  await page.keyboard.press('7'); // bend join to pad 7 (north crown)
  await page.waitForTimeout(300);
  state = await page.evaluate(() => window.__bonsai.state());
  check('keyboard bend moved the join, no cut spent',
    state.wirePartner === 6 && state.bendsLeft === 1 && state.cuts === 1 &&
    state.edges.some(([a, b]) => a === 3 && b === 6),
    JSON.stringify(state));
  check('bend named in readout', await page.evaluate(() =>
    document.getElementById('readout').textContent.includes('copper wire bends')));
  await game.shot(path.join(shots, 'tree7-wire.png'));
  for (const pad of [0, 3, 6, 3, 1]) {
    await page.evaluate((i) => window.__bonsai.trimPad(i), pad);
    await page.waitForTimeout(200);
  }
  state = await page.evaluate(() => window.__bonsai.state());
  check('tree VII won at par rank S',
    state.status === 'won' && state.rank === 'S' && state.cuts === 6,
    JSON.stringify(state));

  // Tree VIII: season turns on the 5th cut and is named.
  await page.evaluate(() => window.__bonsai.startLevel(8));
  await page.waitForTimeout(500);
  const seasonEv = await page.evaluate(() => {
    window.__bonsai.wirePad(5);
    const evs = [];
    for (const pad of [5, 5, 6, 6, 4]) evs.push(window.__bonsai.trimPad(pad));
    return evs.map((e) => e.season);
  });
  check('season event only on 5th cut, apex fed/absorbed named',
    seasonEv.slice(0, 4).every((e) => e === null) && !!seasonEv[4] &&
    [...seasonEv[4].fed, ...seasonEv[4].absorbed].includes(8),
    JSON.stringify(seasonEv));
  check('season turning named in readout', await page.evaluate(() =>
    document.getElementById('readout').textContent.includes('season turns')));

  // Tree IX: roots strain, denial at zero, repot by R key.
  await page.evaluate(() => window.__bonsai.startLevel(9));
  await page.waitForTimeout(500);
  state = await page.evaluate(() => window.__bonsai.state());
  check('tree IX roots health 3, repot button shown',
    state.rootHealth === 3 && await page.evaluate(() =>
      !document.getElementById('repot-btn').classList.contains('hidden')));
  await game.shot(path.join(shots, 'tree9.png'));
  const rootsEv = await page.evaluate(() => {
    // solver line W7 T2 T1 T3 drains roots to 0, then R repots
    window.__bonsai.wirePad(7);
    const evs = [2, 1, 3].map((p) => window.__bonsai.trimPad(p));
    return evs.map((e) => ({ stress: e.rootStress, health: e.rootHealth }));
  });
  check('ideal trims strain roots to zero',
    rootsEv.every((e) => e.stress) && rootsEv[2].health === 0,
    JSON.stringify(rootsEv));
  await page.keyboard.press('r');
  await page.waitForTimeout(300);
  state = await page.evaluate(() => window.__bonsai.state());
  check('R repots: health restored, cut spent',
    state.rootHealth === 3 && state.cuts === 4 && state.repots === 1,
    JSON.stringify(state));
  check('repot named in readout', await page.evaluate(() =>
    document.getElementById('readout').textContent.includes('Fresh clay')));

  // Pause + mute keys.
  await page.keyboard.press('p');
  await page.waitForTimeout(250);
  check('P rests the shears', await page.evaluate(() => window.__bonsai.mode()) === 'paused');
  await page.keyboard.press('p');
  await page.waitForTimeout(200);
  check('P resumes', await page.evaluate(() => window.__bonsai.mode()) === 'playing');

  // M5: Shift+R guard — one press arms, never resets; second confirms.
  await page.evaluate(() => window.__bonsai.startLevel(12));
  await page.waitForTimeout(600);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(700);
  await game.shot(path.join(shots, 'tree12-1280.png'));
  await page.evaluate(() => window.__bonsai.trimPad(0));
  await page.waitForTimeout(120);
  await game.shot(path.join(shots, 'motion-1-trim.png'));
  await page.waitForTimeout(350);
  await game.shot(path.join(shots, 'motion-2-feed.png'));
  await page.waitForTimeout(700);
  await game.shot(path.join(shots, 'motion-3-settle.png'));
  check('trim floaters named in motion sequence', await page.evaluate(() =>
    document.getElementById('readout').textContent.includes('thins')));
  const fps = await page.evaluate(() => new Promise((resolve) => {
    let frames = 0; const t0 = performance.now();
    const tick = () => {
      frames++;
      if (performance.now() - t0 < 2500) requestAnimationFrame(tick);
      else resolve(frames);
    };
    requestAnimationFrame(tick);
  }));
  check('render loop alive (fps evidence, swiftshader)', fps >= 3, 'frames=' + fps);
  console.log('  fps evidence: ' + fps + ' frames in 2.5s at 1280x720 (swiftshader)');
  await page.keyboard.press('Shift+R');
  await page.waitForTimeout(250);
  state = await page.evaluate(() => window.__bonsai.state());
  check('single Shift+R arms only, run intact', state.cuts === 1 &&
    await page.evaluate(() =>
      document.getElementById('readout').textContent.includes('again to confirm')),
    JSON.stringify(state));
  await page.keyboard.press('Shift+R');
  await page.waitForTimeout(400);
  state = await page.evaluate(() => window.__bonsai.state());
  check('second Shift+R begins anew', state.cuts === 0 && state.tree === 12,
    JSON.stringify(state));
  check('root chip names health of max', await page.evaluate(() =>
    document.getElementById('rule-chips').innerText.includes('health 2 of 6')));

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
