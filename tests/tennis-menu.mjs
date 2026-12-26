import { launch, wait } from './browser.mjs';
const a = await launch('tennis-menu', { storage: { 'tennis.leftHanded': '0' } }),
  { touch, phone, tv, phoneState, check, screenshot, swipe, tap } = a;
const M = () =>
  tv.evaluate(() => {
    const p = __debug.activeGame?._debug;
    if (!p) return {};
    return {
      open: p.menu.open,
      intro: !!p.intro,
      mode: p.setup.mode,
      level: p.setup.skill,
      length: p.setup.matchLength,
      players: p.everyone.map((x) => x.nickname).join(),
    };
  });
const tapText = (x) =>
  phone
    .evaluate((x) => {
      const b = [...document.querySelectorAll('.menu button')].find((b) => b.textContent.includes(x) && b.offsetParent);
      const r = b.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, x)
    .then((p) => touch.tap(...p))
    .then(() => wait(450));
await touch.tap(196, 350);
await wait(3500);
for (let i = 0; i < 20 && (await M()).open === undefined; i++) await wait(400);
await wait(300);
await tapText('Schwer');
let m = await M();
check('tapping a level changes it and ends the intro', m.level === 'proLevel' && !m.intro, m);
await wait(1800);
await screenshot('one');
await tapText('2 gegen 2');
await tapText('Zwei Siege');
m = await M();
check('doubles, two games', m.mode === '2-2' && m.length === 2, m);
await wait(900);
await screenshot('two');
let v = m.players;
await tap('.head:nth-of-type(3)');
await wait(500);
m = await M();
check('tapping a face brings the next opponent', m.players !== v && m.players.split(',')[0] === v.split(',')[0], [
  v,
  m.players,
]);
v = m.players;
const r = await phone.evaluate(() =>
  [...document.querySelectorAll('.head')].map((e) => {
    const r = e.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 3];
  }),
);
await swipe(...r[1], ...r[3], 300);
await wait(700);
m = await M();
const A = v.split(','),
  B = m.players.split(',');
check('dragging swaps two', A[1] === B[3] && A[3] === B[1], [v, m.players]);
let l = await phoneState();
check('dragging a face does not go home', l.open === 1, l);
v = m.players;
await tap('.head:nth-of-type(1)');
await wait(300);
m = await M();
check('you stay you', m.players === v, m);
const o = await phone.evaluate(() => {
  const u = [...document.querySelectorAll('.menu h1,.menu .serve,.menu .plant,.menu .start,.buttons,.homeHint')].map(
    (e) => e.getBoundingClientRect(),
  );
  return {
    overflows: u.some((r) => r.bottom > innerHeight + 1),
    pause: getComputedStyle(document.querySelector('.bar')).display,
    listening: __debug.listening,
  };
});
check('fits the phone, no pause in the menu, sensor off', !o.overflows && o.pause === 'none' && !o.listening, o);
await phone.setViewport({ width: 375, height: 667, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await wait(500);
await screenshot('small');
const k = await phone.evaluate(() => {
  const s = document.querySelector('.plant').getBoundingClientRect(),
    q = document.querySelector('.serve').getBoundingClientRect(),
    z = document.querySelector('.start').getBoundingClientRect(),
    n = document.querySelector('.buttons').getBoundingClientRect();
  return [q.bottom <= s.top + 1, s.bottom <= z.top + 1, z.bottom <= n.top + 1, n.bottom <= innerHeight];
});
check('also fits a small iPhone', k.every(Boolean), k);
await phone.setViewport({ width: 393, height: 852, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await wait(400);
await tapText('Spielen');
await wait(1800);
m = await M();
check('play starts', m.open === false, m);
await a.finish();
