// Welcome: the iPhone looks for TVs with AirPlay in the wifi. On iOS only the user can connect, so we guide them there.
import { t } from '@console/i18n';
import { $, app, clamp, emit, feel, recall, remember } from './bridge.js';
import {
  H,
  endResting,
  finger,
  gameId,
  mode,
  open,
  pauseClips,
  place,
  resting,
  rosterView,
  springTo,
  startLoop,
} from './index.js';
import { sendPlan } from './history.js';
import { secret, sendRoster, showRoster } from './party.js';
import { config, nameField, part, updateOwnFigure } from './character.js';
import { state } from './state.js';

/* ---------- Welcome: the iPhone looks for TVs with AirPlay in the wifi. On iOS only the user can connect, so we guide them there. ---------- */
const connectSheet = $('connectSheet'),
  inConnect = (q) => connectSheet.querySelector(q),
  MIRROR =
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="' +
    t('connect.mirroring') +
    '"><path d="M9 14V9a3 3 0 0 1 3-3h13a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-4"/><rect x="4" y="13" width="17" height="13" rx="3"/></svg>';
export let connectOpen = true;
export let connectStep = 'choice';
let devices = [];
let rounds = [];
let connectTimer = 0;
let emptyTimer = 0;
let scanTimer = 0;
let searchedLong = false;
let forbidden = false;
let nudge = false;
let cameraOn = '';
let scanning = false;
// Four pages: choice (TV or join), stepList (connect), scan (code from the TV), here
function showConnectStep(k) {
  connectStep = k;
  for (const q of ['choice', 'stepList', 'scan', 'here']) inConnect('.' + q).hidden = q !== k;
  nudge = false;
  scanCode(false);
  if (k === 'scan') scanTimer = setTimeout(() => scanCode(true), 420);
  showDevices();
}
// Without a given page: whoever has hosted before lands directly at connecting
export function openConnect(side) {
  clearTimeout(connectTimer);
  connectSheet.classList.remove('closed', 'immediately', 'dragging');
  connectSheet.style.transform = '';
  pauseClips();
  if (!connectOpen || !openConnect.hasRun) {
    openConnect.hasRun = true;
    forbidden = searchedLong = false;
    clearTimeout(emptyTimer);
    emptyTimer = setTimeout(() => {
      searchedLong = true;
      showDevices();
    }, 5000);
    app?.postMessage({ topic: 'devices', isOn: true });
  }
  connectOpen = true;
  showConnectStep(
    typeof side === 'string'
      ? side
      : recall('player.role') === 'host' && recall('player.name')?.trim()
        ? 'stepList'
        : 'choice',
  );
}
function closeConnect(immediately) {
  clearTimeout(connectTimer);
  clearTimeout(emptyTimer);
  scanCode(false);
  connectOpen = false;
  connectSheet.style.transform = '';
  connectSheet.classList.remove('dragging');
  connectSheet.classList.toggle('immediately', immediately === true);
  connectSheet.classList.add('closed');
  app?.postMessage({ topic: 'devices', isOn: false });
  startLoop();
}
// Which TV is probably meant? Its name is only shown if there is no doubt.
function likelyTv() {
  const tv = devices.filter((g) => g.kind !== 'mac'),
    l = tv.length ? tv : devices;
  return l.length === 1 ? l[0].name : '';
}
function showDevices() {
  const n = recall('player.name')?.trim(),
    open = rounds.filter((r) => r.c !== secret),
    one = open[0],
    name = likelyTv(),
    clear = !devices.length;
  inConnect('.choice h1').textContent = n ? t('connect.helloName', { name: n }) : t('connect.hello');
  $('connectName').hidden = !!n && document.activeElement !== $('connectName');
  const host = inConnect('.host'),
    guest = inConnect('.guest');
  host.classList.toggle('front', !one);
  guest.classList.toggle('front', !!one);
  host.lastChild.textContent = name
    ? t('connect.found', { name })
    : !clear
      ? t('connect.foundCount', { count: devices.length })
      : searchedLong || forbidden
        ? t('connect.noneYet')
        : t('connect.searching');
  guest.querySelector('b').textContent = one
    ? one.name
      ? t('party.joinAt', { name: one.name })
      : t('party.join')
    : t('party.joinFriends');
  guest.lastChild.textContent = one ? t('connect.inYourWifi') : t('connect.scanCode');
  const sentence = inConnect('.stepList .sentence'),
    target = name ? t('connect.quoted', { name }) : t('connect.yourTv'),
    text = forbidden
      ? t('connect.forbidden')
      : nudge
        ? t('connect.noPicture', { tv: target })
        : clear && searchedLong
          ? t('connect.noTv')
          : t('connect.steps', { tv: target });
  if (sentence.dataset.shown !== text) {
    sentence.dataset.shown = text;
    sentence.replaceChildren(
      ...text.split('⧉').flatMap((part, i) => {
        if (!i) return [part];
        const e = document.createElement('span');
        e.innerHTML = MIRROR;
        return [e.firstChild, part];
      }),
    );
  }
  inConnect('.demo text').textContent =
    name.length > 17 ? name.slice(0, 15).trim() + '…' : name || t('connect.yourTvShort');
  inConnect('.stepList .allowBtn').hidden = !forbidden;
  inConnect('.scan .sentence').textContent = t('connect.pointCamera');
  inConnect('.viewfinder p').textContent =
    { forbidden: t('connect.cameraForbidden'), missing: t('connect.cameraMissing') }[cameraOn] || '';
  inConnect('.viewfinder .allowBtn').hidden = cameraOn !== 'forbidden';
  for (const l of connectSheet.querySelectorAll('.list')) {
    const here = new Map([...l.children].map((e) => [e.dataset.id, e])),
      isNew = open.map((g) => {
        const id = g.h + g.c;
        let b = here.get(id);
        if (!b) {
          b = document.createElement('button');
          b.className = 'joinRound';
          b.dataset.id = id;
          b.textContent = g.name ? t('party.joinAt', { name: g.name }) : t('party.join');
          b.onclick = () => joinParty(g);
        }
        return b;
      });
    if (isNew.length !== l.children.length || isNew.some((e, i) => l.children[i] !== e)) l.replaceChildren(...isNew);
  } // only on changes, otherwise the list flickers
}
/* Camera: the app shows it in the window and reports what it reads */
function scanCode(on) {
  clearTimeout(scanTimer);
  if (!on && !scanning) return;
  scanning = on;
  if (!on) return void app?.postMessage({ topic: 'scan', isOn: false });
  const k = inConnect('.viewfinder').getBoundingClientRect();
  app?.postMessage({ topic: 'scan', isOn: true, x: k.x, y: k.y, w: k.width, h: k.height });
}
new ResizeObserver(() => {
  if (scanning) scanCode(true);
}).observe(inConnect('.viewfinder'));
window.cameraOn = (m) => {
  cameraOn = m;
  showDevices();
};
window.code = (text) => {
  if (!scanning) return;
  let u = null;
  try {
    u = new URL(text);
  } catch {}
  const h = u?.protocol === 'konsole:' ? u.searchParams.get('h') : u?.port === '8770' ? u.hostname : '',
    c = u?.searchParams.get('c') || '';
  if (!u || !joinParty({ h: h || '', c })) {
    if (performance.now() - (code.lastTime || 0) > 2500) {
      code.lastTime = performance.now();
      feel('nope');
      inConnect('.scan .sentence').textContent = t('connect.wrongCode');
    }
  }
};
// back from the control center, but no picture yet
window.comeBack = () => {
  if (connectOpen && connectStep === 'stepList' && !state.tvReady)
    setTimeout(() => {
      if (state.tvReady || !connectOpen || connectStep !== 'stepList') return;
      nudge = true;
      showDevices();
      const e = inConnect('.stepList .sentence');
      e.classList.remove('nudge');
      void e.offsetWidth;
      e.classList.add('nudge');
    }, 1500);
};
/* The sheet hangs on the finger: pulling down closes it, like everywhere */
export function connectGrab(t) {
  finger.what = 'connectSheet';
  finger.y0 = t.clientY;
  scanCode(false);
  connectSheet.classList.add('dragging');
  connectDrag(0);
}
export function connectDrag(dy) {
  finger.woY = clamp(dy, 0, H);
  connectSheet.style.transform = `translate3d(0, ${finger.woY.toFixed(1)}px, 0)`;
}
export function connectRelease(g, v) {
  if (Math.abs(v) > 450 ? v > 0 : g.woY > H * 0.3) closeConnect();
  else openConnect(connectStep);
}
// Rounds of other consoles in the wifi. They are visible while the QR code is open there.
window.rounds = (m) => {
  rounds = m.list || [];
  if (connectOpen && !state.tvReady) showDevices();
};
function joinParty({ h, c }) {
  if (!/^(10|127|192\.168|172\.(1[6-9]|2\d|3[01])|169\.254)\.[\d.]+$/.test(h) || !/^[A-Z0-9]{1,8}$/.test(c))
    return false;
  scanCode(false);
  feel('strong');
  app?.postMessage({ topic: 'devices', isOn: false });
  location.href =
    'guest.html?' + new URLSearchParams({ app: 1, h, c, n: nameField.value.trim(), k: JSON.stringify(config) });
  return true;
}
window.joinParty = joinParty;
$('connectName').oninput = () => {
  nameField.value = $('connectName').value;
  nameField.oninput();
};
$('connectName').onkeydown = (e) => {
  if (e.key === 'Enter') $('connectName').blur();
};
$('connectName').onblur = () => showDevices();
// The round is only open while the QR code is visible
let offering = false;
setInterval(() => {
  const on = rosterView.z === 1;
  if (on !== offering) {
    offering = on;
    app?.postMessage({ topic: 'offer', isOn: on, name: nameField.value.trim(), code: secret });
  }
}, 400);
window.devices = (m) => {
  forbidden = !!m.forbidden;
  devices = m.list || [];
  if (connectOpen && !state.tvReady) showDevices();
};
function onConnected() {
  remember('player.role', 'host');
  if (!connectOpen) return;
  if (performance.now() < 1500) return closeConnect(true);
  clearTimeout(emptyTimer);
  showConnectStep('here');
  feel('perfect');
  clearTimeout(connectTimer);
  connectTimer = setTimeout(closeConnect, 650);
} // started already connected: do not even ask
inConnect('.host').onclick = () => {
  feel('strong');
  showConnectStep('stepList');
};
inConnect('.guest').onclick = () => {
  const r = rounds.find((x) => x.c !== secret);
  if (r) return joinParty(r);
  feel('strong');
  showConnectStep('scan');
};
inConnect('.toScan').onclick = () => showConnectStep('scan');
inConnect('.toHost').onclick = () => showConnectStep('stepList');
for (const b of connectSheet.querySelectorAll('.later')) b.onclick = () => closeConnect();
for (const b of connectSheet.querySelectorAll('.allowBtn')) b.onclick = () => app?.postMessage({ topic: 'settings' });
$('tv').onclick = () => openConnect('stepList');
window.televisions = (on) => {
  if (on) onConnected();
  else if (state.tvReady) openConnect();
  if (resting) endResting();
  state.shownNow = false;
  state.tvReady = on;
  $('tv').hidden = on;
  mode.hidden = !on;
  showRoster();
  if (on) {
    sendRoster();
    emit({ topic: 'name', name: nameField.value });
    emit({ topic: 'avatar', config, part });
    sendPlan();
    emit({ topic: 'pose', place: place.x, open: open.x, rosterView: rosterView.x, immediately: true });
    if (gameId) emit({ topic: 'game', id: gameId });
  } else {
    state.listening = false;
    springTo(rosterView, 0);
    springTo(open, 0);
  }
  updateOwnFigure();
  startLoop();
};
