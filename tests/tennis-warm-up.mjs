import { launch, wait } from './browser.mjs';
const a = await launch('tennis-warm-up', { storage: { 'tennis.leftHanded': '0' } }),
  { touch, phone, tv, check, screenshot, tap, swipe, phoneState } = a;
const W = () =>
  tv.evaluate(() => ({
    warm: __debug.activeGame?._debug.game.warm,
    st: __debug.activeGame?._debug.game.state,
    stored: localStorage.getItem('tennis.learned'),
  }));
const ready = async () => {
  for (let i = 0; i < 30 && !(await tv.evaluate(() => !!__debug.activeGame?._debug)); i++) await wait(300);
  await wait(400);
};
await touch.tap(196, 350);
await wait(3000);
await ready();
await screenshot('menu');
const k = await phone.evaluate(() =>
  [...document.querySelectorAll('.buttons button')]
    .filter((b) => b.offsetParent)
    .map((b) => [b.textContent, b.scrollWidth <= b.clientWidth]),
);
check('warm-up button in the menu', k.some((x) => x[0] === 'Einschlagen') && k.every((x) => x[1]), k);
await tap('.start');
await wait(2600);
let g = await W();
check('first time ever: warm-up', g.warm === 0, g);
await tv.evaluate(() => {
  const G = __debug.activeGame._debug.game;
  G.state = 'play';
});
await tv.evaluate(() =>
  localStorage.setItem('tennis.learned', JSON.stringify({ a: 0.0166, b: 0.0166, vh: -5, rh: 5 })),
);
// Stored before the warmedUp flag existed: counts as warmed up. Reload, so that closing the game does not overwrite it.
await tv.reload();
await wait(1500);
await phone.reload();
await wait(1500);
await touch.tap(196, 350);
await wait(3000);
await ready();
await tap('.start');
await wait(2600);
g = await W();
check('later: no warm-up', g.warm === 10, g);
const o = await phone.evaluate(() => document.querySelector('.inlet')?.offsetParent === null);
check('button gone during the match', o, o);
await tv.evaluate(() => {
  localStorage.setItem(
    'tennis.learned',
    JSON.stringify({ a: 0.0166, b: 0.0166, vh: -5, rh: 5, warmedUp: true, learned: 90 }),
  );
});
await tv.reload();
await wait(1500);
await phone.reload();
await wait(1500);
await touch.tap(196, 350);
await wait(3000);
await ready();
await tap('.inlet');
await wait(2600);
g = await W();
const L = await tv.evaluate(() => __debug.activeGame._debug.learned);
check('button: warm-up on request', g.warm === 0, g);
check('timing from last time', L === 90, L);
await a.finish();
