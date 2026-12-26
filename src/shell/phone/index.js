import { t, translatePage } from '@console/i18n';
import GAMES from '@console/games';
import '../../shared/storage-migration.js';
import uiSounds from '../../shared/ui-sounds.js';
import { $, SELF, app, clamp, emit, feel, game, numberOf, radio, remember } from './bridge.js';
import { entry, planLineup, saveHistory, sendPlan } from './history.js';
import { HOLD_MS, atHome, pointOff, pointOn, showMode } from './cursor.js';
import { closeRoster, faces, guests, showRoster, toAll, toGuest, wobble } from './party.js';
import { nameField, openPart, part, showParts, updateOwnFigure } from './character.js';
import { closePanel, gameStatus, openPanel, pending, phoneGame, savePower } from './panel.js';
import { sensor } from './motion.js';
import { connectDrag, connectGrab, connectOpen, connectRelease, connectStep, openConnect } from './welcome.js';
import { state } from './state.js';
import { onShortTap, onTap } from './taps.js';

translatePage();

/* ---------- Five rules, the same everywhere ----------
   Swipe sideways: move the selection   Tap or swipe up: send to the TV   Hold the thumb: cursor   Pull down: one step out, in a game that fetches it from the TV back to the start screen. Pause is a button.
   Leaving a game halts it (resting). It only ends when another one starts or the TV is gone.
   ---------- Pose: these three numbers describe everything visible on both screens ----------
   place: -1 self, from 0 the row with all games   openness: 0 no game, 0.5 pause, 1 game in full screen   circleView: 1 means the sheet for friends is open
   tug is only the give when pulling down, it stays on the phone. The order of the games is decided when planning the row.
   The finger moves them directly. When it lets go a spring takes over its speed, and every movement can be grabbed again. */
export const PAUSE = 0.5;
const spring = (x, answer, damping) => {
  const w = (2 * Math.PI) / answer;
  return { x, v: 0, z: x, k: w * w, c: 2 * damping * w, isOn: false };
};
export const place = spring(0, 0.4, 0.92);
export const rosterView = spring(0, 0.44, 0.94);
export const open = spring(0, 0.5, 1);
const pull = spring(0, 0.38, 0.8);
const springs = [place, rosterView, open, pull];

let frameRequest = 0;
let lastFrame = 0;
export let finger = null;
export let active = 0;
export let gameId = null;
export let H = innerHeight;
let W = innerWidth;
let detent = 1;
const rubber = (x, reach) => reach * (1 - 1 / ((x * 0.55) / reach + 1));
export const startLoop = () => {
  if (!frameRequest) {
    lastFrame = performance.now();
    frameRequest = requestAnimationFrame(step);
  }
};
export const springTo = (s, z, v) => {
  s.z = z;
  if (v !== undefined) s.v = v;
  s.isOn = true;
  startLoop();
};
function step(t) {
  const dt = clamp((t - lastFrame) / 1000, 0.004, 0.034) / 4;
  lastFrame = t;
  for (const s of springs)
    if (s.isOn) {
      for (let i = 0; i < 4; i++) {
        s.v += ((s.z - s.x) * s.k - s.v * s.c) * dt;
        s.x += s.v * dt;
      }
      if (Math.abs(s.z - s.x) < 0.0008 && Math.abs(s.v) < 0.012) {
        s.x = s.z;
        s.v = 0;
        s.isOn = false;
      }
    }
  paint();
  if (springs.some((s) => s.isOn) || (finger?.what && finger.what !== 'cursorMode'))
    frameRequest = requestAnimationFrame(step);
  else {
    frameRequest = 0;
    onRest();
  }
}

/* ---------- Drawing: only moving and opacity ---------- */
const pages = GAMES.map((s, i) => {
    const k = document.createElement('section');
    k.className = 'page game';
    k.innerHTML = `<img src="games/${s.id}/tile.jpg" alt="" draggable="false" decoding="sync"><video src="games/${s.id}/tile.mp4" muted loop playsinline preload="metadata"></video><div><h2></h2><button class="large"></button></div>`;
    k.querySelector('h2').textContent = s.name;
    const b = k.querySelector('button');
    b.textContent = s.playable ? t('home.play') : t('home.comingSoon');
    if (!s.playable) b.classList.add('secondary');
    k.video = k.querySelector('video');
    k.picture = k.querySelector('img');
    k.video.onplaying = () => {
      if (state.lineup[active] === s.id) k.video.classList.add('shown');
    };
    k.onclick = () => {
      if (performance.now() - state.draggedAt > 300 && place.z >= 0) launchGame(state.lineup[place.z]);
    };
    $('world').insertBefore(k, $('topBar'));
    return k;
  }),
  pageOf = (id) => pages[numberOf(id)];
