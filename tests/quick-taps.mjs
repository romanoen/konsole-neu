import { launch, wait } from './browser.mjs';
const a = await launch('quick-taps'),
  { touch, phone, tv, check, screenshot } = a;
await touch.touchStart(196, 350);
await wait(1200);
await touch.touchEnd();
const r = await tv.evaluate(
  () =>
    new Promise((ok) => {
      const t0 = performance.now();
      let n = 0;
      const f = () => {
        n++;
        if (!__debug.peeking || performance.now() - t0 > 4000)
          return ok({
            ms: Math.round(performance.now() - t0),
            frames: n,
            visibility: getComputedStyle(document.getElementById('figure')).visibility,
          });
        requestAnimationFrame(f);
      };
      f();
    }),
);
console.log(JSON.stringify(r));
await wait(300);
check(
  'the figure is really gone afterwards',
  await tv.evaluate(
    () => !__debug.peeking && getComputedStyle(document.getElementById('figure')).visibility === 'hidden',
  ),
  r,
);
// hold and let go several times quickly, then tap
for (let i = 0; i < 4; i++) {
  await touch.touchStart(196, 350);
  await wait(330);
  await touch.touchEnd();
  await wait(60);
}
await wait(900);
let l = await a.phoneState();
check('quick holding starts nothing, no cursor left behind', !l.gameId && !l.cursorOn && !l.listening, l);
await touch.tap(196, 350);
await wait(150);
await touch.tap(196, 350);
await wait(1800);
l = await a.phoneState();
check('a double tap starts exactly once', l.gameId === 'tennis' && l.open === 1, l);
await a.finish();
