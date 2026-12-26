import { t, translatePage } from '@console/i18n';
import GAMES from '@console/games';
import '../../shared/storage-migration.js';
import { $, app, clamp, code, loadScript, recall, remember } from './bridge.js';
import { config, feel, showFigure, vibrate } from './character.js';
import { goHome, showAll, showWait } from './pages.js';
import { connect, emit, ws } from './connection.js';
import { finger, onResize, surface } from './surface.js';
import { state } from './state.js';

translatePage();
export function receive(m) {
  if (m.topic === 'welcome') {
    state.joined = true;
    state.tint = m.tint;
    document.documentElement.style.setProperty('--tint', state.tint);
    $('self').querySelector('span').textContent = m.name;
    vibrate([20, 40, 20]);
    if (!state.gameId) goHome();
  }
  if (m.topic === 'nope') {
    state.left = true;
    ws.close();
    showWait(m.headline, m.text, false);
  }
  if (m.topic === 'halted') return void ($('halted').hidden = !m.isOn);
  if (m.topic === 'game' || m.topic === 'goHome') $('halted').hidden = true;
  if (m.topic === 'game') launchGame(m.id);
  if (m.topic === 'goHome') goHome();
  if (m.topic === 'gameMessage') {
    const n = m.m;
    if (n.type === 'haptics' && app) return feel(n.effect, n.strength);
    if (n.type === 'haptics')
      return vibrate(
        {
          slice: 18,
          bomb: [60, 30, 90],
          strong: 40,
          perfect: [25, 20, 40],
          nope: [15, 40, 15],
          distant: 6,
          thud: 9,
          current: 12,
          closing: [10, 30, 15, 25, 25, 15, 40],
          impactAt: [50, 25, 30, 30, 20],
          arch: 15,
          empty: 20,
          embers: 5,
          netTouch: [15, 30, 10],
          toss: 8,
          breeze: 8,
          heart: [25, 110, 14],
          point: [15, 70, 30],
          muffled: 30,
          cheering: [25, 60, 25, 60, 60],
          full: [10, 20, 10, 20, 15, 40, 50],
        }[n.effect] ?? 15,
      );
    if (n.type === 'points') {
      $('num').textContent = n.phase === 'ready' ? '' : n.points;
      return;
    }
    if (state.phoneGame) state.phoneGame.onMessage?.(n);
    else state.pending.push(n);
  }
}
$('joinButton').onclick = () => {
  remember('guest.name', $('name').value.trim());
  $('name').blur();
  if (state.joined && ws?.readyState === 1) {
    emit({ topic: 'profile', name: $('name').value.trim() || t('common.guest'), config });
    return state.gameId ? launchGame(state.gameId) : goHome();
  }
  showWait(t('common.moment'), t('common.connecting'), false);
  connect();
};
$('name').onkeydown = (e) => {
  if (e.key === 'Enter') $('name').blur();
};
$('changeSelf').onclick = () => showAll('start');
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.joined && ws?.readyState > 1) connect();
});

