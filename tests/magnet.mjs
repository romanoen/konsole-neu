import { launch, wait, URL_BASE } from './browser.mjs';
const a = await launch('magnet'),
  { touch, phone, tv, phoneState, tvState, check, screenshot } = a;
// The hand moves from card 0 to card 3 and then stays trembling in the gap between two cards
const r = await tv.evaluate(() => {
  const F = __debug.cards
    .map((q) => ({ id: q.id, x: q.x, y: q.y, b: __debug.CARD * q.s, h: __debug.CARD * q.s * 0.5625 }))
    .filter((f) => f.x > 0 && f.x < __debug.W)
    .sort((a, b) => a.x - b.x);
  __debug.magnetOffUntil = 0;
  const m = new __debug.Magnet(),
    A = F[0],
    Z = F[3],
    dt = 1 / 60;
  let goalAt = 0,
    rawAt = 0,
    jump = 0,
    before = null;
  for (let i = 0; i <= 30; i++) {
    const k = i / 30,
      e = k * k * (3 - 2 * k),
      x = A.x + (Z.x - A.x) * e,
      [mx] = m.pull(x, A.y, F, dt);
    if (!goalAt && m.f === Z.id) goalAt = i;
    if (!rawAt && Math.abs(x - Z.x) < Z.b / 2) rawAt = i;
    if (before !== null) jump = Math.max(jump, Math.abs(mx - before));
    before = mx;
  }
  let n = 0,
    empty = 0,
    f = m.f,
    pull = 0;
  const g = (F[2].x + F[2].b / 2 + F[3].x - F[3].b / 2) / 2;
  for (let i = 0; i < 180; i++) {
    const x = g + Math.sin(i * 1.7) * __debug.W * 0.003,
      [mx] = m.pull(x, A.y, F, dt);
    if (!m.f) empty++;
    if (m.f !== f) {
      n++;
      f = m.f;
    }
    pull = mx - x;
  }
  return {
    earlyMs: Math.round(((rawAt - goalAt) * 1000) / 60),
    flickers: n,
    empty,
    pullPx: Math.round(pull),
    jump: Math.round(jump),
    gap: Math.round(F[3].x - F[3].b / 2 - F[2].x - F[2].b / 2),
  };
});
console.log(JSON.stringify(r));
check('the magnet guesses the target early', r.earlyMs >= 50, r);
check('clear and calm in the gap', r.empty === 0 && r.flickers <= 1, r);
check('does not jump', r.jump < 90, r);
// Guest page: pause sign
const g = await a.browser.newPage();
await g.goto(`${URL_BASE}guest.html`);
await wait(300);
const q = await g.evaluate(() => {
  const e = document.getElementById('halted'),
    r = [];
  __debug.receive({ topic: 'halted', isOn: true });
  r.push(e.hidden);
  __debug.receive({ topic: 'halted', isOn: false });
  r.push(e.hidden);
  __debug.receive({ topic: 'halted', isOn: true });
  __debug.receive({ topic: 'goHome' });
  r.push(e.hidden);
  return r.join();
});
check('guests see the pause', q === 'false,true,true', q);
await a.finish();
