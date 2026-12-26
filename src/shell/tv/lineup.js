// Cards, scenes and texts of the start screen.
import { t } from '@console/i18n';
import GAMES from '@console/games';
import { $ } from './bridge.js';
import { state } from './state.js';

/* ---------- Cards, scenes and texts ---------- */
export const scenes = GAMES.map((s) => {
  const e = document.createElement('img');
  e.className = 'sceneView';
  e.src = `games/${s.id}/preview.jpg`;
  e.alt = '';
  document.body.insertBefore(e, $('sceneVideo'));
  return e;
});
export const labels = GAMES.map((s) => {
  const e = document.createElement('div');
  e.className = 'text';
  e.innerHTML = '<h1></h1><p></p><div></div>';
  e.querySelector('h1').textContent = s.name;
  e.querySelector('p').textContent = s.text;
  for (const a of s.tags) {
    const x = document.createElement('span');
    x.textContent = a;
    e.lastChild.append(x);
  }
  document.body.insertBefore(e, $('stage'));
  return e;
});
export const cards = GAMES.map((s, i) => {
  const e = document.createElement('div');
  e.className = 'card';
  e.innerHTML = `<div class="ring"></div><div class="frameBox"><img src="games/${s.id}/preview.jpg" alt=""></div>`;
  document.body.insertBefore(e, $('stage'));
  return {
    e,
    id: s.id,
    i,
    frameBox: e.querySelector('.frameBox'),
    ring: e.querySelector('.ring'),
    lift: 0,
    liftV: 0,
    rx: 0,
    ry: 0,
    x: 0,
    y: 0,
    s: 1,
  };
});
// At most one video runs: on the stage after two calm seconds. The still picture is its first frame.
export let running = null;
export const sceneVideo = $('sceneVideo');
export function playClip(v, source) {
  if (v === running && (!source || v?.dataset.q === source)) return;
  if (running) {
    running.pause();
    running.classList.remove('shown');
    try {
      running.currentTime = 0;
    } catch {}
  }
  running = v;
  if (!v) return;
  if (source) {
    v.dataset.q = source;
    v.src = source;
  }
  v.onplaying = () => {
    if (running === v) v.classList.add('shown');
  };
  v.play().catch(() => {});
}

// The row shows all games. The phone decides on the order.
export let lineup = GAMES.map((s) => s.id),
  playedCount = 0;
export function showLineup(m) {
  lineup = m.lineup;
  playedCount = m.lastTime;
  GAMES.forEach((s, i) => {
    const label = labels[i],
      w = m.info[s.id];
    label.lastChild.remove();
    if (w) {
      const d = document.createElement('dl');
      for (const [a, b] of m.halted === s.id
        ? [[t('home.yourGame'), t('home.paused')], ...w.facts.slice(1)]
        : w.facts) {
        const x = document.createElement('div'),
          dt = document.createElement('dt'),
          dd = document.createElement('dd');
        dt.textContent = a;
        dd.textContent = b;
        x.append(dt, dd);
        d.append(x);
      }
      label.append(d);
    } else {
      const d = document.createElement('div');
      for (const a of s.tags) {
        const x = document.createElement('span');
        x.textContent = a;
        d.append(x);
      }
      label.append(d);
    }
  });
  const l = $('selfText').querySelector('dl');
  l.innerHTML = '';
  for (const s of GAMES) {
    const record = m.info[s.id]?.record;
    if (record) {
      const a = document.createElement('dt'),
        c = document.createElement('dd');
      a.textContent = s.name;
      c.textContent = record;
      l.append(a, c);
    }
  }
  $('selfText').querySelector('p').hidden = !!l.children.length;
  state.idle = false;
}
