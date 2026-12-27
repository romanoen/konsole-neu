import { t } from '@console/i18n';
import { audioPack, loadAudioPack } from '@console/audio';
import { api, stage } from '@console/game';
import { Racket, newForm } from './swing.js';
import { Calibration } from './calibration.js';
import { Music } from './music.js';
import { $, center, sounds, text, title } from './ui.js';
import { pending, remember } from './recording.js';
import { headsOf, images, paint, renderMenu, showMenu } from './menu.js';
import { inMatch, role, stopAiming } from './guest-role.js';
import { state } from './state.js';

const NAME = {
    drive: t('drivePhone'),
    topspin: t('shots.topspin'),
    slice: t('shots.slice'),
    lob: t('shots.lob'),
    stopShot: t('shots.stopShot'),
    smash: t('shots.smash'),
  },
  KIND = { vh: t('swings.vh'), rh: t('swings.rh'), above: t('swings.above'), below: t('swings.below') },
  QUALITY = {
    perfect: t('quality.perfect'),
    smashHit: t('quality.smashHit'),
    power: t('quality.power'),
    good: t('quality.good'),
    barely: t('quality.barely'),
    poor: t('quality.poor'),
    frameHit: t('quality.frameHit'),
  };
sounds.start();
if (!audioPack('tennis', 'effects'))
  loadAudioPack('tennis', 'effects')
    .then(() => {
      sounds.buffers = null;
      sounds.loadAll();
    })
    .catch(() => {});
let textHoldUntil = 0;
export let calib = null;
let timer = 0;
let n = 0;
let here = false;
let samples = 0;
const flash = (kind) => {
  center.className = 'centre ' + kind;
  clearTimeout(timer);
  timer = setTimeout(() => {
    center.className = 'centre';
  }, 140);
};
export const racket = new Racket({
  onSwing(id) {
    if ((state.inMenu || (api.guest && !inMatch)) && !calib) return;
    sounds.whoosh();
    if (calib) return;
    api.sendToTv({ type: 'swing', id });
    flash('swingOf');
  },
  onTarget(id, swingPath) {
    if (!calib && !state.inMenu && (!api.guest || inMatch)) api.sendToTv({ type: 'target', id, swingPath });
    if (pending) pending.swingPath = swingPath;
  },
  onShape(id, shape) {
    if (calib) return calib.add(shape);
    if (state.inMenu || (api.guest && !inMatch)) return;
    api.sendToTv({ type: 'shape', id, shape });
    remember(shape);
    if (performance.now() < textHoldUntil) {
      if (!text.textContent || shape.wrist)
        text.textContent = shape.wrist
          ? t('calibration.onlyWrist')
          : t('shotPower', { shot: NAME[shape.type], percent: Math.round(shape.power * 100) });
      return;
    }
    title.textContent = NAME[shape.type];
    text.textContent = shape.wrist
      ? t('calibration.onlyWristArm')
      : t('power', { percent: Math.round(shape.power * 100) });
  },
});
racket.lefty = localStorage.getItem('tennis.leftHanded') === '1';
const hand = () => {
  $('.hand').textContent = racket.lefty ? t('menu.leftHanded') : t('menu.rightHanded');
};
hand();
// Only the host plays music, their sound goes to the TV.
const music = api.guest ? null : new Music(sounds);
// Your own hit comes from the phone instead of the TV. The button switches for comparison.
let near = !!api.playPhoneSound && localStorage.getItem('tennis.phoneSound') !== '0';
const phoneSoundButton = () => {
  $('.soundTarget').textContent = near ? t('menu.soundPhone') : t('menu.soundTv');
};
phoneSoundButton();
api.playPhoneSound?.('tennis', '');
function phoneHitSound(m) {
  const [kind, n] = m.dull
    ? ['frameHit', 3]
    : m.smash || m.hitQuality === 'power' || m.hitQuality === 'smashHit'
      ? ['fireHit', 3]
      : m.power > 0.55
        ? ['firmHit', 3]
        : m.hitQuality === 'perfect' || m.power > 0.3
          ? ['mediumHit', 6]
          : ['lightHit', 6];
  api.playPhoneSound('tennis', sounds.one(kind, n));
  if (sounds.ctx) sounds.slot(0.35 + 0.35 * Math.min(1, m.power)); // the crowd on the TV still steps back for a moment
}
$('.soundTarget').onclick = () => {
  near = !near;
  localStorage.setItem('tennis.phoneSound', near ? '1' : '0');
  phoneSoundButton();
  const m = { power: 0.7, hitQuality: 'good' };
  if (near) phoneHitSound(m);
  else sounds.contact(m);
};
$('.hand').onclick = () => {
  racket.lefty = !racket.lefty;
  localStorage.setItem('tennis.leftHanded', racket.lefty ? '1' : '0');
  hand();
};
export const startPlaying = () => {
  calib = null;
  button();
  api.allowDarkScreen?.(true);
  $('.seat').hidden = true;
  $('.points').innerHTML = '';
  title.textContent = t('play.swing');
  text.textContent = t('play.swingText');
  api.sendToTv({ type: 'ready', fresh });
  fresh = false;
};
let cancelStep = null,
  fresh = false;
