import { launch, wait } from './browser.mjs';
const a = await launch('tennis-serve', { storage: { 'tennis.leftHanded': '0' } }),
  { touch, phone, tv, check, screenshot, tap } = a;
const G = () =>
  tv.evaluate(() => {
    const p = __debug.activeGame._debug,
      g = p.game;
    return {
      st: g.state,
      shot: g.shot?.type,
      who: g.shot?.who?.player || (g.shot?.who ? 'cpu' : null),
      warm: g.warm,
      next: Math.round(g.next - performance.now()),
      call: document.getElementById('call').innerText.replace(/\s+/g, ' '),
      server: g.serve?.p?.player,
      first: g.firstOne,
      dirY: p.poses.get('self')?.dir?.y,
    };
  });
await touch.tap(196, 350);
await wait(3500);
for (let i = 0; i < 20 && !(await tv.evaluate(() => !!__debug.activeGame)); i++) await wait(400);
await wait(300);
await phone.evaluate(() => {
  const s = Math.SQRT1_2;
  window.__q = [s, 0, 0, s];
  setInterval(() => __debug.phoneApi.sendToTv({ type: 'pose', q: window.__q }), 40);
});
const t0 = Date.now();
await tap('.start');
let g;
for (let i = 0; i < 100; i++) {
  g = await G();
  if (g.st === 'play') break;
  await wait(150);
}
const seconds = (Date.now() - t0) / 1000;
console.log('from the tap to the ball in the hand', seconds.toFixed(1), 's');
check('the player serves first', g.shot === 'holding' && g.who === 'self' && g.server === 'self', g);
check('plenty of time before', seconds > 8.5, seconds);
await wait(1200);
await screenshot('in-hand');
await tv.evaluate(() => {
  window.__s = [];
  setInterval(() => {
    const x = __debug.activeGame?._debug?.game?.shot?.type;
    if (x !== window.__s.at(-1)) window.__s.push(x);
  }, 20);
});
await wait(6000);
g = await G();
const s1 = await tv.evaluate(() => window.__s.join());
check('the ball waits while the phone is down', s1 === 'holding', { s1, g });
await phone.evaluate(() => {
  window.__q = [0, 0, 0, 1];
});
await wait(1200);
await screenshot('raised');
const s2 = await tv.evaluate(() => window.__s.join());
check('phone up: the ball flies up', s2.includes('toss'), s2);
await a.finish();