export const world = $('world');
const self = $('self');
const topBar = $('topBar');
export const mode = $('mode');
const pause = $('pause');
export const gameSheet = $('playing');
let sentAt = '';
let inGame = false;
let headingHome = false;
export let resting = null;
let askedToReplace = null; // headingHome: to the start screen without a detour over the pause. goal: which motion data the game needs right now
const FETCH_AT = 0.87; // from here you can feel it: letting go is enough
const DRAG_GAIN = 1.7; // when swiping up and down the picture runs ahead of the thumb, so a short way is enough
// Counted from where the finger touches down: a good tenth of the height or a short flick, no matter where it starts
const swiped = (gone, tempo) => (gone > H * 0.105 && tempo > -150) || (gone > 45 && tempo > 280);
function paint() {
  const o = place.x,
    g = open.x,
    u = rosterView.x,
    R = state.lineup.length,
    directly = starting || headingHome,
    gone = directly ? g : clamp(g * 2, 0, 1),
    cover = gone > 0.998 || u > 0.998,
    connectSheet = new Map([[self, SELF], ...state.lineup.map((id, i) => [pageOf(id), i])]);
  for (const k of [self, ...pages]) {
    const i = connectSheet.get(k),
      d = i === undefined ? 9 : i - o,
      here = Math.abs(d) < 0.999 && !cover;
    k.style.visibility = here ? 'visible' : 'hidden';
    if (here) {
      k.style.transform = `translate3d(${(d * W).toFixed(1)}px, 0, 0)`;
      if (k.picture)
        k.picture.style.transform = k.video.style.transform = `translate3d(${(-d * W * 0.24).toFixed(1)}px, 0, 0)`;
    }
  }
  const n = clamp(Math.round(o), SELF, R - 1);
  if (n !== active) {
    active = n;
    if (g < 0.5 && !state.shownNow) {
      feel('tick');
      uiSounds.tick();
    }
  }
  const start = clamp(1 + Math.min(0, o) * 2.5, 0, 1);
  topBar.style.opacity = start;
  topBar.style.visibility = start ? '' : 'hidden';
  mode.style.opacity = start;
  mode.style.pointerEvents = start > 0.5 ? '' : 'none';
  if (!state.tvReady) {
    $('tv').style.transform = `translate3d(${(Math.max(0, -o) * W).toFixed(1)}px, 0, 0)`;
  }
  // On start the picture flies out at the top to the TV, the game sheet follows directly. On the way back it comes down from the top again.
  const y = pull.x - u * 0.62 - gone * 1.01;
  world.style.transform = Math.abs(y) > 0.0005 ? `translate3d(0, ${(y * H).toFixed(1)}px, 0)` : '';
  world.style.opacity = clamp(1.25 - u, 0, 1);
  // From the pause upwards the game sheet moves, below that the pause itself
  sheet($('roster'), u, 0.9);
  sheet(pause, gameId && !directly ? clamp(g * 2, 0, 1) : 0, 0.95);
  sheet(gameSheet, directly ? g : clamp(g * 2 - 1, 0, 1), 0.9);
  const current = headingHome ? (g > FETCH_AT ? 1 : 0) : g > 0.72 ? 1 : g > 0.27 ? PAUSE : 0;
  if (finger?.what === 'open' && current !== detent) {
    feel('detent');
    uiSounds.detent?.();
  }
  detent = current;
  if (inGame !== g > 0.6) {
    inGame = g > 0.6;
    if (app) app.postMessage({ topic: 'screenEdge', isOn: inGame });
  }
  const m = `${o.toFixed(4)}|${g.toFixed(4)}|${u.toFixed(4)}`;
  if (m !== sentAt) {
    sentAt = m;
    emit({ topic: 'pose', place: o, open: g, rosterView: u, directly });
  }
  savePower();
}
function sheet(e, x, startAt) {
  const here = x > 0.002;
  e.style.visibility = here ? 'visible' : 'hidden';
  e.inert = x < startAt;
  if (here) e.style.transform = `translate3d(0, ${((1 - x) * 101).toFixed(2)}%, 0)`;
}
// When everything stands still the video on the front page plays. Not while moving, that keeps the movement smooth.
export function pauseClips() {
  for (const k of pages)
    if (!k.video.paused || k.video.classList.contains('shown')) {
      k.video.pause();
      k.video.classList.remove('shown');
    }
}
function onRest() {
  if (open.x === 1) {
    headingHome = false;
    if (starting) {
      starting = false;
      entry(gameId).lastTime = Date.now();
      saveHistory();
      planLineup();
      place.x = place.z = state.lineup.indexOf(gameId);
      paint();
    }
    return;
  } // from now on the game is at the front of the row
  if (open.x || rosterView.x) return;
  headingHome = false;
  if (gameId) {
    resting = gameId;
    gameId = null;
    if (state.tvReady) {
      emit({ topic: 'suspend' });
      toAll({ topic: 'halted', isOn: true });
      sendPlan();
      showButtons();
    } else endResting();
  }
  world.inert = false;
  if (state.shownNow) return;
  if (!finger) sensor(false);
  if (state.always) pointOn();
  else if (active >= 0)
    pageOf(state.lineup[active])
      .video?.play()
      .catch(() => {});
  updateOwnFigure();
}

