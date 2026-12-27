// Doubles without a teammate: you play both figures, one at the net and one at the baseline.
import { launch, wait } from './browser.mjs';
const a = await launch('tennis-doubles', {
  storage: {
    'tennis.leftHanded': '0',
    'tennis.learned': JSON.stringify({ warmedUp: true, learned: 90 }),
    'tennis.menu': JSON.stringify({ venue: 'stadium', mode: '2-2', skill: 'normal', matchLength: 2, v: 2 }),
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

// Your timing decides who takes the ball: 'net' swings when it passes the front figure, 'back' lets it through.
// `late`: watches the ball on a TV that shows everything that much later.
await tv.evaluate(() => {
  const d = __debug.activeGame._debug,
    { game: g } = d;
  window.__plan = { who: 'back', late: 0, power: 0.6 };
  window.__log = [];
  let id = 1000,
    mine = null,
    seen = null,
    entry = null;
  const swing = (power, type = 'drive') => {
    id++;
    d.onSwing(id);
    d.onShape(id, { type, power, aim: 0, ccw: true, heading: 0, angle: 0 });
  };
  let lastHit = g.hit;
  setInterval(() => {
    const s = g.shot,
      plan = window.__plan;
    if (g.hit !== lastHit) {
      lastHit = g.hit;
      if (g.hit?.who?.player === 'self' && !g.hit.toss && entry) entry.by = g.hit.who.front ? 'net' : 'back';
    }
    if (!s || g.state !== 'play' || s.type === 'holding' || d.receiver(s).player !== 'self') return;
    if (s !== seen) {
      seen = s;
      entry =
        s.type === 'toss' || s.serveBy ? null : { ...plan, offered: !!s.early, fault: s.fault, ace: !!s.ace, by: '' };
      if (entry && !s.fault && !s.ace) window.__log.push(entry);
    }
    if (s === mine) return;
    const atNet = plan.who === 'net' && s.early;
    if (g.T < (atNet ? s.early.t : s.tHit) + plan.late) return;
    mine = s;
    if (entry) {
      entry.offered = !!s.early;
      entry.forced = !s.early && !!d.receiver(s).front; // short or high: only the front figure gets there
    }
    swing(plan.power);
  }, 4);
});
const collect = async (plan, seconds, picture) => {
  await tv.evaluate((plan) => {
    window.__plan = plan;
    window.__log = [];
  }, plan);
  for (let i = 0; i < seconds * 10; i++) {
    await wait(100);
    if (
      picture &&
      (await tv.evaluate(() => __debug.activeGame._debug.hit?.who.front && __debug.activeGame._debug.game.shot.dir < 0))
    ) {
      await screenshot(picture);
      picture = '';
    }
  }
  const log = await tv.evaluate(() => window.__log.slice(0, -1));
  const n = (f) => log.filter(f).length;
  const r = {
    balls: log.length,
    offered: n((e) => e.offered),
    net: n((e) => e.by === 'net'),
    back: n((e) => e.by === 'back'),
    missed: n((e) => !e.by),
    forced: n((e) => e.forced),
  };
  console.log(JSON.stringify(plan), JSON.stringify(r));
  return r;
};
await wait(7000);
const early = await collect({ who: 'net', late: 0, power: 0.6 }, 17, 'net');
check(
  'swung early: the figure at the net hits',
  early.offered > 0 && early.net === early.offered + early.forced,
  early,
);
const back = await collect({ who: 'back', late: 0, power: 0.6 }, 12, 'back');
check('let it pass: the one at the back hits', back.net === back.forced && back.back > 0 && !back.missed, back);
const slow = await collect({ who: 'net', late: 0.21, power: 0.6 }, 17);
check('late because of the TV: still hits, at the net as well', slow.net > 0 && slow.missed <= 1, slow);
const all = [early, back, slow], // each one alone has too few balls to judge that
  sum = (key) => all.reduce((n, r) => n + r[key], 0);
check('many balls can be taken at the net', sum('offered') + sum('forced') >= sum('balls') * 0.4, all);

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