// Before every match: in the menu the sensor rests or starts anew, then the old direction is worth nothing
export const alignRacket = () => racket.align();
// You can start without calibrating. The phone only has to know your hand once.
export const button = () => {
    $('.isNew').textContent = calib ? t('menu.cancel') : t('menu.calibrate');
    $('.inlet').hidden = !!calib || !state.inMenu || !!api.guest;
  },
  useForm = () => racket.use(Calibration.saved() || newForm()),
  knows = () => localStorage.getItem('tennis.leftHanded') !== null || !!Calibration.saved();
export function question(whenDone) {
  if (knows()) return whenDone();
  api.allowDarkScreen?.(false);
  clearTimeout(state.starting);
  $('.menu').hidden = center.hidden = $('.buttons').hidden = true;
  $('.question').hidden = false;
  for (const [q, l] of [
    ['.leftSide', true],
    ['.rightSide', false],
  ])
    $(q).onclick = () => {
      racket.lefty = l;
      localStorage.setItem('tennis.leftHanded', l ? '1' : '0');
      hand();
      api.haptics('tick');
      closeQuestion();
      center.hidden = false;
      whenDone();
    };
}
export const closeQuestion = () => {
  $('.question').hidden = true;
  $('.buttons').hidden = false;
};
function calibrate() {
  stopAiming();
  api.allowDarkScreen?.(false);
  const back = state.inMenu && !api.guest;
  clearTimeout(state.starting);
  $('.menu').hidden = true;
  center.hidden = false;
  racket.align();
  racket.form.seated = false;
  $('.seat').hidden = false;
  const done = (isNew) => {
    fresh = isNew;
    calib = null;
    button();
    $('.seat').hidden = true;
    $('.points').innerHTML = '';
    if (api.guest) {
      api.sendToTv({ type: 'calibrationDone' });
      if (inMatch) return startPlaying();
      if (isNew) api.haptics('perfect');
      title.textContent = isNew ? t('calibration.done') : t('guest.joined');
      text.textContent = t('guest.soon');
      return;
    }
    if (!back) return startPlaying();
    api.sendToTv({ type: 'calibrationDone' });
    showMenu();
  };
  cancelStep = () => {
    clearTimeout(calib.timer);
    useForm();
    done(false);
  };
  calib = new Calibration(
    racket,
    (k) => {
      title.textContent = k.headline;
      text.textContent = k.hint || k.text;
      $('.seat').textContent = k.freeSpot ? t('calibration.skip') : t('calibration.seated');
      $('.seat').hidden = !k.freeSpot && racket.form.seated;
      $('.points').innerHTML = Array.from(
        { length: k.from },
        (_, i) => `<i class="${i < k.points ? 'isOn' : ''}"></i>`,
      ).join('');
      if (k.value) api.haptics(k.nope ? 'frameHit' : 'swingHit', 0.8);
      api.sendToTv({ type: 'calibration', k });
    },
    () => done(true),
  );
  button();
}
$('.isNew').onclick = () => {
  if (calib) return cancelStep();
  if (!state.inMenu || api.guest) return calibrate();
  api.setMotion?.('raw');
  setTimeout(calibrate, 150);
}; // coming from the menu: motion data has to arrive again first
$('.seat').onclick = () => {
  if (!calib) return;
  if (calib.step > 1) return calib.goOn();
  racket.form.seated = true;
  calib.isNew();
};
// Racket pose for the TV. Moving fast: all 100 per second (guests 50), otherwise half. Holding still, almost everything is dropped, that saves battery.
let lastShown = null,
  skipped = 0;
