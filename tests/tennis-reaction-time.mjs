// With a slow TV, every ball that can be reached still has to leave enough time to react.
import { launch, wait } from './browser.mjs';
const DELAY = 0.214, // seconds, measured over AirPlay
  REACTION = 0.66; // proLevel in shot.js
const a = await launch('tennis-reaction-time', {
  storage: {
    'tennis.leftHanded': '0',
    'tennis.learned': JSON.stringify({ warmedUp: true, learned: DELAY * 1000 }),
    'tennis.menu': JSON.stringify({ venue: 'stadium', mode: '1-1', skill: 'proLevel', matchLength: 2 }),
  },
});
const { touch, phone, tv, check, tap } = a;
await touch.tap(196, 350);
await wait(3500);
for (let i = 0; i < 20 && !(await tv.evaluate(() => !!__debug.activeGame)); i++) await wait(400);
await wait(300);
await phone.evaluate(() => setInterval(() => __debug.phoneApi.sendToTv({ type: 'pose', q: [0, 0, 0, 1] }), 40));
await tap('.start');
await tv.evaluate((delay) => {
  let id = 1000,
    lastShot = null,
    lastHit = null;
  window.__times = [];
  setInterval(() => {
    const p = __debug.activeGame._debug,
      g = p.game,
      s = g.shot;
    if (!s || g.state !== 'play' || s.type === 'holding') return;
    const e = p.receiver(s);
    if (!e || e.player !== 'self') return;
    if (s !== lastShot) {
      lastShot = s;
      if (s.type !== 'toss' && !s.fault && !s.ace && !s.roller) {
        const real = (s.t1 + s.t2) / (1.25 * (1 + Math.min(0.25, g.rally * 0.025)));
        window.__times.push([s.type, real - Math.min(p.learned / 1000, 0.22), g.rally]);
        if (g.rally < 9) g.rally = 9; // the later the rally, the faster everything gets
      }
    }
    if (s === lastHit || g.T < s.tHit - 0.03) return;
    lastHit = s;
    id++;
    p.onSwing(id);
    p.onShape(id, {
      type: 'drive',
      power: 0.7,
      aim: 0,
      ccw: true,
      heading: 0,
      art: s.type === 'toss' ? 'above' : 'page',
    });
  }, 8);
}, DELAY);
const times = () => tv.evaluate(() => window.__times);
for (let i = 0; i < 160 && (await times()).length < 12; i++) await wait(250);
const all = await times(),
  tooShort = all.filter(([type, seconds]) => seconds < REACTION * 0.88 - 0.01);
check('enough balls came back', all.length >= 8, all.length);
check('every ball leaves time to react', !tooShort.length, tooShort);
await a.finish();
