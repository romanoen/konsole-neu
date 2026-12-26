// Who plays: QR code, names and messages.
import { t } from '@console/i18n';
import qrcode from '@vendor/qrcode';
import { $, emit } from './bridge.js';
import { avatar, config } from './avatar-view.js';
import { target } from './layout.js';
import { suspendedGame } from './game-runner.js';
import { state } from './state.js';

/* ---------- Round ---------- */
export let roster = [{ id: 'self', name: t('common.you'), tint: '#41c8ff' }];
let qrUrl = '';
export const images = {},
  imageConfig = {},
  playerOfConnection = {};
function faceOf(s) {
  if (!avatar || !s.config) return images[s.id];
  const k = JSON.stringify(s.config);
  if (imageConfig[s.id] !== k) {
    imageConfig[s.id] = k;
    avatar.f.setAll(s.config);
    images[s.id] = avatar.portrait(180);
    if (config) avatar.f.setAll(config);
    emit({ topic: 'face', id: s.id, picture: images[s.id] });
  }
  return images[s.id];
}
export function onRoster(m) {
  if (m) {
    roster = m.player;
    if (m.url !== qrUrl) {
      qrUrl = m.url;
      const e = $('qr');
      e.classList.toggle('isEmpty', !qrUrl);
      if (qrUrl) {
        const q = qrcode(0, 'M');
        q.addData(qrUrl);
        q.make();
        e.innerHTML = q
          .createSvgTag({ cellSize: 4, margin: 0, scalable: true })
          .replace(/fill="black"/g, 'fill="#0c2a54"');
      }
    }
    $('roster').querySelector('p').textContent = m.text || (qrUrl ? t('party.scanHintTv') : t('party.moment'));
  }
  for (const k in playerOfConnection) delete playerOfConnection[k];
  for (const s of roster) if (s.network) playerOfConnection[s.network] = s.id;
  // At the bottom stand the figures themselves (drawn by the avatar group), here are only the names below them
  const l = $('people'),
    guests = $('guests'),
    free = roster.length < 4,
    seats = roster.length + (free ? 1 : 0),
    here = new Map([...l.children].map((e) => [e.dataset.id, e]));
  guests.innerHTML = '';
  [...roster, ...(free ? [{ id: 'freeSpot', name: t('party.freeSpot') }] : [])].forEach((s, i) => {
    let e = here.get(s.id);
    here.delete(s.id);
    if (!e) {
      e = document.createElement('div');
      e.dataset.id = s.id;
      l.append(e);
    }
    e.textContent = s.name;
    e.classList.toggle('freeSpot', s.id === 'freeSpot');
    e.classList.toggle('gone', !!s.gone);
    e.style.setProperty('--f', s.tint || '');
    e.style.transform = `translateX(${((i - (seats - 1) / 2) * 17).toFixed(2)}vw)`;
    if (s.id === 'freeSpot') return;
    const b = faceOf(s);
    if (s.id !== 'self') {
      const k = document.createElement('i');
      if (b) k.style.backgroundImage = `url(${b})`;
      k.style.setProperty('--f', s.tint);
      guests.append(k);
    }
  });
  for (const e of here.values()) e.remove();
  avatar?.groupOf(roster, seats);
  (state.activeGame || suspendedGame?.runtime)?.onPlayers?.();
  state.idle = false;
}
let toastTimer = 0;
export function tell(text, picture = '') {
  const t = $('toast');
  t.firstChild.hidden = !picture;
  t.firstChild.style.backgroundImage = picture && `url(${picture})`;
  t.lastChild.textContent = text;
  t.classList.toggle('blank', !picture);
  t.classList.add('isOn');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('isOn'), picture ? 2600 : 3800);
}
export function welcomeAll(id) {
  const s = roster.find((x) => x.id === id);
  if (!s || target.rosterView > 0.5) return; // there they are already seen jumping in
  tell(t('party.joined', { name: s.name }), faceOf(s));
}
