import { launch, wait } from './browser.mjs';
const a = await launch('swipe-home', { storage: { 'tennis.leftHanded': '0' } }),
  { touch, tv, phoneState, check, screenshot, swipe, tap } = a;
await touch.tap(196, 350);
await wait(3500);
for (let i = 0; i < 20 && !(await tv.evaluate(() => !!__debug.activeGame)); i++) await wait(400);
await tap('.start');
await wait(2500);
await screenshot('match');
const goHome = async (n, ...z) => {
  await swipe(...z);
  await wait(900);
  let l = await phoneState();
  check(n, l.open < 0.1, l);
  await swipe(196, 560, 196, 440, 160);
  await wait(1200);
  l = await phoneState();
  check('  and a short swipe up: back in the game', l.open === 1, l);
  await wait(3200);
};
await goHome('short pull down from far below', 196, 560, 196, 680, 160);
await goHome('slow pull down in the middle', 196, 420, 196, 550, 450);
await goHome('flick of 90 points', 300, 590, 300, 680, 90);
await swipe(120, 500, 260, 525, 150);
await wait(500);
let l = await phoneState();
check('a sideways swipe does nothing', l.open === 1, l);
await a.finish();