function sendPose(tempo) {
  if ((api.guest || tempo < 1.5) && n++ % 2) return;
  const q = racket.pose(0.025);
  if (lastShown && skipped < 10 && Math.abs(q.reduce((s, x, i) => s + x * lastShown[i], 0)) > 0.9999976)
    return void skipped++; // turned by less than a quarter of a degree
  lastShown = [...q];
  skipped = 0;
  api.sendToTv({ type: 'pose', q: q.map((x) => Math.round(x * 1e4) / 1e4) });
}
// Motion data arrives: at this moment the phone points at the TV.
function catchData() {
  if (!here || samples < 12) return;
  here = false;
  racket.align();
  useForm();
}

export default {
  // d: three axes of the phone in the room (9), rotation in rad/s (3), acceleration without gravity in g (3), time in s
  onMotion(d) {
    racket.axes(d.slice(0, 3), d.slice(3, 6), d.slice(6, 9));
    racket.sample(
      d[9] * 57.29578,
      d[10] * 57.29578,
      d[11] * 57.29578,
      d[15] * 1000,
      Math.hypot(d[12], d[13], d[14]) * 9.81,
    );
    sendPose(Math.hypot(d[9], d[10], d[11]));
    if (samples < 12) {
      samples++;
      catchData();
    }
  },
  onMessage(m) {
    if (m.type === 'here') {
      here = true;
      state.reported = false;
      calib = null;
      button();
      closeQuestion();
      catchData();
    }
    if (api.guest && m.type === 'role') role(m);
    if (api.guest && m.type === 'afterPress') api.haptics('afterPress', m.strength);
    if (m.type === 'outcome') {
      api.allowDarkScreen?.(false);
      title.textContent = m.victory ? t('play.won') : t('play.lost');
      text.textContent = m.victory ? '' : t('menu.rematchQuestion');
      api.haptics(m.victory ? 'victory' : 'nope');
    }
    if (m.type === 'menu') {
      renderMenu(m);
      showMenu();
    }
    if (m.type === 'picture') {
      images.set(m.id, m.url);
      Object.values(headsOf).forEach(paint);
    }
    if (m.type === 'flight' && pending) pending.flight = { target: m.target, wish: m.wish };
    if (m.type === 'full') setTimeout(() => api.haptics('full'), 260);
    if (m.type === 'flight' && m.followUp) {
      text.textContent = t('comboCount', { combo: t(`combos.${m.followUp}`), count: m.combo });
      textHoldUntil = performance.now() + 1100;
      if (api.guest) setTimeout(() => api.haptics('afterPress', Math.min(1, 0.5 + 0.12 * m.combo)), 170);
    }
    if (m.type === 'toss') {
      title.textContent = m.attempt === 2 ? t('score.secondServe') : t('call.yourServe');
      text.textContent = m.attempt === 2 ? t('play.serveCalm') : t('play.serveSmash');
      textHoldUntil = performance.now() + 2500;
      api.haptics('strong');
    }
    if (m.type === 'hit' && pending) racket.hit(pending.shape);
    if ((m.type === 'hit' || m.type === 'miss') && pending)
      pending.verdict = m.type === 'hit' ? { hitQuality: m.hitQuality, ms: m.ms } : { missing: m.label };
    if (m.type === 'hit') {
      if (api.guest) api.haptics(m.hitQuality === 'power' ? 'fireHit' : m.hitQuality, Math.max(0.6, m.power));
      flash('hit ' + m.hitQuality);
      title.textContent = QUALITY[m.hitQuality];
      text.textContent =
        (m.dull ? (m.earlyAt ? t('bitEarly') + ', ' : t('bitLate') + ', ') : '') +
        (pending?.shape.kind ? KIND[pending.shape.kind] + ', ' : '') +
        t('power', { percent: Math.round(m.power * 100) });
      textHoldUntil = performance.now() + 900;
    }
    if (m.type === 'miss') {
      title.textContent = m.label;
      text.textContent = '';
    }
  },
  onSound({ name, a }) {
    try {
      if (near && name === 'contact' && a[0].self) return phoneHitSound(a[0]);
      if (name === 'music') return music?.setAll(...a);
      sounds[name]?.(...a);
    } catch {}
  },
  onRecenter() {
    racket.align();
  },
  dispose() {
    clearTimeout(timer);
    clearTimeout(state.starting);
    clearTimeout(calib?.timer);
    calib = null;
    sounds.ctx?.close().catch(() => {});
    stage.innerHTML = '';
  },
  _debug: {
    racket,
    get calib() {
      return calib;
    },
  },
};
