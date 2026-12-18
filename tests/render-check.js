// The Kitewright's Roost v0.5.0 — headless render check: menu over the
// live rooftop scene, denial names itself, solver line wins Roost 1
// through public inputs (pads + keys), alternating spam loses Roost 2,
// pause/settings/how screens, sealed chips answer by name, M4 systems
// live on roosts 7-12 (thermal chip lit, twine anchor spends, gust
// countdown shows), size sweep
// screenshots, no console errors. Run: node tests/render-check.js
import { launchGame, makeChecker } from './browser-harness.js';
import { LEVELS, solve } from '../physics.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');
const { check, summary } = makeChecker('render-check');
const game = await launchGame({ width: 1280, height: 720 });
const { page } = game;
const waitIdle = () => page.waitForFunction(
  () => window.__kitewright && !window.__kitewright.animating(), null, { timeout: 15000 });
const jsClick = (sel) => page.evaluate((q) => document.querySelector(q).click(), sel);

try {
  await game.goto();
  check('menu renders', await page.locator('#screen-menu.open').count() === 1);
  check('title is The Kitewright\'s Roost',
    (await page.locator('#screen-menu h1').innerText()).includes('Kitewright'));
  check('hook reports v0.5.0', await page.evaluate(() => window.__kitewright.version) === '0.5.0');
  check('twelve roost cards', await page.locator('.level-card').count() === 12);
  check('three district headings', await page.locator('#level-cards .district-label').count() === 3);
  check('canvas present', await page.locator('#canvas-wrap canvas').count() === 1);
  await page.waitForTimeout(600);
  await game.shot(path.join(SHOTS, 'menu-1280x720.png'));

  await jsClick('#btn-how');
  check('how screen opens', await page.locator('#screen-how.open').count() === 1);
  await jsClick('#btn-how-back');
  await jsClick('#btn-settings');
  check('settings screen opens', await page.locator('#screen-settings.open').count() === 1);
  check('accessibility toggles present',
    await page.locator('#set-shake').count() === 1
    && await page.locator('#set-flash').count() === 1
    && await page.locator('#set-volume').count() === 1);
  await jsClick('#btn-settings-back');

  await jsClick('#btn-play');
  await page.waitForTimeout(500);
  check('play screen: HUD + pads visible',
    await page.locator('#hud:not(.hidden)').count() === 1
    && await page.locator('#pads:not(.hidden)').count() === 1);
  check('roost 1 loaded', await page.evaluate(() => window.__kitewright.level()) === 1);
  check('six brass pads', await page.locator('.pad').count() === 6);
  await jsClick('#chip-thermal');
  await page.waitForTimeout(200);
  check('sealed thermal chip answers by name',
    /Thermals — sealed/.test(await page.locator('#toast-text').innerText()));
  check('projected score shown', (await page.locator('#hud-score').innerText()).startsWith('~'));
  await game.shot(path.join(SHOTS, 'gameplay-1280x720.png'));

  // M5 motion sequence: anticipation -> flight -> settle, with the
  // pennant trail behind the kite (visual evidence, three frames).
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(90);
  await game.shot(path.join(SHOTS, 'motion-1-1280x720.png'));
  await page.waitForTimeout(110);
  await game.shot(path.join(SHOTS, 'motion-2-1280x720.png'));
  await waitIdle(); await page.waitForTimeout(250);
  await game.shot(path.join(SHOTS, 'motion-3-1280x720.png'));
  check('motion step landed exactly one move',
    await page.evaluate(() => window.__kitewright.state().moves) === 1);
  await page.keyboard.press('r');
  await page.waitForTimeout(400);

  // Denial: step west off the roofs; named and free.
  await page.keyboard.press('ArrowLeft');
  await waitIdle(); await page.waitForTimeout(150);
  await page.keyboard.press('ArrowLeft');
  await waitIdle(); await page.waitForTimeout(150);
  const movesBefore = await page.evaluate(() => window.__kitewright.state().moves);
  await page.keyboard.press('ArrowLeft');
  const denial = await page.evaluate(() => ({
    moves: window.__kitewright.state().moves,
    text: document.querySelector('#toast-text').textContent,
    cls: document.querySelector('#toast').className,
  }));
  check('roof-edge denial named in toast, free',
    denial.moves === movesBefore && /Roof edge/.test(denial.text), JSON.stringify(denial));
  check('denial toast carries denial kind', denial.cls.includes('toast-denial'), denial.cls);
  await game.shot(path.join(SHOTS, 'denial-1280x720.png'));

  // Restage, solver line wins via pads + keys + Space climb.
  await page.keyboard.press('r');
  await page.waitForTimeout(400);
  const line = solve(LEVELS[0]);
  const keyFor = { N: 'ArrowUp', E: 'ArrowRight', S: 'ArrowDown', W: 'ArrowLeft', up: 'Space', down: 'Shift', anchor: 'f' };
  for (let i = 0; i < line.length; i++) {
    if (i % 2 === 0) await jsClick('#pad-' + line[i].toLowerCase());
    else await page.keyboard.press(keyFor[line[i]]);
    await waitIdle(); await page.waitForTimeout(110);
  }
  const end = await page.evaluate(() => window.__kitewright.state());
  check('solver line wins roost 1 at par in browser',
    end.status === 'won' && end.moves === LEVELS[0].par, `${end.status} in ${end.moves}`);
  await page.waitForTimeout(1600);
  check('complete screen opens with rank S',
    await page.locator('#screen-complete.open').count() === 1
    && (await page.locator('#complete-rank').innerText()) === 'S');
  await game.shot(path.join(SHOTS, 'complete-1280x720.png'));

  // Roost 2: alternating spam loses; gameover opens; retry + pause + WASD + mute.
  await jsClick('#btn-next');
  await page.waitForTimeout(500);
  check('roost 2 loaded', await page.evaluate(() => window.__kitewright.level()) === 2);
  await game.shot(path.join(SHOTS, 'roost2-1280x720.png'));
  for (let i = 0; i < LEVELS[1].budget + 2; i++) {
    const st = await page.evaluate(() => window.__kitewright.state());
    if (st.status !== 'playing') break;
    await page.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowRight');
    await waitIdle(); await page.waitForTimeout(50);
  }
  check('alternating spam loses roost 2',
    await page.evaluate(() => window.__kitewright.state().status) === 'lost');
  await page.waitForTimeout(1600);
  check('gameover screen opens', await page.locator('#screen-gameover.open').count() === 1);
  await jsClick('#btn-retry');
  await page.waitForTimeout(400);
  await page.keyboard.press('p');
  check('pause opens on P', await page.locator('#screen-pause.open').count() === 1);
  await page.keyboard.press('p');
  await page.waitForTimeout(200);
  await page.keyboard.press('d');
  await waitIdle();
  check('WASD steps the kite', await page.evaluate(() => window.__kitewright.state().moves) === 1);
  await page.keyboard.press('m');
  await page.waitForTimeout(150);
  check('M mutes', /Sound off/.test(await page.locator('#toast-text').innerText()));
  await page.keyboard.press('m');

  // Deep link to roost 3 (height stage).
  await game.goto('?level=3&unlock=1');
  await page.waitForTimeout(600);
  check('deep link loads roost 3', await page.evaluate(() => window.__kitewright.level()) === 3);
  await game.shot(path.join(SHOTS, 'roost3-1280x720.png'));

  // Roosts 4-11 deep links render (districts 2-3 included).
  for (const n of [4, 5, 6, 7, 9, 10, 11]) {
    await game.goto(`?level=${n}&unlock=1`);
    await page.waitForTimeout(600);
    check(`deep link loads roost ${n}`, await page.evaluate(() => window.__kitewright.level()) === n);
    await game.shot(path.join(SHOTS, `roost${n}-1280x720.png`));
  }
  // M4 systems: roost 7 thermal chip lit; roost 9 anchor + gust HUD.
  await game.goto('?level=7&unlock=1');
  await page.waitForTimeout(600);
  check('roost 7 thermal chip live, twine/gust sealed',
    await page.locator('#chip-thermal.chip-live').count() === 1
    && await page.locator('#chip-twine.chip-live').count() === 0
    && await page.locator('#btn-anchor.hidden').count() === 1);
  await jsClick('#chip-thermal');
  await page.waitForTimeout(200);
  check('live thermal chip explains itself',
    /Thermals live/.test(await page.locator('#toast-text').innerText()));
  await game.goto('?level=9&unlock=1');
  await page.waitForTimeout(600);
  check('roost 9 all chips live, gust countdown + twine in HUD',
    await page.locator('.chip-live').count() === 3
    && /Gust ↑ in 5/.test(await page.locator('#hud-gust').innerText())
    && /Twine \d+/.test(await page.locator('#hud-twine').innerText()));
  await game.shot(path.join(SHOTS, 'roost9-1280x720.png'));
  const twineBefore = await page.evaluate(() => window.__kitewright.state().twine);
  await page.keyboard.press('f');
  await waitIdle(); await page.waitForTimeout(150);
  const anchored = await page.evaluate(() => window.__kitewright.state());
  check('F anchors for 2 twine, free',
    anchored.anchored === true && anchored.twine === twineBefore - 2 && anchored.moves === 0,
    JSON.stringify(anchored));
  await jsClick('#btn-extra');
  await waitIdle(); await page.waitForTimeout(150);
  const extra = await page.evaluate(() => window.__kitewright.state());
  check('extra-move button buys budget for 3 twine',
    extra.extraMoves === 1 && extra.twine === twineBefore - 5, JSON.stringify(extra));

  // Roost 12 (hardest): solver line wins live through public inputs.
  await game.goto('?level=12&unlock=1');
  await page.waitForTimeout(600);
  check('deep link loads roost 12', await page.evaluate(() => window.__kitewright.level()) === 12);
  await game.shot(path.join(SHOTS, 'roost12-1280x720.png'));
  const line12 = solve(LEVELS[11]);
  for (const a of line12) {
    await page.keyboard.press(keyFor[a]);
    await waitIdle(); await page.waitForTimeout(60);
  }
  const end12 = await page.evaluate(() => window.__kitewright.state());
  check('solver line wins roost 12 at par in browser',
    end12.status === 'won' && end12.moves === LEVELS[11].par, `${end12.status} in ${end12.moves}`);
  await page.waitForTimeout(1600);
  check('roost 12 complete screen, stage card hidden, single menu button',
    await page.locator('#screen-complete.open').count() === 1
    && await page.locator('#stagecard.hidden').count() === 1
    && await page.evaluate(() => document.querySelector('#btn-complete-menu').style.display) === 'none');
  await game.shot(path.join(SHOTS, 'complete12-1280x720.png'));

  check('no console errors', game.errors.length === 0, game.errors.join(' | '));
} finally {
  await game.close();
}

// Size sweep: menu + active play at ultrawide and portrait.
for (const [w, h, label] of [[2560, 1080, '2560x1080'], [1080, 2340, '1080x2340']]) {
  const g2 = await launchGame({ width: w, height: h });
  try {
    await g2.goto();
    await g2.page.waitForTimeout(700);
    await g2.shot(path.join(SHOTS, `menu-${label}.png`));
    await g2.goto('?level=2&unlock=1');
    await g2.page.waitForTimeout(700);
    await g2.shot(path.join(SHOTS, `gameplay-${label}.png`));
    check(`size sweep ${label}: no console errors`, g2.errors.length === 0, g2.errors.join(' | '));
  } finally { await g2.close(); }
}
process.exit(summary() > 0 ? 1 : 0);