/* ---------- Where to ---------- */
export let starting = false;
export function endResting() {
  if (!resting) return;
  resting = askedToReplace = null;
  closePanel();
  emit({ topic: 'gameOver' });
  toAll({ topic: 'goHome' });
  showButtons();
}
function showButtons() {
  GAMES.forEach((s, i) => {
    pages[i].querySelector('button').textContent =
      s.id === resting
        ? t('home.resume')
        : s.id === askedToReplace
          ? t('home.quitQuestion', { game: game(resting).name })
          : s.playable
            ? t('home.play')
            : t('home.comingSoon');
  });
}
const goTo = (i, v) => {
  if (askedToReplace) {
    askedToReplace = null;
    showButtons();
  }
  pauseClips();
  if (i !== SELF) openPart(null);
  springTo(place, clamp(i, SELF, state.lineup.length - 1), v);
};
// Reports whether it starts. If another game is still waiting it asks first.
function launchGame(id) {
  const s = game(id),
    resume = resting === id;
  if (!s.playable) {
    feel('nope');
    emit({ topic: 'soon', id });
    wobble(pages[numberOf(id)].querySelector('div'));
    return false;
  }
  if (!state.tvReady) {
    openConnect('stepList');
    return false;
  }
  if (gameId) return false;
  pointOff();
  if (resting && !resume && askedToReplace !== id) {
    askedToReplace = id;
    showButtons();
    feel('nope');
    emit({ topic: 'tell', text: t('home.stillPaused', { game: game(resting).name }) });
    return false;
  }
  if (!resume) endResting();
  askedToReplace = null;
  gameId = id;
  starting = true;
  pauseClips();
  world.inert = true;
  if (resume) {
    // The sensor was off. With fresh data it is aligned again as soon as the countdown is over.
    resting = null;
    const countUp = state.motionNeeded.isOn;
    sensor(state.motionNeeded.isOn, state.motionNeeded.rawData);
    emit({ topic: 'game', id, resume: true, needsMotion: countUp });
    toAll({ topic: 'halted', isOn: false });
    if (countUp)
      setTimeout(() => {
        if (gameId !== id) return;
        if (state.motionNeeded.rawData) phoneGame?.onRecenter?.();
        else emit({ topic: 'recenter' });
      }, 2300);
  } else {
    state.motionNeeded = { isOn: s.motion !== 'none', rawData: s.motion === 'raw' };
    sensor(state.motionNeeded.isOn, state.motionNeeded.rawData);
    openPanel(s);
    if (s.motion !== 'none') emit({ topic: 'expectAim' });
    emit({ topic: 'game', id });
    toAll({ topic: 'game', id });
    gameStatus({ points: 0, hearts: 3, phase: 'ready' });
    pause.querySelector('small').textContent = s.name;
    pause.querySelector('.front').textContent = s.hasMenu ? t('pause.gameMenu', { game: s.name }) : t('pause.restart');
  }
  showButtons();
  feel('strong');
  uiSounds.open();
  springTo(open, 1);
  return true;
}
// When the game sheet is grabbed the start is over: from now on the pause lies below it.
function settle() {
  starting = headingHome = false;
  rosterView.x = rosterView.z = rosterView.v = 0;
  rosterView.isOn = false;
  if (gameId) place.x = place.z = state.lineup.indexOf(gameId);
}
function snapTo(z, v) {
  if (z !== open.z) {
    if (z === 1) {
      uiSounds.open();
      feel('strong');
    } else {
      uiSounds.downward();
      feel(z ? 'detent' : 'downward');
      if (!z) emit({ topic: 'leaving' });
    }
  }
  springTo(open, z, v);
}

