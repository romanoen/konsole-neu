import { t } from '@console/i18n';
import { api, stage } from '@console/game';
import { $ } from './ui.js';
import { camera, renderer, resize, saveEnergy, scene, stats } from './graphics.js';
import { Intro } from './intro.js';
import { cheerFor, sounds } from './atmosphere.js';
import { everyone, human, receiver } from './players.js';
import { bigScore, card, showCall, tag } from './hud.js';
import { poses, setPose } from './movement.js';
import { aiming, current, director, game, learned, learning, menu, onBeach, remember, setup, useTv } from './state.js';
import { endPoint } from './points.js';
import { aimsAt, applyShape, applySwing, onShape, onSwing, playShot, soundLead } from './swing.js';
import { frame, views } from './camera.js';
import { choice, chooseItem, onRoster, openMenu, sendOff, tellRole } from './menu-control.js';
import { begin, guestCalibration, guestDone, ready, showCalibration, withApp } from './calibration.js';

if (api.heat) saveEnergy(api.heat);
api.sendToPhone({ type: 'here' });
openMenu();
// "Start over" only restarts the music. Whoever taps something on the phone skips the intro.
if (!api.again) {
  $('tennis').classList.add('intro');
  const cheerIntro = () => {
    game.cheer = 1;
    cheerFor(true, 1.6);
    cheerFor(false, 1.6);
    for (const p of everyone) p.mood = { kind: 'cheering', T: game.T, large: false, duration: 1.5 };
  };
  game.intro = new Intro({
    beach: onBeach(),
    $,
    sounds,
    haptics: api.haptics,
    headline: cheerIntro,
    quiet: matchMedia('(prefers-reduced-motion: reduce)').matches,
    finished() {
      if (!game.intro.music) game.musicFresh = true;
      game.intro = null;
      $('tennis').classList.remove('intro');
      api.recenter?.();
    },
  });
} else game.musicFresh = true;

export default {
  onFrame() {
    frame(performance.now());
  },
  onResize() {
    resize();
  },
  onEnergy: saveEnergy,
  onMessage(m, from = 'self') {
    // In the browser guests swing with the finger (guest/index.js), with the app like the host (phone/index.js)
    if (m.type === 'pose') return setPose(m.q, from);
    if (m.type === 'ready') {
      ready.add(from);
      if (m.fresh) {
        learned(from).target.practiceSwings = [];
        learned(from).n = 0;
        if (from === 'self') {
          game.warmedUp = false;
          remember();
        }
        if (!game.hasRun) game.warm = 0;
      }
    }
    if (from !== 'self') {
      if (m.type === 'hello') {
        withApp[m.app ? 'add' : 'delete'](from);
        tellRole(from);
      }
      if (m.type === 'swing') applySwing(from + m.id, from);
      if (m.type === 'shape') applyShape(from + m.id, m.shape, from);
      if (m.type === 'target') aimsAt(from + m.id, m.swingPath, from);
      if (m.type === 'calibration') guestCalibration(from, m.k);
      if (m.type === 'calibrationDone') guestDone(from);
      if (m.type === 'ready') {
        guestDone(from);
        begin();
      }
      return;
    }
    if (menu.open && m.type === 'tug') return game.intro ? undefined : choice.drag(m.k);
    if (m.type === 'asking') $('menuHint').textContent = t('menu.lookAtPhone');
    if (m.type === 'choice') chooseItem(m);
    if (m.type === 'start') sendOff(!!m.warmUpFirst);
    if (m.type === 'swing') onSwing(m.id);
    if (m.type === 'shape') onShape(m.id, m.shape);
    if (m.type === 'target') aimsAt(m.id, m.swingPath);
    if (m.type === 'calibration') showCalibration(m.k);
    if (m.type === 'ready') begin();
    if (m.type === 'calibrationDone') {
      $('calibration').hidden = true;
      $('menu').hidden = !menu.open;
      tag(t('title'));
    }
  },
  onGuestInput(id, m) {
    if (m.m) this.onMessage(m.m, id);
  }, // the fast way without a detour over the host's phone
  onPlayers: onRoster,
  onTv: useTv,
  dispose() {
    remember();
    clearTimeout(card.a);
    clearTimeout(card.t);
    clearTimeout(bigScore.a);
    clearTimeout(bigScore.t);
    clearTimeout(endPoint.f);
    clearTimeout(showCall.t);
    clearTimeout(playShot.t);
    clearTimeout(endPoint.t);
    scene.traverse((o) => {
      o.geometry?.dispose();
      for (const x of [o.material].flat()) {
        x?.map?.dispose();
        x?.dispose?.();
      }
    });
    renderer.dispose();
    renderer.forceContextLoss();
    stage.innerHTML = '';
  },
  _debug: {
    get hit() {
      return game.hit;
    },
    poses,
    views,
    camera,
    game,
    director,
    aiming,
    get intro() {
      return game.intro;
    },
    endPoint,
    get me() {
      return game.me;
    },
    get foe() {
      return game.foe;
    },
    get everyone() {
      return everyone;
    },
    setup,
    menu,
    choice,
    onSwing,
    onShape,
    stats,
    learning,
    renderer,
    lead: soundLead,
    receiver,
    human,
    get learned() {
      return current().learned;
    },
  },
};
