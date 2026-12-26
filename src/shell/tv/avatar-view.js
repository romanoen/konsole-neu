// The avatar on the TV.
import * as AVATAR_PARTS from '../../avatar/parts.js';
import { $, emit } from './bridge.js';
import { imageConfig, images, onRoster } from './party.js';
import { greeting } from './layout.js';
import { loadScript } from './game-runner.js';
import { state } from './state.js';

/* ---------- Avatar ---------- */
export let avatar = null;
export let config = null;
export let gaze = 'everything';
let imageTimer = 0;
export const figure = $('figure');
export async function loadAvatar() {
  await loadScript('vendor/three.js');
  await loadScript('avatar/avatar.js');
  avatar = window.AVATAR.stage(figure, { leftSide: 0.21 });
  avatar.onResize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 1920 / innerWidth));
  if (config) {
    avatar.f.setAll(config);
    portrait();
  }
  onRoster();
  state.idle = false;
}
function portrait() {
  if (!avatar) return;
  const url = avatar.portrait(180),
    i = $('greeting').firstChild;
  i.style.backgroundImage = `url(${url})`;
  i.classList.add('here');
  greeting.wideness = $('greeting').offsetWidth;
  emit({ topic: 'face', id: 'self', picture: url });
  images.self = url;
  imageConfig.self = JSON.stringify(config);
}
export function newAvatar(m) {
  config = m.config;
  gaze = m.part ? AVATAR_PARTS.PARTS.find((t) => t.id === m.part).gaze : 'everything';
  if (!avatar) return;
  avatar.f.setAll(config);
  avatar.lookAround(gaze);
  if (m.deed === 'waveHand') avatar.f.waveHand();
  if (m.deed === 'hop') avatar.f.hop();
  clearTimeout(imageTimer);
  imageTimer = setTimeout(portrait, 700);
  state.idle = false;
}