/* ---------- Finger ---------- */
addEventListener(
  'touchstart',
  (e) => {
    uiSounds.unlock();
    if (e.touches.length > 1) {
      if (finger && !finger.what) clearTimeout(finger.timer);
      return;
    }
    const t = e.touches[0];
    clearTimeout(finger?.timer);
    if (connectOpen) {
      if (e.target !== $('connectName')) $('connectName').blur();
      const li = e.target.closest('.list');
      finger =
        li && li.scrollHeight > li.clientHeight
          ? null
          : {
              x: t.clientX,
              y: t.clientY,
              trail: [[performance.now(), t.clientX, t.clientY]],
              what: null,
              fromWhere: true,
            };
      return;
    }
    if (e.target !== nameField) nameField.blur();
    const g = (finger = {
      x: t.clientX,
      y: t.clientY,
      x0: t.clientX,
      y0: t.clientY,
      trail: [[performance.now(), t.clientX, t.clientY]],
      what: null,
      phoneGame: e.target === nameField,
      ownFlag: !!e.target.closest('[data-finger]'),
    });
    // In the middle of a movement: stop and hold it
    if (rosterView.isOn && rosterView.x > 0.03 && rosterView.x < 0.97 && open.x < 0.02) return grab('rosterView', t);
    if (place.isOn && !state.shownNow && Math.abs(place.v) > 0.6 && rosterView.x < 0.02 && open.x < 0.02)
      return grab('place', t);
    // In "always" mode every touch freezes the selection, otherwise the tap would shake it
    if (state.shownNow) return pointOff();
    // The sensor already runs from the touch on, so the cursor is there immediately after holding
    if (!state.always && atHome() && e.target.closest('.game')) {
      sensor(true);
      g.timer = setTimeout(() => {
        if (finger !== g || g.what || g.ignored || !pointOn()) return;
        g.what = 'cursorMode';
        feel('strong');
        uiSounds.choice();
      }, HOLD_MS);
    }
  },
  { passive: true },
);
function grab(what, t) {
  clearTimeout(finger.timer);
  finger.what = what;
  finger.x0 = t.clientX;
  finger.y0 = t.clientY;
  const s = { place, open, rosterView, tug: pull, launch: pull }[what];
  s.isOn = false;
  s.v = 0;
  finger.s = s;
  finger.from = s.x;
  pauseClips();
  startLoop();
}
addEventListener(
  'touchmove',
  (e) => {
    if (!finger) return;
    const t = e.touches[0];
    if (finger.what === 'cursorMode') {
      state.draggedAt = performance.now();
      return e.preventDefault();
    }
    if (!finger.what) {
      const dx = t.clientX - finger.x,
        dy = t.clientY - finger.y;
      if (Math.hypot(dx, dy) < 8 || finger.ignored) return;
      const sink = Math.abs(dy) > Math.abs(dx),
        downward = sink && dy > 0;
      clearTimeout(finger.timer);
      if (open.x > 0.9 && downward && !finger.ownFlag && dy < 26) return; // in a game only a clear pull counts, the thumb slips while swinging
      let what = null;
      if (finger.fromWhere) {
        if (downward && connectStep !== 'here') what = 'connectSheet';
      } else if (open.x > 0.9) {
        if (downward && !finger.ownFlag && gameId && open.z === 1) what = 'goHome';
      } else if (open.x > 0.2) {
        if (sink) what = 'open';
      } else if (rosterView.x > 0.9) {
        if (downward) what = 'rosterView';
      } else if (!sink) what = finger.phoneGame ? null : 'place';
      else if (downward) what = 'tug';
      else if (place.x > -0.4 && !gameId && !starting) what = 'launch';
      if (!what) {
        finger.ignored = true;
        return;
      }
      if (what === 'open') settle();
      if (what === 'goHome') {
        settle();
        headingHome = true;
        what = 'open';
      }
      what === 'connectSheet' ? connectGrab(t) : grab(what, t);
    }
    e.preventDefault();
    state.draggedAt = performance.now();
    finger.trail.push([state.draggedAt, t.clientX, t.clientY]);
    while (state.draggedAt - finger.trail[0][0] > 90 && finger.trail.length > 2) finger.trail.shift();
    const dx = t.clientX - finger.x0,
      dy = t.clientY - finger.y0;
    if (finger.what === 'connectSheet') return connectDrag(dy);
    if (finger.what === 'place') {
      const x = finger.from - dx / W;
      place.x =
        x < SELF
          ? SELF - rubber(SELF - x, 0.22)
          : x > state.lineup.length - 1
            ? state.lineup.length - 1 + rubber(x - state.lineup.length + 1, 0.22)
            : x;
    }
    if (finger.what === 'rosterView') rosterView.x = clamp(finger.from - dy / (H * 0.9), 0, 1);
    if (finger.what === 'launch') {
      const k = clamp((-dy * DRAG_GAIN) / H, 0, 1);
      pull.x = -(state.tvReady && game(state.lineup[place.z])?.playable ? k : rubber(k, 0.14));
    } // the picture hangs on the finger and goes up to the TV
    if (finger.what === 'tug') pull.x = dy > 0 ? rubber(dy / H, 0.14) : 0;
    if (finger.what === 'open')
      open.x = headingHome
        ? clamp(finger.from - (dy * DRAG_GAIN) / H, 0.03, 1)
        : clamp(finger.from - dy / (H * 1.15), 0.03, 1);
  },
  { passive: false },
);
addEventListener('touchend', (e) => {
  if (e.touches.length) return;
  const g = finger;
  finger = null;
  if (!g) return;
  clearTimeout(g.timer);
  if (!g.what) {
    if (!g.fromWhere)
      setTimeout(() => {
        if (!finger && !frameRequest) onRest();
      }, 350);
    return;
  } // the tap itself arrives first
  state.draggedAt = performance.now();
  if (g.what === 'cursorMode') {
    pointOff();
    feel('jolt', 0.8);
    return startLoop();
  }
  const a = g.trail[0],
    b = g.trail.at(-1),
    dt = state.draggedAt - b[0] > 80 ? 0 : (b[0] - a[0]) / 1000,
    vx = dt > 0.004 ? (b[1] - a[1]) / dt : 0,
    vy = dt > 0.004 ? (b[2] - a[2]) / dt : 0;
  if (g.what === 'connectSheet') return connectRelease(g, vy);
  if (g.what === 'place') {
    const v = clamp(-vx / W, -11, 11),
      s = Math.round(g.from),
      target =
        Math.abs(v) > 0.55
          ? v > 0
            ? Math.max(s + (g.from > s - 0.05 ? 1 : 0), Math.ceil(place.x))
            : Math.min(s - (g.from < s + 0.05 ? 1 : 0), Math.floor(place.x))
          : Math.round(place.x);
    return goTo(target, v);
  }
  if (g.what === 'rosterView') {
    const v = clamp(-vy / (H * 0.9), -9, 9);
    return (Math.abs(v) > 0.5 ? v > 0 : rosterView.x > 0.68) ? springTo(rosterView, 1, v) : closeRoster(v);
  }
  // Pulling down: at "self" first out of the selection, then to the games. On the start screen there is no further way out, the picture only gives a little.
  if (g.what === 'tug') {
    springTo(pull, 0, clamp(vy / H, 0, 1.2));
    if (place.z === SELF && (pull.x > 0.055 || vy > 500)) {
      if (part) $('finished').onclick();
      else {
        feel('detent');
        uiSounds.downward();
        goTo(0);
      }
    }
    return;
  }
  if (g.what === 'launch') {
    const x = -pull.x,
      v = clamp(-vy / H, 0, 7);
    if (swiped(g.y - b[2], -vy) && place.z >= 0 && launchGame(state.lineup[place.z])) {
      pull.x = pull.z = pull.v = 0;
      pull.isOn = false;
      open.x = x;
      open.v = v;
    } else springTo(pull, 0, 0);
    return;
  }
  // From the game to home: a short pull or a flick, otherwise it springs back
  if (headingHome) {
    const v = clamp(-vy / H, -6, 6);
    return snapTo(swiped(b[2] - g.y, vy) ? 0 : 1, v);
  }
  // Two detents: a short pull leads to the pause, a long or strong one to the start screen
  const v = clamp(-vy / (H * 1.15), -6, 6),
    connectSheet = open.x + v * 0.18;
  snapTo(connectSheet > 0.78 ? 1 : connectSheet > 0.34 ? PAUSE : 0, v);
});
addEventListener('touchcancel', () => {
  const g = finger;
  finger = null;
  if (!g) return;
  clearTimeout(g.timer);
  if (g.what === 'cursorMode') pointOff();
  else if (g.what === 'connectSheet') return connectRelease(g, -999);
  else if (g.what)
    return springTo(g.s, g.what === 'place' ? clamp(Math.round(place.x), SELF, state.lineup.length - 1) : g.s.z, 0);
  if (!g.fromWhere) startLoop();
});
$('toSelf').onclick = onTap(() => goTo(SELF));
$('toGames').onclick = onTap(() => goTo(0));
$('roster').querySelector('.comeBack').onclick = onTap(() => closeRoster(-1));
gameSheet.querySelector('.pauseButton').onclick = onShortTap(() => {
  settle();
  snapTo(PAUSE);
});
for (const b of mode.querySelectorAll('button'))
  b.onclick = onTap(() => {
    state.always = b.dataset.m === 'always';
    remember('player.cursor', b.dataset.m);
    pointOff();
    showMode();
    uiSounds.choice();
    feel('strong');
    startLoop();
  });
