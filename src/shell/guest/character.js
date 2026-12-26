// Name and figure.
import { $, PARTS, app, loadScript, param, recall, remember } from './bridge.js';
import { page } from './pages.js';

export let gid = recall('guest.id');
if (!gid) {
  gid = Math.random().toString(36).slice(2, 10);
  remember('guest.id', gid);
}
const rollDice = () =>
  Object.fromEntries(
    PARTS.map((t) => [t.id, Math.floor(Math.random() * (t.id === 'skinTone' ? 7 : (t.tint?.length ?? t.num)))]),
  );
export let config = null;
try {
  config = JSON.parse(recall('guest.avatar'));
} catch {}
config ||= rollDice();
$('name').value = recall('guest.name') || '';
if (app) {
  try {
    config = JSON.parse(param.get('k')) || config;
  } catch {}
  $('name').value = param.get('n') || '';
  gid = 'app' + gid.slice(0, 12);
}

/* ---------- Figure ---------- */
let figures = {},
  figureLoop = 0;
export async function showFigure() {
  cancelAnimationFrame(figureLoop);
  const c = page === 'start' ? $('figure') : page === 'waiting' ? $('figure2') : null;
  if (!c) return;
  await loadScript('vendor/three.js');
  await loadScript('avatar/avatar.js');
  const f = (figures[c.id] ||= window.AVATAR.stage(c));
  if (c.closest('section').hidden) return;
  f.f.setAll(config);
  f.onResize(c.clientWidth, c.clientHeight, Math.min(2.5, devicePixelRatio));
  if (page === 'start') {
    if (!f.previous) f.f.jumpIn();
  } else f.f.waveHand();
  f.previous = true;
  let t0 = performance.now();
  cancelAnimationFrame(figureLoop);
  const picture = (t) => {
    f.picture(Math.min(0.05, (t - t0) / 1000));
    t0 = t;
    figureLoop = requestAnimationFrame(picture);
  };
  figureLoop = requestAnimationFrame(picture);
}
$('diceButton').onclick = () => {
  config = rollDice();
  remember('guest.avatar', JSON.stringify(config));
  const f = figures.figure;
  f?.f.setAll(config);
  f?.f.hop();
  vibrate(12);
};
export const feel = (effect, strength = 1) => app.postMessage({ topic: 'haptics', effect, strength }),
  vibrate = (m) => {
    if (app) return feel(Array.isArray(m) ? 'detent' : m > 25 ? 'strong' : 'tick');
    try {
      navigator.vibrate?.(m);
    } catch {}
  };
