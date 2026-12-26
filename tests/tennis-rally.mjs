import { launch, wait } from './browser.mjs';
const a = await launch('tennis-rally', { storage: { 'tennis.leftHanded': '0' } }),
  { touch, phone, tv, check, tap } = a;
await touch.tap(196, 350);
await wait(3500);
for (let i = 0; i < 20 && !(await tv.evaluate(() => !!__debug.activeGame)); i++) await wait(400);
await wait(300);
await phone.evaluate(() => {
  window.__q = [0, 0, 0, 1];
  setInterval(() => __debug.phoneApi.sendToTv({ type: 'pose', q: window.__q }), 40);
});
await tap('.start');
await tv.evaluate(() => {
  let id = 1000,
    lastShot = null;
  window.__n = 0;
  setInterval(() => {
    const p = __debug.activeGame._debug,
      g = p.game,
      s = g.shot;
    if (!s || s === lastShot || g.state !== 'play' || s.type === 'holding') return;
    const e = p.receiver(s);
    if (!e || e.player !== 'self' || g.T < s.tHit - 0.03) return;
    lastShot = s;
    id++;
    window.__n++;
    p.onSwing(id);
    p.onShape(id, {
      type: 'drive',
      power: 0.6,
      aim: 0,
      ccw: true,
      heading: 0,
      art: s.type === 'toss' ? 'above' : 'page',
    });
  }, 8);
});
const swings = () => tv.evaluate(() => window.__n);
for (let i = 0; i < 90 && (await swings()) < 3; i++) await wait(250);
check('the rally is running', (await swings()) >= 3, await swings());
const state = () =>
  tv.evaluate(() => ({
    warm: __debug.activeGame._debug.game.warm,
    warmedUp: JSON.parse(localStorage.getItem('tennis.learned') || '{}').warmedUp,
  }));
for (let i = 0; i < 60 && !(await state()).warmedUp; i++) await wait(500);
check('remembered after the warm-up', (await state()).warmedUp === true, await state());
await a.finish();
