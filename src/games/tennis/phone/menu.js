// The menu on the phone: settings, seats, and the ball that is flicked to the TV to start.
import { t } from '@console/i18n';
import { api } from '@console/game';
import { $, center } from './ui.js';
import { button, calib, closeQuestion } from './index.js';
import { startPlay } from './guest-role.js';
import { state } from './state.js';

/* Menu: everything you can set is a button here. You see it, tap it, done. The TV only shows what is selected (tv/menu.js). */
const area = $('.menu');
const buttons = {};
export const headsOf = {};
export const images = new Map();
let onItsWay = false,
  last = 0;
for (const [key, values] of [
  [
    'venue',
    [
      ['stadium', t('venues.stadium')],
      ['beach', t('venues.beach')],
    ],
  ],
  [
    'mode',
    [
      ['1-1', t('modes.1-1')],
      ['2-2', t('modes.2-2')],
    ],
  ],
  [
    'skill',
    [
      ['relaxed', t('skills.relaxed')],
      ['normal', t('skills.normal')],
      ['proLevel', t('skills.proLevel')],
    ],
  ],
  [
    'matchLength',
    [
      [1, t('lengths.1')],
      [2, t('lengths.2')],
    ],
  ],
]) {
  const r = document.createElement('div');
  $('.plant').append(r);
  buttons[key] = values.map(([value, text]) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.value = value;
    b.onclick = () => {
      api.haptics('strong', 0.7);
      api.sendToTv({ type: 'choice', [key]: value });
    };
    r.append(b);
    return b;
  });
}
// Faces: a tap brings the next player, dragging onto another face swaps the two
for (const k of ['self', 'n1', 'against', 'f0', 'f1']) {
  if (k === 'against') {
    const b = document.createElement('b');
    b.textContent = t('versus');
    $('.serve').append(b);
    continue;
  }
  const e = (headsOf[k] = document.createElement('button'));
  e.dataset.finger = '';
  e.className = 'head' + (k[0] === 'f' ? ' redSide' : '') + (k === 'self' ? ' fixed' : '');
  e.innerHTML =
    '<i></i><svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14h15l-4.500-4.500M25 20H10l4.500 4.500"/></svg><span></span>';
  $('.serve').append(e);
  if (k === 'self') continue;
  let g = null;
  const target = (x, y) =>
    Object.entries(headsOf).find(([q, f]) => {
      if (q === k || q === 'self' || f.hidden) return false;
      const r = f.getBoundingClientRect();
      return x > r.left && x < r.right && y > r.top - 20 && y < r.bottom + 20;
    })?.[0];
  e.addEventListener('pointerdown', (p) => {
    if (g) return;
    g = { id: p.pointerId, x: p.clientX, y: p.clientY, dragging: false, serve: null };
    try {
      e.setPointerCapture(p.pointerId);
    } catch {}
  });
  e.addEventListener('pointermove', (p) => {
    if (g?.id !== p.pointerId) return;
    const dx = p.clientX - g.x,
      dy = p.clientY - g.y;
    if (!g.dragging) {
      if (Math.hypot(dx, dy) < 12) return;
      g.dragging = true;
      e.classList.add('dragging');
      api.haptics('strong');
    }
    e.firstChild.style.transform = `translate(${dx}px, ${dy}px) scale(1.1)`;
    const z = target(p.clientX, p.clientY) || null;
    if (z !== g.serve) {
      if (g.serve) headsOf[g.serve].classList.remove('target');
      if (z) {
        headsOf[z].classList.add('target');
        api.haptics('slice');
      }
      g.serve = z;
    }
  });
  const kickOff = (p) => {
      if (g?.id !== p.pointerId) return;
      const q = g;
      g = null;
      e.classList.remove('dragging');
      if (q.serve) headsOf[q.serve].classList.remove('target');
      const previous = e.firstChild.style.transform;
      e.firstChild.style.transform = '';
      if (p.type !== 'pointerup') return;
      if (q.dragging && q.serve) {
        api.haptics('detent');
        return api.sendToTv({ type: 'choice', swap: [k, q.serve] });
      }
      if (q.dragging)
        return void e.firstChild.animate([{ transform: previous }, { transform: 'none' }], {
          duration: 300,
          easing: 'cubic-bezier(.25, 1.25, .4, 1)',
        });
      goOn();
    },
    goOn = () => {
      api.haptics('strong', 0.7);
      api.sendToTv({ type: 'choice', goOn: k });
    };
  e.addEventListener('pointerup', kickOff);
  e.addEventListener('pointercancel', kickOff);
  e.addEventListener('keydown', (p) => {
    if (p.key === 'Enter') goOn();
  });
}
export const paint = (e) => {
  const u = images.get(e.id2) || '';
  if (e.picture !== u) {
    e.picture = u;
    e.firstChild.style.backgroundImage = u && `url(${u})`;
  }
};
export function renderMenu(m) {
  const h = area.querySelector('h1');
  h.textContent = m.headline || t('title');
  h.classList.toggle('lang', h.textContent.length > 11);
  $('.start span').textContent = m.headline ? t('menu.rematch') : t('menu.play');
  for (const [key, l] of Object.entries(buttons))
    for (const b of l) {
      const on = String(b.value) === String(m[key]);
      b.classList.toggle('isOn', on);
      b.setAttribute('aria-pressed', on);
    }
  buttons.skill[0].parentNode.hidden = !m.computer;
  for (const [k, e] of Object.entries(headsOf)) {
    const p = m.seats[k];
    e.hidden = !p;
    if (!p) continue;
    if (e.id2 && e.id2 !== p.id)
      e.firstChild.animate([{ transform: 'scale(.7)' }, { transform: 'none' }], {
        duration: 260,
        easing: 'cubic-bezier(.2, 1.5, .4, 1)',
      });
    e.id2 = p.id;
    e.lastChild.textContent = k === 'self' ? t('you') : p.name;
    e.setAttribute('aria-label', k === 'self' ? t('you') : t('menu.swap', { name: p.name }));
    paint(e);
  }
}
export const side = (menu) => {
  api.allowDarkScreen?.(false);
  state.inMenu = menu;
  area.hidden = !menu;
  center.hidden = menu;
  button();
  $('.soundTarget').hidden = menu || !api.playPhoneSound;
  const k = document.querySelector('#playing .recenterButton');
  if (k) k.hidden = menu;
  api.setInMenu?.(menu);
  if (!api.guest) api.setMotion?.(menu ? 'none' : 'raw');
}; // nobody needs motion data in the menu
export function showMenu() {
  clearTimeout(state.starting);
  if (calib) return;
  closeQuestion();
  side(true);
  ballReady();
}
/* "Play" throws the ball to the TV. You can also flick it up yourself: it follows the finger and flies on at its speed. */
const playButton = $('.start'),
  ball = $('.tossBall');
