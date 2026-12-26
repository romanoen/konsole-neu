// Round: friends join with a QR code. Their phone connects directly to this one.
import { t } from '@console/i18n';
import uiSounds from '../../shared/ui-sounds.js';
import { $, app, clamp, emit, feel } from './bridge.js';
import { gameId, pauseClips, rosterView, springTo, world } from './index.js';
import { onTap } from './taps.js';
import { atHome, pointOff } from './cursor.js';
import { PARTS, amount, config, nameField } from './character.js';
import { openConnect } from './welcome.js';
import { state } from './state.js';

/* ---------- Round: friends join with a QR code. Their phone connects directly to this iPhone. ---------- */
const COLORS = ['#ff6fb1', '#ffd84a', '#6fe3a1'];
const OWN = '#41c8ff';
export const guests = new Map();
export const faces = {};
let netUrl = '';
let netLabel = '';
export let secret = Math.random().toString(36).slice(2, 6).toUpperCase();
let netWs = null;
const sendToNetwork = (m) => {
  if (app) app.postMessage(m);
  else if (netWs?.readyState === 1) netWs.send(JSON.stringify(m));
};
export const toGuest = (id, m) => sendToNetwork({ topic: 'sendToGuest', id, m });
export const toAll = (m) => {
  for (const g of guests.values()) if (!g.gone) toGuest(g.network, m);
};
function netOn() {
  if (!app && /network/.test(location.search) && !netWs) {
    netWs = new WebSocket('ws://127.0.0.1:8772');
    netWs.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.topic === 'direct') emit({ topic: 'guest', id: m.id, m: m.m });
      else network(m);
    };
    netWs.onopen = () => sendToNetwork({ topic: 'network' });
  } else sendToNetwork({ topic: 'network' });
}
const cleanedName = (n) =>
    String(n || t('common.guest'))
      .replace(/[<>&"]/g, '')
      .trim()
      .slice(0, 12) || t('common.guest'),
  cleanFigure = (k) =>
    Object.fromEntries(PARTS.map((t) => [t.id, clamp(Math.floor(+k?.[t.id]) || 0, 0, amount(t) - 1)]));
const playerList = () => [
  { id: 'self', name: nameField.value.trim() || t('common.host'), config, tint: OWN },
  ...[...guests.values()].map(({ gid, network, name, config, tint, gone }) => ({
    id: gid,
    network,
    name,
    config,
    tint,
    gone: !!gone,
  })),
];
export function sendRoster() {
  emit({ topic: 'roster', url: netUrl, text: netLabel, player: playerList() });
  showRoster();
}
export function showRoster() {
  const l = $('roster').querySelector('ul'),
    everyone = playerList();
  l.innerHTML = '';
  $('roster').querySelector('p').textContent = netLabel || t('party.scanHint');
  for (const s of everyone) {
    const e = document.createElement('li'),
      i = document.createElement('i'),
      n = document.createElement('span');
    e.style.setProperty('--f', s.tint);
    e.classList.toggle('gone', !!s.gone);
    if (faces[s.id]) i.style.backgroundImage = `url(${faces[s.id]})`;
    n.textContent = s.name;
    e.append(i, n);
    if (s.id !== 'self') {
      const b = document.createElement('button');
      b.textContent = '×';
      b.setAttribute('aria-label', t('party.remove', { name: s.name }));
      b.onclick = onTap(() => {
        const g = guests.get(s.id);
        toGuest(g.network, {
          topic: 'nope',
          headline: t('party.removedTitle'),
          text: t('party.removedText'),
        });
        sendToNetwork({ topic: 'dropGuest', id: g.network });
        guests.delete(s.id);
        sendRoster();
      });
      e.append(b);
    }
    l.append(e);
  }
  if (everyone.length < 4) {
    const e = document.createElement('li');
    e.className = 'freeSpot';
    e.textContent = everyone.length === 1 ? t('party.nobodyYet') : t('party.seatFree');
    l.append(e);
  }
  $('toRoster').textContent = !state.tvReady
    ? t('party.join')
    : everyone.length > 1
      ? t('party.here', { count: everyone.length })
      : t('party.invite');
}
window.network = (n) => {
  if (n.topic === 'ready') {
    netUrl = `${n.url}/?c=${secret}`;
    netLabel = '';
    sendRoster();
  }
  if (n.topic === 'failed') {
    netUrl = '';
    netLabel = n.text === 'wifi' ? t('party.noWifi') : t('party.failed');
    sendRoster();
  }
  if (n.topic === 'gone') {
    const g = [...guests.values()].find((x) => x.network === n.id);
    if (g) {
      g.gone = Date.now();
      sendRoster();
      setTimeout(() => {
        if (g.gone && Date.now() - g.gone >= 11500 && guests.get(g.gid) === g) {
          guests.delete(g.gid);
          sendRoster();
        }
      }, 12000);
    }
  } // bridge short interruptions
  if (n.topic !== 'from') return;
  const m = n.m,
    g = [...guests.values()].find((x) => x.network === n.id);
  if (m.topic === 'hello') {
    if (m.code !== secret) {
      toGuest(n.id, { topic: 'nope', headline: t('party.oldCodeTitle'), text: t('party.oldCodeText') });
      return sendToNetwork({ topic: 'dropGuest', id: n.id });
    }
    const gid =
        'g_' +
        (String(m.gid || n.id)
          .replace(/[^a-z0-9]/gi, '')
          .slice(0, 16) || n.id),
      alt = guests.get(gid);
    if (!alt && guests.size >= 3) {
      toGuest(n.id, {
        topic: 'nope',
        headline: t('party.fullTitle'),
        text: t('party.fullText'),
      });
      return sendToNetwork({ topic: 'dropGuest', id: n.id });
    }
    const s = {
      gid,
      network: n.id,
      name: cleanedName(m.name),
      config: cleanFigure(m.config),
      tint: alt?.tint || COLORS.find((f) => ![...guests.values()].some((x) => x.tint === f)),
    };
    guests.set(gid, s);
    sendToNetwork({ topic: 'admitGuest', id: n.id });
    toGuest(n.id, { topic: 'welcome', name: s.name, tint: s.tint });
    if (gameId) toGuest(n.id, { topic: 'game', id: gameId });
    sendRoster();
    if (!alt) {
      emit({ topic: 'welcomeAll', id: gid });
      uiSounds.combo();
      feel('perfect');
    }
  } else if (g && m.topic === 'profile') {
    g.name = cleanedName(m.name);
    g.config = cleanFigure(m.config);
    toGuest(n.id, { topic: 'welcome', name: g.name, tint: g.tint });
    sendRoster();
  } else if (g && m.topic === 'gameMessage') emit({ topic: 'gameMessage', m: m.m, from: g.gid });
};
function openRoster() {
  pointOff();
  if (!atHome()) return;
  netOn();
  world.inert = true;
  pauseClips();
  uiSounds.open();
  feel('detent');
  showRoster();
  springTo(rosterView, 1);
}
export function closeRoster(v) {
  if (rosterView.z) {
    uiSounds.downward();
    feel('downward');
  }
  springTo(rosterView, 0, v);
}
$('toRoster').onclick = () => {
  if (performance.now() - state.draggedAt > 300) state.tvReady ? openRoster() : openConnect('scan');
};
export function wobble(e) {
  e.classList.remove('jolt');
  void e.offsetWidth;
  e.classList.add('jolt');
}
