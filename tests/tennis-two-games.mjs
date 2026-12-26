import { launch, wait } from './browser.mjs';
const a = await launch('tennis-two-games', { storage: { 'tennis.leftHanded': '0' } }),
  { touch, phone, tv, check, screenshot, tap } = a;
await tv.evaluate(() => localStorage.setItem('tennis.menu', JSON.stringify({ matchLength: 2 })));
await phone.evaluate(() => {
  window.__z = [];
  new BroadcastChannel('console').addEventListener('message', (e) => {
    const m = e.data;
    if (m.topic === 'soundKit' && m.name === 'game' && m.value.name === 'announce') window.__z.push(m.value.a[0]);
  });
});
await touch.tap(196, 350);
await wait(3500);
for (let i = 0; i < 20 && !(await tv.evaluate(() => !!__debug.activeGame)); i++) await wait(400);
await wait(300);
await tap('.start');
await wait(2500);
await tv.evaluate(() => {
  __debug.activeGame._debug.game.warm = 99;
});
for (const x of [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1]) {
  await tv.evaluate((x) => {
    const p = __debug.activeGame._debug;
    p.game.state = 'play';
    p.game.shot = null;
    p.endPoint(!!x, 'Aus!');
  }, x);
  await wait(1300);
}
const z = await phone.evaluate(() => window.__z);
check(
  'two games: announcements',
  z.join() === '0-15,0-30,0-40,games-0-1,15-0,30-0,40-0,games-1-1,15-0,30-0,40-0' ||
    z.join() === '0-15,0-30,0-40,games-0-1,0-15,0-30,0-40,games-1-1',
  z,
);
await a.finish();
