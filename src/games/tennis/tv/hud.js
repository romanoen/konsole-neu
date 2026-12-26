// Everything written over the picture: score, calls, name cards, fireball charge.
import { t } from '@console/i18n';
import { api } from '@console/game';
import { board, camera, lerp, panelBoard, spark } from './graphics.js';
import { $ } from './ui.js';
import { sounds } from './atmosphere.js';
import { FAR_TEAM, NEAR_TEAM, everyone, humans, self, teamName, who } from './players.js';
import { sparkPos } from './cue.js';
import { director, game, menu, setup } from './state.js';
import { head } from './movement.js';
import { FULL_CHARGE, playShot, sense } from './swing.js';

// At the bottom, like on TV: who plays whom, between the games with the score
export function card(center, ms, startAt = 0) {
  clearTimeout(card.a);
  clearTimeout(card.t);
  const e = $('card'),
    name = (team) => teamName(team) || (team.length > 1 ? t('computerTeam') : team[0].nickname),
    tint = (team, substitute) => who(team.find((p) => p.player)?.player)?.tint || substitute;
  card.a = setTimeout(() => {
    if (menu.open) return;
    e.children[0].textContent = name(NEAR_TEAM);
    e.children[1].textContent = center;
    e.children[2].textContent = name(FAR_TEAM);
    e.style.setProperty('--l', tint(NEAR_TEAM, '#2f74ff'));
    e.style.setProperty('--r', tint(FAR_TEAM, '#ff3d55'));
    e.classList.add('isOn');
    card.t = setTimeout(() => e.classList.remove('isOn'), ms);
  }, startAt);
}

const FLAME =
  '<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M21 2c2 9 14 14 14 30a15 17 0 0 1-30 1c0-8 5-11 6-18 4 2 5 5 5 9 4-5 7-12 5-22z" fill="#ff6a1f" stroke="#0c2a54" stroke-width="3" stroke-linejoin="round"/><path d="M21 24c1 5 7 8 7 15a8 9 0 0 1-16 0c0-5 3-6 4-10 2 1 3 2 3 4 2-2 3-5 2-9z" fill="#ffd84a"/></svg>';
export function showCall(text, ms = 700, sub = '', kind = '') {
  const line = (t, c) => `<span class="${c}" data-t="${t}">${t}</span>`,
    el = $('call');
  el.className = kind;
  el.innerHTML =
    text
      .split('|')
      .map((t, i) => line(t, i ? 'b' : ''))
      .join('') +
    (sub ? line(sub, 's') : '') +
    (kind === 'low' ? FLAME : '');
  void el.offsetWidth;
  el.classList.add('on');
  clearTimeout(showCall.t);
  showCall.t = setTimeout(() => el.classList.remove('on'), ms);
}
export function tag(text) {
  if (tag.last !== text) {
    $('tagText').textContent = tag.last = text;
    $('tag').hidden = text === t('title');
  }
}
// The fireball charge at the bottom left: three segments, the same as the three arcs at the ring. In split screen each half has its own.
export function showCharge(two) {
  const out = menu.open || !$('calibration').hidden || game.state === 'wait' || !!game.celebration || !!game.flight;
  [self, two ? FAR_TEAM.find((p) => p.player) : null].forEach((p, i) => {
    const e = $(i ? 'chargeBox2' : 'storage'),
      l = Math.min(FULL_CHARGE, p?.charge || 0),
      gone = out || !p;
    if (e.hidden !== gone) e.hidden = gone;
    if (gone || e.l === l) return;
    const previous = e.l || 0;
    e.l = l;
    e.className =
      'storage' + (l === FULL_CHARGE ? ' full' : '') + (l < previous ? (p.ignited ? ' start' : ' isEmpty') : '');
    p.ignited = false;
    [...e.querySelectorAll('i')].forEach((f, k) => {
      f.classList.toggle('isOn', k < l);
      f.classList.toggle('isNew', k >= previous && k < l);
    });
  });
}
// When it is full the racket burns
let fireballSmoke = 0;
export function hasFireball() {
  if (game.state !== 'play') return;
  const nowMs = performance.now();
  if (nowMs - fireballSmoke > 1250) {
    fireballSmoke = nowMs;
    for (const p of everyone) if ((p.charge || 0) >= FULL_CHARGE && !game.queued) sense(p, 'embers');
  }
  for (const p of everyone)
    if (p.player && (p.charge || 0) >= FULL_CHARGE && p.tip && p.root)
      for (let i = 0; i < 2; i++) {
        sparkPos.copy(p.tip).lerp(p.root, Math.random() * 0.6);
        spark(
          sparkPos,
          0xffffff,
          0.22 + Math.random() * 0.22,
          (Math.random() - 0.5) * 0.6,
          1.0 + Math.random() * 1.4,
          (Math.random() - 0.5) * 0.6,
          0.5,
          3,
          -1,
        );
      }
}
export const toPhone = (msg, p = self) => {
  if (p?.player) api.sendToPhone(msg, p.player);
};
const NAMES = ['0', '15', '30', '40'];
export function drawScore() {
  const [a, b] = game.pts,
    deuce = a >= 3 && b >= 3,
    n = (p) => NAMES[Math.min(p, 3)];
  const x = teamName(NEAR_TEAM),
    y = teamName(FAR_TEAM),
    leftSide = humans().length < 2 ? (NEAR_TEAM.length > 1 ? t('yourTeam') : t('you')) : x,
    serveUp = game.warm < game.warmUpHits ? -1 : game.score.serveBy,
    right = y || (FAR_TEAM.length > 1 ? t('computerTeam') : FAR_TEAM[0].nickname),
    el = $('score');
  el.innerHTML = `<b></b><i>${n(a)} - ${n(b)}</i><b></b><em></em>`;
  const [l, q] = el.querySelectorAll('b');
  l.textContent = leftSide;
  q.textContent = right;
  l.classList.toggle('serve', serveUp === 0);
  q.classList.toggle('serve', serveUp === 1);
  panelBoard({
    leftSide: { name: leftSide, points: n(a), serve: serveUp === 0 },
    rightSide: { name: right, points: n(b), serve: serveUp === 1 },
  });
  el.querySelector('em').textContent = [
    setup.matchLength > 1 ? t('score.games', { left: game.gamesWon[0], right: game.gamesWon[1] }) : '',
    !deuce ? '' : a === b ? t('score.deuce') : advantage(a > b, leftSide, right),
    serveUp >= 0 && game.score.attempt === 2 ? t('score.secondServe') : '',
  ]
    .filter(Boolean)
    .join(', ');
  names = [leftSide, right];
  board(matchPoint() ? t('board.matchPoint') : t('board.play'));
}
export const matchPoint = () => game.score.matchball;
const advantage = (isLeft, left, right) =>
  isLeft && left === t('you') ? t('score.advantageYou') : t('score.advantage', { name: isLeft ? left : right });
