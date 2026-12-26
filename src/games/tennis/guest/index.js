// Tennis for friends in the browser: there is no motion sensor, so the finger swings.
// You swipe to where the ball should go on the TV. Speed is power.
import { t } from '@console/i18n';
import { stage, api } from '@console/game';
const QUALITY = {
  perfect: t('quality.perfect'),
  smashHit: t('quality.smashHit'),
  power: t('quality.powerGuest'),
  good: t('quality.good'),
  barely: t('quality.barely'),
  poor: t('quality.poor'),
  frameHit: t('quality.frameHit'),
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  hum = (m) => {
    try {
      navigator.vibrate?.(m);
    } catch {}
  };

stage.innerHTML = `<style>
    #panel .wipe { position: relative; flex: 1; min-height: 0; border-radius: 34px; border: 3px solid var(--tint); background: #ffffff14; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 20px; text-align: center; overflow: hidden; }
    #panel .wipe.onTurn { background: var(--tint); color: var(--navy); } #panel .wipe h2 { margin: 0; font: italic 900 46px/1.05 var(--sport); } #panel .wipe p { min-height: 2.7em; font-size: 19px; } #panel .wipe * { pointer-events: none; } #panel canvas { position: absolute; inset: 0; width: 100%; height: 100%; }</style>
    <div class="wipe"><canvas></canvas><h2></h2><p></p></div>`;
const f = stage.querySelector('.wipe'),
  title = f.querySelector('h2'),
  text = f.querySelector('p'),
  cv = f.querySelector('canvas'),
  g = cv.getContext('2d');
let path = [],
  id = 0,
  open = null,
  timer = 0,
  trail = [],
  painting = 0,
  gone = false;
const say = (a, b = '') => {
  title.textContent = a;
  text.textContent = b;
};
const paint = () => {
  const d = Math.min(3, devicePixelRatio || 1),
    t = performance.now();
  if (cv.width !== Math.round(cv.clientWidth * d)) {
    cv.width = Math.round(cv.clientWidth * d);
    cv.height = Math.round(cv.clientHeight * d);
  }
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, cv.clientWidth, cv.clientHeight);
  trail = trail.filter((p) => t - p.t < 220);
  g.lineCap = 'round';
  g.strokeStyle = '#fff';
  for (let i = 1; i < trail.length; i++)
    if (!trail[i].isNew) {
      const k = 1 - (t - trail[i].t) / 220;
      g.globalAlpha = k;
      g.lineWidth = 18 * k;
      g.beginPath();
      g.moveTo(trail[i - 1].x, trail[i - 1].y);
      g.lineTo(trail[i].x, trail[i].y);
      g.stroke();
    }
  painting = trail.length && !gone ? requestAnimationFrame(paint) : 0;
};
// The shot counts the moment the finger darts off. Direction and power follow shortly after.
function form() {
  clearTimeout(timer);
  if (!open) return;
  const o = open;
  open = null;
  const z = path[path.length - 1],
    dx = z.x - o.x,
    dy = o.y - z.y,
    w = Math.atan2(dx, Math.abs(dy)) * 57.3,
    power = clamp((o.v - 0.9) / 5, 0.12, 1);
  api.sendToTv({
    type: 'shape',
    id: o.id,
    shape: {
      type: dy < -Math.abs(dx) ? (power < 0.3 ? 'stopShot' : 'slice') : Math.abs(w) > 60 ? 'drive' : 'topspin',
      power,
      aim: clamp(w / 60, -1, 1),
      wrist: false,
    },
  });
}
function finger(e, isNew) {
  e.preventDefault();
  const q = e.touches[0];
  if (!q) return;
  const r = f.getBoundingClientRect(),
    t = performance.now(),
    p = { x: q.clientX - r.left, y: q.clientY - r.top, t, isNew };
  if (isNew) {
    form();
    path = [];
  }
  path.push(p);
  trail.push(p);
  if (!painting) paint();
  while (path.length > 2 && t - path[0].t > 90) path.shift();
  const a = path[0],
    distance = Math.hypot(p.x - a.x, p.y - a.y) / f.clientWidth,
    v = distance / Math.max(0.012, (t - a.t) / 1000); // widths per second
  if (open) open.v = Math.max(open.v, v);
  else if (!finger.shut && distance > 0.07 && v > 0.9) {
    open = { id: ++id, x: a.x, y: a.y, v };
    finger.shut = true;
    api.sendToTv({ type: 'swing', id });
    timer = setTimeout(form, 90);
  }
}
const on = (e) => {
    finger.shut = false;
    finger(e, true);
  },
  pull = (e) => finger(e, false),
  start = () => form();
// On the whole page, so a swipe that starts just beside the area counts as well
const eavesdropper = [
  ['touchstart', on],
  ['touchmove', pull],
  ['touchend', start],
  ['touchcancel', start],
];
for (const [kind, act] of eavesdropper) document.addEventListener(kind, act, { passive: false });
say(t('title'), t('guest.moment'));

export default {
  onMessage(m) {
    if (m.type === 'role') {
      f.classList.remove('onTurn');
      const withOthers = m.withComputer
        ? t('guest.withComputer')
        : m.partner
          ? t('guest.withPartner', { name: m.partner })
          : '';
      if (!m.joined) say(t('guest.watch'), m.menu ? t('guest.noSeat') : t('guest.nextMatch'));
      else if (m.menu) say(m.near ? t('guest.front') : t('guest.back'), withOthers + t('guest.soon'));
      else say(t('guest.getReady'), withOthers + t('guest.swipe'));
    }
    if (m.type === 'onTurn') {
      f.classList.add('onTurn');
      say(t('guest.yourBall'), t('guest.swipeGreen'));
      hum(12);
    }
    if (m.type === 'hit') {
      f.classList.remove('onTurn');
      say(QUALITY[m.hitQuality], m.dull ? (m.earlyAt ? t('bitEarly') : t('bitLate')) : '');
      hum(
        {
          perfect: [30, 15, 60],
          smashHit: [60, 20, 90],
          power: [60, 20, 90],
          good: 45,
          barely: 22,
          poor: [12, 20, 12, 20, 12],
          frameHit: [8, 25, 8],
        }[m.hitQuality] || 20,
      );
    }
    if (m.type === 'toss') {
      f.classList.add('onTurn');
      say(m.attempt === 2 ? t('score.secondServe') : t('call.yourServe'), t('guest.swipeTop'));
      hum(12);
    }
    if (m.type === 'miss') {
      f.classList.remove('onTurn');
      say(m.label);
    }
    if (m.type === 'outcome') {
      f.classList.remove('onTurn');
      say(m.victory ? t('play.won') : t('play.lost'), m.victory ? '' : t('menu.rematchQuestion'));
      hum(m.victory ? [40, 40, 40, 40, 120] : 60);
    }
  },
  dispose() {
    gone = true;
    for (const [kind, act] of eavesdropper) document.removeEventListener(kind, act);
    clearTimeout(timer);
    cancelAnimationFrame(painting);
    stage.innerHTML = '';
  },
};
