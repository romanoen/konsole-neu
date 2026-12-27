// Serving has to be easy: every swing brings the ball over, no matter when it comes. Only raising the arm is no swing.
import { launch, wait } from './browser.mjs';
const a = await launch('tennis-easy-serve', {
  storage: {
    'tennis.leftHanded': '0',
    'tennis.learned': JSON.stringify({ warmedUp: true, learned: 214 }),
    'tennis.menu': JSON.stringify({ venue: 'stadium', mode: '1-1', skill: 'normal', matchLength: 2, v: 2 }),
  },
});
const { touch, phone, tv, check, tap } = a;
await touch.tap(196, 350);
await wait(3500);
for (let i = 0; i < 20 && !(await tv.evaluate(() => !!__debug.activeGame)); i++) await wait(400);
await wait(300);
const DOWN = [Math.SQRT1_2, 0, 0, Math.SQRT1_2];
await phone.evaluate((q) => {
  window.__q = q;
  setInterval(() => __debug.phoneApi.sendToTv({ type: 'pose', q: window.__q }), 40);
}, DOWN);
await tap('.start');

const OVERHEAD = { type: 'smash', kind: 'above', power: 0.5, angle: -40, ccw: null, heading: 0 };
const ARM_UP = { type: 'lob', kind: 'below', power: 0.5, angle: 60, ccw: null, heading: 0 };
/** Waits for the ball in the hand, swings `at` seconds next to the highest point (null: while it is in the hand) */
async function serve(at, shape, raise = at !== null) {
  const debug = () => __debug.activeGame._debug.game;
  await tv.waitForFunction(() => __debug.activeGame._debug.game.shot?.type === 'holding', { timeout: 15000 });
  await wait(500);
  const start = Date.now();
  if (raise) await phone.evaluate(() => (window.__q = [0, 0, 0, 1]));
  const result = await tv.evaluate(
    (at, shape) =>
      new Promise((resolve) => {
        const { game: g, onSwing, onShape } = __debug.activeGame._debug;
        const id = (window.__id = (window.__id || 5000) + 1);
        let swung = false,
          tossed = false;
        const timer = setInterval(() => {
          const s = g.shot;
          if (!s) return;
          if (!swung && (at === null ? s.type === 'holding' : s.type === 'toss' && g.T >= s.tHit + at)) {
            swung = true;
            onSwing(id);
            onShape(id, shape);
          }
          if (s.type === 'toss') tossed = true;
          else if (tossed) {
            clearInterval(timer);
            resolve({
              shot: s.type,
              fault: s.fault ?? null,
              rocket: !!s.hot,
              target: s.type === 'holding' ? 0 : s.bounce.x,
            });
          }
        }, 8);
      }),
    at,
    shape,
  );
  await phone.evaluate((q) => (window.__q = q), DOWN);
  return { ...result, seconds: (Date.now() - start) / 1000 };
}
let mine = true;
const nextPoint = () =>
  tv.evaluate(
    (mine) => {
      const p = __debug.activeGame._debug;
      p.game.state = 'play';
      p.game.shot = null;
      p.endPoint(mine, '');
    },
    (mine = !mine),
  );

for (const [what, at, rocket] of [
  ['one swing with the ball still in the hand', null, false],
  ['far too early', -0.6, false],
  ['hit on the green ring', 0, true],
  ['hit when the TV shows the ball at the top', 0.21, true],
  ['far too late', 0.38, false],
]) {
  const r = await serve(at, OVERHEAD);
  check(`${what}: lands in the box`, r.shot === 'serveBy' && r.fault === null, r);
  check(`${what}: ${rocket ? 'rocket' : 'normal serve'}`, r.rocket === rocket, r);
  if (at === null) check('it goes quickly', r.seconds < 2.2, r.seconds);
  await nextPoint();
}
const up = await serve(-0.85, ARM_UP);
check('only raising the arm: the ball comes back to the hand', up.shot === 'holding', up);
await a.finish();
