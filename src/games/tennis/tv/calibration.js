// Calibrating is measured on the phone and shown big on the TV. After that the match begins.
import { t } from '@console/i18n';
import { $ } from './ui.js';
import { sounds } from './atmosphere.js';
import { everyone, human, humans, who } from './players.js';
import { game, menu } from './state.js';
import { bigScore, drawScore, showCall, tag } from './hud.js';
import { endPoint } from './points.js';

/* ---------- Calibrating and starting: measured on the phone, shown big on the TV ---------- */
export function showCalibration(k) {
  game.intro?.ending();
  if (game.state !== 'wait') {
    game.state = 'wait';
    game.shot = null;
  }
  $('calibration').hidden = false;
  $('menu').hidden = true;
  tag(t('calibration.step', { step: (k.stride || 0) + 1, steps: k.stepList || 5 }));
  $('calTitle').textContent = k.headline;
  $('calText').textContent = k.text;
  $('calDots').innerHTML = Array.from({ length: k.from }, (_, i) => `<b class="${i < k.points ? 'on' : ''}"></b>`).join(
    '',
  );
  $('calBar').firstElementChild.style.width = k.value * 100 + '%';
  $('calHint').textContent = k.hint;
  $('calHint').classList.toggle('nope', !!k.nope);
  if (k.value) sounds[k.nope ? 'dull' : 'hit'](0.4);
}
export const withApp = new Set(),
  ready = new Set(),
  learners = new Map();
// Guests also see their calibration big, each on a card of their own in their color. If the match is already running it waits that long.
export function guestCalibration(id, k) {
  const w = who(id);
  if (!w) return;
  const joined = everyone.some((p) => p.player === id);
  ready.delete(id);
  if (joined && !menu.open && game.state !== 'wait') {
    clearTimeout(endPoint.t);
    game.state = 'wait';
    game.shot = null;
    game.queued = null;
    begin();
  }
  let e = learners.get(id);
  if (!e) {
    e = document.createElement('div');
    e.className = 'learnCard';
    e.innerHTML = '<h3></h3><h2></h2><p></p><div class="points"></div><div class="bar"><i></i></div>';
    learners.set(id, e);
    $('guestCal').append(e);
  }
  const [name, title, text, points, bar] = e.children;
  e.style.setProperty('--f', w.tint);
  name.textContent = w.name;
  title.textContent = k.headline;
  text.textContent = k.hint || k.text;
  text.classList.toggle('nope', !!k.nope);
  points.replaceChildren(
    ...Array.from({ length: k.from }, (_, i) => {
      const b = document.createElement('b');
      b.classList.toggle('on', i < k.points);
      return b;
    }),
  );
  bar.firstChild.style.width = k.value * 100 + '%';
  $('tennis').classList.add('guestLearning');
  if (k.value) sounds[k.nope ? 'dull' : 'hit'](0.3);
}
export function guestDone(id) {
  learners.get(id)?.remove();
  learners.delete(id);
  $('tennis').classList.toggle('guestLearning', learners.size > 0);
}
export function begin() {
  if (game.state !== 'wait' || menu.open || !ready.has('self')) return;
  const missing = humans()
    .filter((p) => p.player !== 'self' && human(p) && withApp.has(p.player) && !ready.has(p.player))
    .map((p) => p.name);
  if (missing.length) {
    $('calibration').hidden = true;
    drawScore();
    showCall(
      game.hasRun ? t('call.shortBreak') : t('call.soon'),
      60000,
      t('call.gettingReady', { names: missing.join(t('and')), count: missing.length }),
    );
    return;
  }
  $('call').classList.remove('on');
  $('calibration').hidden = true;
  drawScore();
  tag(game.warm < game.warmUpHits ? t('menu.warmUp') : t('title'));
  game.state = 'pause';
  // At the start there is time to get into position: the player serves the first ball
  const first = !game.hasRun,
    warm = game.warm < game.warmUpHits;
  game.hasRun = true;
  game.next = performance.now() + (first ? 7500 : 2000);
  if (!first) return;
  clearTimeout(bigScore.a);
  bigScore.a = setTimeout(() => {
    if (game.state === 'pause' && !menu.open) showCall(t('call.soon'), 3600);
  }, 1300); // before that the names are still shown there
}