showMode();
pause.querySelector('.resume').onclick = onTap(() => snapTo(1));
pause.querySelector('.leave').onclick = onTap(() => snapTo(0));
pause.querySelector('.front').onclick = onTap(() => {
  const s = game(gameId);
  closePanel();
  openPanel(s);
  gameStatus({ points: 0, hearts: 3, phase: 'ready' });
  emit({ topic: 'restart', id: gameId });
  toAll({ topic: 'game', id: gameId });
  snapTo(1);
});
addEventListener('keydown', (e) => {
  if (e.target === nameField || rosterView.x > 0.5 || open.x > 0.2) return;
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (d) goTo(Math.round(place.z) + d);
});
window.receive = (m) => {
  if (m.topic === 'tv-here') televisions(true);
  if (m.topic === 'tv-gone') televisions(false);
  if ((m.topic === 'hover' && state.shownNow && m.id) || m.topic === 'picked') {
    const i = state.lineup.indexOf(m.id);
    if (m.topic === 'hover') uiSounds.tick();
    if (i >= 0 && i !== place.z && atHome()) goTo(i);
  } // the app triggers the vibration for this directly
  if (m.topic === 'highscore' && gameId) {
    const e = entry(gameId),
      alt = e.best?.value || 0;
    if (m.plus || m.value > alt) {
      e.best = { value: m.plus ? alt + m.value : m.value };
      saveHistory();
      sendPlan();
    }
  }
  if (m.topic === 'face') {
    faces[m.id] = m.picture;
    if (m.id === 'self') $('toSelf').style.backgroundImage = `url(${m.picture})`;
    showRoster();
  }
  if (m.topic === 'scoreState' && gameId) gameStatus(m);
  if (m.topic === 'soundKit') {
    if (m.name === 'game') phoneGame?.onSound?.(m.value);
    else uiSounds[m.name]?.(m.value);
  }
  if (m.topic === 'gameMessage' && m.forWhom && m.forWhom !== 'self') {
    const g = guests.get(m.forWhom);
    if (g && !g.gone) toGuest(g.network, { topic: 'gameMessage', m: m.m });
  } else if (m.topic === 'gameMessage') {
    if (phoneGame) phoneGame.onMessage?.(m.m);
    else pending.push(m.m);
  }
};
planLineup();
showParts();
televisions(false);
openConnect();
addEventListener('resize', () => {
  if (document.activeElement === nameField) return;
  H = innerHeight;
  W = innerWidth;
  paint();
}); // the keyboard should not move anything
startLoop();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearTimeout(finger?.timer);
    finger = null;
    pointOff();
    pauseClips();
    if (open.z === 1 && gameId) {
      settle();
      open.x = open.z = PAUSE;
      open.isOn = false;
      paint();
    }
  } else if (!frameRequest) onRest();
  updateOwnFigure();
});
if (radio) {
  radio.onmessage = (e) => {
    if (e.data.sender === 'tv') receive(e.data);
  };
  emit({ topic: 'phone-here' });
}