/* ---------- The score after every point: big in the middle and from the announcer ---------- */
let names = ['', ''];
// She only says scores, nothing else. Name of the recording: 15-0, deuce, advantage, after a game games-1-0
export const announceKey = (s) => {
  const [a, b] = s.pts;
  return a >= 3 && b >= 3 ? (a === b ? 'deuce' : 'advantage') : `${NAMES[Math.min(a, 3)]}-${NAMES[Math.min(b, 3)]}`;
};
export function bigScore(announce, outcome, startAt, ms) {
  clearTimeout(bigScore.a);
  clearTimeout(bigScore.t);
  const [a, b] = game.score.pts,
    e = $('large'),
    prior = a >= 3 && b >= 3,
    [l, m, r] = e.children;
  let L = '',
    M = '',
    R = '',
    A = '',
    B = '';
  if (outcome) M = outcome;
  else if (prior && a === b) M = t('score.deuce');
  else if (prior) M = advantage(a > b, ...names);
  else {
    L = NAMES[Math.min(a, 3)];
    M = ':';
    R = NAMES[Math.min(b, 3)];
    [A, B] = names;
  }
  bigScore.a = setTimeout(() => {
    if (menu.open) return;
    l.firstChild.textContent = L;
    l.lastChild.textContent = A;
    m.textContent = M;
    r.firstChild.textContent = R;
    r.lastChild.textContent = B;
    l.hidden = r.hidden = !L;
    e.classList.toggle('word', !L);
    e.classList.add('isOn');
    if (announce) sounds.announce(announce);
    bigScore.t = setTimeout(() => e.classList.remove('isOn'), ms);
  }, startAt);
}
// Tired opponents sweat: a high ball is coming
let strengthShown = 1,
  comboShown = 0;
export function showStrength(two) {
  const e = $('strength'),
    on = !two && !menu.open && game.warm >= game.warmUpHits && game.state === 'play' && game.foe && !game.foe.player;
  e.hidden = !on;
  if (!on) {
    strengthShown = 1;
    return;
  }
  strengthShown = lerp(strengthShown, director.strength, 0.12);
  head.copy(game.foe.g.position);
  head.y += 2.35;
  head.project(camera);
  e.style.transform = `translate(${(((head.x + 1) / 2) * innerWidth).toFixed(1)}px, ${(((1 - head.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
  $('powerBar').style.transform = `scaleX(${strengthShown.toFixed(3)})`;
  const n = director.combo.n > 1 ? director.combo.n : 0;
  if (n !== comboShown) {
    comboShown = n;
    const b = $('combo');
    b.textContent = n ? `×${n}` : '';
    b.classList.remove('isNew');
    void b.offsetWidth;
    b.classList.toggle('isNew', n > 0);
  }
  e.classList.toggle('isEmpty', strengthShown < 0.35);
}
// The shout on the stadium panel disappears again after a short time
export function shout(text) {
  board(text, true);
  clearTimeout(shout.t);
  shout.t = setTimeout(() => {
    if (game.state === 'play') drawScore();
  }, 2200);
}
export function tempoShown(kmh, off = false) {
  $('speed').innerHTML = `${Math.round(kmh)} <small>km/h</small>`;
  $('speed').classList.add('on');
  $('speed').classList.toggle('off', off);
  clearTimeout(playShot.t);
  playShot.t = setTimeout(() => $('speed').classList.remove('on'), 900);
}
