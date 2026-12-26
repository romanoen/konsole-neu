// Self: put the avatar together. The TV moves its camera to the part that is being changed.
import { t } from '@console/i18n';
import * as AVATAR_PARTS from '../../avatar/parts.js';
import uiSounds from '../../shared/ui-sounds.js';
import { $, SELF, emit, feel, loadScript, recall, remember } from './bridge.js';
import { active } from './index.js';
import { onTap } from './taps.js';
import { sendRoster } from './party.js';
import { phoneGame } from './panel.js';
import { state } from './state.js';

/* ---------- Self: put the avatar together. The TV moves its camera to the part that is being changed. ---------- */
export let config = null;
export let part = null;
let figure = null;
let figureLoop = 0;
export const nameField = $('myName');
nameField.value = recall('player.name') ?? '';
nameField.oninput = () => {
  remember('player.name', nameField.value);
  emit({ topic: 'name', name: nameField.value });
  sendRoster();
};
nameField.onkeydown = (e) => {
  if (e.key === 'Enter') nameField.blur();
};
export const { PARTS, DEFAULTS } = AVATAR_PARTS;
const partFor = (id) => PARTS.find((t) => t.id === id);
export const amount = (t) => t.tint?.length ?? t.num;
try {
  config = JSON.parse(recall('player.avatar'));
} catch {}
config = { ...DEFAULTS, ...config };
const sendSelf = (deed) => {
  remember('player.avatar', JSON.stringify(config));
  emit({ topic: 'avatar', config, part, deed });
  if (deed) sendRoster();
  figure?.f.setAll(config);
  figure?.lookAround(part ? partFor(part).gaze : 'everything');
  if (deed && figure) figure.f[deed === 'waveHand' ? 'waveHand' : 'hop']();
};
const partName = (id) => t(`avatar.${id}`);
export function showParts() {
  $('partList').innerHTML = '';
  for (const { id, tint } of PARTS) {
    const b = document.createElement('button'),
      i = document.createElement('span');
    i.className = tint ? 'picture point' : 'picture';
    if (tint) i.style.background = tint[config[id]];
    else i.style.backgroundImage = `url(avatar/${id}-${config[id]}.png)`;
    b.append(i, partName(id));
    b.onclick = onTap(() => {
      openPart(id);
      uiSounds.choice();
      feel('tick');
    });
    $('partList').append(b);
  }
}
export function openPart(id) {
  if (id === part) return;
  part = id;
  $('partList').hidden = $('selfHeader').hidden = !!id;
  $('choice').hidden = $('partHeader').hidden = !id;
  if (id) {
    const t = partFor(id);
    $('partHeader').firstElementChild.textContent = partName(id);
    const w = $('choice');
    w.innerHTML = '';
    for (let i = 0; i < amount(t); i++) {
      const b = document.createElement('button');
      b.innerHTML = t.tint
        ? `<i style="background:${t.tint[i]}"></i>`
        : `<img src="avatar/${id}-${i}.png" alt="" draggable="false">`;
      b.setAttribute('aria-label', `${partName(id)} ${i + 1}`);
      b.classList.toggle('isOn', config[id] === i);
      b.onclick = onTap(() => {
        config[id] = i;
        [...w.children].forEach((c, k) => c.classList.toggle('isOn', k === i));
        sendSelf('hop');
        uiSounds.choice();
        feel('slice');
      });
      w.append(b);
    }
  } else showParts();
  sendSelf();
}
$('finished').onclick = () => {
  openPart(null);
  sendSelf('waveHand');
  uiSounds.open();
  feel('strong');
};
$('diceButton').onclick = onTap(() => {
  for (const t of PARTS) config[t.id] = Math.floor(Math.random() * amount(t));
  showParts();
  sendSelf('hop');
  uiSounds.combo();
  feel('perfect');
});
// without a TV the phone draws the figure itself
export async function updateOwnFigure() {
  const goal = !state.tvReady && active === SELF && !document.hidden;
  $('selfImage').hidden = state.tvReady;
  if (!goal) {
    cancelAnimationFrame(figureLoop);
    figureLoop = 0;
    return;
  }
  if (figureLoop) return;
  figureLoop = -1;
  await loadScript('vendor/three.js');
  await loadScript('avatar/avatar.js');
  const c = $('selfImage');
  if (!figure) {
    figure = window.AVATAR.stage(c);
    figure.f.setAll(config);
  }
  figure.onResize(c.clientWidth, c.clientHeight, Math.min(3, devicePixelRatio));
  figure.f.jumpIn();
  let t0 = performance.now();
  const runtime = (t) => {
    figure.picture(Math.min(0.05, (t - t0) / 1000));
    t0 = t;
    if (figureLoop) figureLoop = requestAnimationFrame(runtime);
  };
  figureLoop = requestAnimationFrame(runtime);
}

for (const b of document.querySelectorAll('.recenterButton'))
  b.onclick = onTap(() => {
    if (phoneGame?.onRecenter) phoneGame.onRecenter();
    else emit({ topic: 'recenter' });
    feel('strong');
    b.classList.remove('confirmed');
    void b.offsetWidth;
    b.classList.add('confirmed');
  });
$('again').onclick = () => emit({ topic: 'tap' });
