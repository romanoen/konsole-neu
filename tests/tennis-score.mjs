import { launch, wait } from './browser.mjs';
const mode = process.env.MODE || '2-2', // MODE=1-1 for singles
  me = mode === '1-1' ? 'Du' : 'Dein Team';
const a = await launch('tennis-score', {
    storage: { 'tennis.leftHanded': '0', 'tennis.menu': JSON.stringify({ mode, v: 2 }) },
  }),
  { touch, phone, tv, check, screenshot, tap } = a;
await phone.evaluate(() => {
  window.__calls = [];
  window.__sounds = [];
  const st = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...x) {
    window.__sounds.push(+(this.buffer?.duration || 0).toFixed(2));
    return st.apply(this, x);
  };
  new BroadcastChannel('console').addEventListener('message', (e) => {
    const m = e.data;
    if (m.topic === 'soundKit' && m.name === 'game' && m.value.name === 'announce') window.__calls.push(m.value.a[0]);
  });
});
await touch.tap(196, 350);
await wait(3500);
for (let i = 0; i < 20 && !(await tv.evaluate(() => !!__debug.activeGame)); i++) await wait(400);
await wait(300);
await tap('.start');
await wait(700);
await tv.evaluate(() => {
  window.__t0 = performance.now();
});
for (let i = 0; i < 30 && (await tv.evaluate(() => __debug.activeGame._debug.game.state)) !== 'pause'; i++)
  await wait(150);
const n = await tv.evaluate(() => Math.round(__debug.activeGame._debug.game.next - performance.now()));
check('the first ball waits', n > 4300, n);
await wait(900);
await screenshot('ready');
await tv.evaluate(() => {
  __debug.activeGame._debug.game.warm = 99;
});
const P = (who, txt = 'Aus!') =>
  tv.evaluate(
    (who, txt) => {
      __debug.activeGame._debug.game.state = 'play';
      __debug.activeGame._debug.game.shot = null;
      __debug.activeGame._debug.endPoint(who, txt);
    },
    who,
    txt,
  );
const G = () =>
  tv.evaluate(() => ({
    k: document.getElementById('large').className,
    t: document.getElementById('large').innerText.replace(/\s+/g, ' ').trim(),
  }));
const points = [1, 0, 1, 0, 0, 1, 1, 1],
  wanted = [
    `15 ${me} : 0`,
    `15 ${me} : 15`,
    `30 ${me} : 15`,
    `30 ${me} : 30`,
    `30 ${me} : 40`,
    'Einstand',
    mode === '1-1' ? 'Vorteil für dich' : 'Vorteil Dein Team',
    'Spiel gewonnen!',
  ],
  seen = [];
for (let i = 0; i < points.length; i++) {
  await P(!!points[i]);
  await wait(1150);
  const g = await G();
  seen.push(g.t);
  if ([0, 5, 6, 7].includes(i)) await screenshot('p' + i);
  await wait(100);
}
check(
  'the big score is right',
  seen.every((x, i) => x.startsWith(wanted[i])),
  seen,
);
const z = await phone.evaluate(() => window.__calls);
console.log(z.join(' | '));
check('says only scores', z.join() === '15-0,15-15,30-15,30-30,30-40,deuce,advantage', z);
await wait(2500);
const g = await G();
check('the score disappears again', !g.k.includes('isOn'), g);
const sounds = await phone.evaluate(() => window.__sounds);
const lengths = [1.28, 1.39, 1.48, 1.13, 1.15, 1.09];
check(
  'every recording is played',
  lengths.every((x) => sounds.some((y) => Math.abs(y - x) < 0.06)),
  sounds,
);
await a.finish();
