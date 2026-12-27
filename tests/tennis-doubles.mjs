// Doubles without a teammate: you play both figures, one at the net and one at the baseline.
import { launch, wait } from './browser.mjs';
const a = await launch('tennis-doubles', {
  storage: {
    'tennis.leftHanded': '0',
    'tennis.learned': JSON.stringify({ warmedUp: true, learned: 90 }),
    'tennis.menu': JSON.stringify({ venue: 'stadium', mode: '2-2', skill: 'normal', matchLength: 2 }),
  },
});
const { touch, phone, tv, check, screenshot, tap } = a;
await touch.tap(196, 350);
await wait(3500);
for (let i = 0; i < 20 && !(await tv.evaluate(() => !!__debug.activeGame)); i++) await wait(400);
await wait(300);
await phone.evaluate(() => setInterval(() => __debug.phoneApi.sendToTv({ type: 'pose', q: [0, 0, 0, 1] }), 40));
await tap('.start');
await wait(1000);
const teams = await tv.evaluate(() =>
  __debug.activeGame._debug.everyone.map((p) => [p.near, p.player, !!p.second, !!p.front].join()),
);
check('both figures in front belong to you', teams.filter((x) => x.startsWith('true,self')).length === 2, teams);
check('one of them is the second one', teams.filter((x) => x.startsWith('true,self,true')).length === 1, teams);

await tv.evaluate(() => {
  const d = __debug.activeGame._debug;
  window.__log = { hits: { front: 0, back: 0 }, foe: { front: 0, back: 0 }, missed: 0, spots: [], vibrations: 0 };
  let id = 1000,
    mine = null,
    seen = null;
  const { game: g } = d;
  setInterval(() => {
    const s = g.shot;
    if (!s || g.state !== 'play' || s.type === 'holding') return;
    const p = d.receiver(s),
      L = window.__log;
    if (s !== seen) {
      seen = s;
      const [front, back] = [true, false].map((x) => d.everyone.find((q) => q.near && !!q.front === x));
      if (g.rally > 1) L.spots.push([+front.g.position.z.toFixed(1), +back.g.position.z.toFixed(1)]);
      if (s.dir < 0 && s.type !== 'toss' && !s.fault) L.foe[p.front ? 'front' : 'back']++;
    }
    if (s === mine || p.player !== 'self' || s.ace || g.T < s.tHit - 0.03) return;
    mine = s;
    if (s.type !== 'toss') L.hits[p.front ? 'front' : 'back']++;
    id++;
    d.onSwing(id);
    d.onShape(id, { type: 'drive', power: id % 3 ? 0.6 : 0.3, aim: 0, ccw: true, heading: 0, angle: 0 });
  }, 8);
});
const log = () => tv.evaluate(() => window.__log);
for (let i = 0; i < 45 && !((await log()).hits.front >= 2 && (await log()).hits.back >= 5); i++) {
  await wait(1000);
  if (i === 18) await screenshot('rally');
}
const L = await log();
console.log(JSON.stringify({ hits: L.hits, foe: L.foe, spots: L.spots.slice(0, 8) }));
check('the figure at the net gets balls as well', L.hits.front >= 1, L.hits);
check('most balls go to the back', L.hits.back > L.hits.front, L.hits);
check(
  'one at the net, one at the back',
  L.spots.every(([f, b]) => f < b),
  L.spots,
);

// Another TV: its own delay, and the old one comes back
const learned = () => tv.evaluate(() => Math.round(__debug.activeGame._debug.learning.get('self').learned));
const use = (name) => tv.evaluate((name) => window.receive({ topic: 'tvName', name }), name);
const teach = (ms) =>
  tv.evaluate((ms) => Object.assign(__debug.activeGame._debug.learning.get('self'), { learned: ms, since: 5 }), ms);
await tv.evaluate(() => (__debug.activeGame._debug.game.state = 'wait'));
await use('Living room');
await teach(214);
await use('Mac');
check('an unknown TV starts with the last value', (await learned()) === 214, await learned());
await teach(20);
await use('Living room');
check('the delay of the first TV is back', (await learned()) === 214, await learned());
await use('Mac');
check('and so is the one of the second', (await learned()) === 20, await learned());
await a.finish();