/* ---------- In the game ---------- */
// swings take the fast way directly to the TV
const api = {
  guest: true,
  app: !!app,
  sendToTv: (m) =>
    emit({ topic: 'gameMessage', m, ...(['pose', 'swing', 'shape', 's'].includes(m.type) ? { directly: 1 } : {}) }),
  haptics: (s, k) => (app ? feel(s, k) : vibrate({ tick: 5, jolt: 10, strong: 30 }[s] || 15)),
};
const sensor = (on) => app?.postMessage({ topic: 'sensor', isOn: on, rawData: true });
export function closePanel() {
  sensor(false);
  clearTimeout(aimTimer);
  $('sword').hidden = $('centre').hidden = true;
  state.phoneGame?.dispose();
  state.phoneGame = null;
  state.pending = [];
  $('panel').hidden = $('surface').hidden = $('num').hidden = true;
}
async function launchGame(id) {
  closePanel();
  state.gameId = id;
  const s = GAMES.find((x) => x.id === id);
  if (!s?.multiplayer) return showWait(s?.name || t('guest.game'), t('guest.soloOnly'), false);
  showAll('game');
  if (s.hasPhonePage) {
    $('panel').hidden = false;
    await loadScript(`games/${id}/${s.hasGuestPage && !app ? 'guest' : 'phone'}.js`);
    if (state.gameId !== id || state.phoneGame) return;
    state.phoneGame = window.PHONE_GAMES[id]($('panel'), api);
    for (const m of state.pending) state.phoneGame.onMessage?.(m);
    state.pending = [];
    api.sendToTv({ type: 'hello', app: !!app });
    if (app && s.motion !== 'none') {
      sensor(true);
      $('centre').hidden = false;
    }
  } else if (app) {
    $('sword').hidden = $('num').hidden = $('centre').hidden = false;
    $('num').textContent = '';
    axes = null;
    sensor(true);
    aimTimer = setTimeout(alignRacket, 900);
  } else {
    $('surface').hidden = $('num').hidden = false;
    $('num').textContent = '';
    onResize();
  }
}
// In the app this page computes where the phone points, exactly like the TV page does for the host
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  normalize = (a) => {
    const l = Math.hypot(...a) || 1;
    return a.map((x) => x / l);
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  ANGLES = Math.tan((20 * Math.PI) / 180);
let axes = null,
  recent = [],
  offset = [0, 0],
  lastTime = 0,
  samples = 0,
  aimTimer = 0;
function alignRacket() {
  if (!recent.length) return void (aimTimer = setTimeout(alignRacket, 200));
  const f = normalize(recent.reduce((s, v) => s.map((x, i) => x + v[i]), [0, 0, 0])),
    r = normalize(cross(f, [0, 0, 1]));
  axes = { f, r, u: cross(r, f) };
  offset = [0, 0];
  state.isNew = true;
}
window.motionData = (d) => {
  if (state.phoneGame) return state.phoneGame.onMotion?.(d);
  if ($('sword').hidden) return;
  const v = [
      d[3] + (d[6] * d[9] - d[0] * d[11]) * 0.03,
      d[4] + (d[7] * d[9] - d[1] * d[11]) * 0.03,
      d[5] + (d[8] * d[9] - d[2] * d[11]) * 0.03,
    ],
    t = d[15] * 1000;
  recent.push(v);
  if (recent.length > 15) recent.shift();
  if (!axes || samples++ % 2) return;
  const foremost = Math.max(0.15, dot(v, axes.f)),
    x = dot(v, axes.r) / foremost / ANGLES - offset[0],
    y = ((dot(v, axes.u) / foremost / ANGLES) * 16) / 9 - offset[1],
    dt = clamp((t - lastTime) / 1000, 0.004, 0.1);
  lastTime = t;
  if (Math.abs(x) < 1.6 && Math.abs(y) < 1.6) {
    offset[0] += (x * dt) / 30;
    offset[1] += (y * dt) / 30;
  }
  emit({
    topic: 'z',
    directly: 1,
    x: +clamp(x, -3, 3).toFixed(4),
    y: +clamp(y, -3, 3).toFixed(4),
    t: Math.round(t * 10) / 10,
    isNew: state.isNew,
  });
  state.isNew = false;
};
$('centre').onclick = () => {
  if (state.phoneGame) state.phoneGame.onRecenter?.();
  else alignRacket();
  feel('strong');
  const b = $('centre');
  b.classList.remove('confirmed');
  void b.offsetWidth;
  b.classList.add('confirmed');
};
// tap twice, so nobody leaves by accident while playing
for (const b of document.querySelectorAll('.leave')) {
  b.hidden = !app;
  const name = b.textContent;
  b.onclick = () => {
    if (!b.secured) {
      b.secured = true;
      b.textContent = t('guest.sure');
      return void setTimeout(() => {
        b.secured = false;
        b.textContent = name;
      }, 2500);
    }
    state.left = true;
    sensor(false);
    ws?.close();
    location.href = 'phone.html';
  };
}
surface.addEventListener('touchmove', (e) => finger(e, false), { passive: false });
addEventListener('resize', () => {
  if (document.activeElement !== $('name')) {
    onResize();
    showFigure();
  }
});
document.addEventListener('gesturestart', (e) => e.preventDefault());
if (app) {
  showWait(t('common.moment'), t('common.connecting'), false);
  connect();
} else {
  showAll('start');
  // Whoever has the app should use it. Safari does not tell whether it is there, so the page remembers if it worked once.
  const open = () => {
    const t = setTimeout(() => {
      if (!document.hidden) remember('guest.app', '');
    }, 4000);
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
          clearTimeout(t);
          remember('guest.app', '1');
        }
      },
      { once: true },
    );
    location.href = `konsole://mit?h=${encodeURIComponent(location.hostname)}&c=${encodeURIComponent(code)}`;
  };
  if (/iPhone/.test(navigator.userAgent)) {
    $('inapp').hidden = false;
    $('inapp').onclick = open;
    if (recall('guest.app') === '1') open();
  }
}