let grasp = null;
const placeBall = (y) => {
  ball.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${(y * 0.5).toFixed(0)}deg)`;
};
playButton.addEventListener('pointerdown', (e) => {
  if (onItsWay || grasp) return;
  grasp = { id: e.pointerId, x: e.clientX, y: e.clientY, gone: [[e.timeStamp, e.clientY]], dragging: false, dy: 0 };
  try {
    playButton.setPointerCapture(e.pointerId);
  } catch {}
  ball.getAnimations().forEach((a) => a.cancel());
});
playButton.addEventListener('pointermove', (e) => {
  if (grasp?.id !== e.pointerId) return;
  const g = grasp,
    dy = e.clientY - g.y;
  g.gone.push([e.timeStamp, e.clientY]);
  while (g.gone.length > 2 && e.timeStamp - g.gone[0][0] > 80) g.gone.shift();
  if (!g.dragging) {
    if (dy > -14) return;
    g.dragging = true;
    g.y0 = dy;
    api.haptics('jolt', 0.5);
  }
  g.dy = Math.min(0, dy - g.y0);
  placeBall(g.dy);
  if (e.timeStamp - last > 30) {
    last = e.timeStamp;
    api.sendToTv({ type: 'tug', k: Math.min(1, Math.max(0.01, -g.dy / 420)) });
  }
});
const releaseBall = (e) => {
  if (grasp?.id !== e.pointerId) return;
  const g = grasp;
  grasp = null;
  const good = e.type === 'pointerup';
  if (!g.dragging) {
    const r = playButton.getBoundingClientRect();
    if (good && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top - 10 && e.clientY < r.bottom + 10)
      sendBall(0, -1.5);
    return;
  }
  const [t0, y0] = g.gone[0],
    v = (e.clientY - y0) / Math.max(8, e.timeStamp - t0);
  if (good && g.dy < -24 && (v < -0.3 || (g.dy < -140 && v < 0.15))) return sendBall(g.dy, v); // px per ms, negative is up
  api.sendToTv({ type: 'tug', k: 0 });
  const previous = ball.style.transform;
  ball.style.transform = '';
  ball.animate([{ transform: previous }, { transform: 'none' }], {
    duration: 420,
    easing: 'cubic-bezier(.2, 1.5, .4, 1)',
  });
};
playButton.addEventListener('pointerup', releaseBall);
playButton.addEventListener('pointercancel', releaseBall);
playButton.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendBall(0, -1.5);
});
$('.inlet').onclick = () => {
  if (onItsWay || grasp) return;
  state.extra = true;
  sendBall(0, -1.5);
}; // a few balls without points first, then the match
function sendBall(startAt, v) {
  if (onItsWay || !state.inMenu || grasp) return;
  onItsWay = true;
  const target = -(ball.getBoundingClientRect().bottom - startAt + 40),
    duration = Math.min(300, Math.max(110, (startAt - target) / Math.max(1.6, -v)));
  api.haptics('strong');
  ball.animate(
    [
      { transform: `translate3d(0, ${startAt}px, 0) rotate(${startAt * 0.5}deg)` },
      { transform: `translate3d(0, ${target}px, 0) rotate(${target * 0.7}deg)` },
    ],
    { duration: duration, easing: 'cubic-bezier(.3, .3, .8, .8)', fill: 'forwards' },
  );
  // Only when it has left the phone at the top does it enter the TV at the bottom
  clearTimeout(state.starting);
  state.starting = setTimeout(startPlay, duration);
}
const ballReady = () => {
  if (!onItsWay) return;
  onItsWay = false;
  ball.getAnimations().forEach((a) => a.cancel());
  ball.style.transform = '';
  ball.animate(
    [
      { transform: 'scale(.3)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 320, easing: 'cubic-bezier(.2, 1.4, .4, 1)' },
  );
};
