// Loads, starts, pauses and quits games.
import { $, emit } from './bridge.js';
import { images, roster } from './party.js';
import { Magnet, center, quickX, quickY } from './pointer.js';
import { state } from './state.js';

/* ---------- Games: load, start, quit ---------- */
const scripts = {};
export const loadScript = (src) =>
  (scripts[src] ||= new Promise((ok, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => {
      delete scripts[src];
      reject(new Error(src));
    };
    document.head.append(s);
  }));
// suspendedGame: the game is halted while you are on the start screen. It gets no frames any more and therefore stands still. Its stage lies small on its own card.
// seamless: the stage has run before and stays visible on the way between card and full screen.
export let loading = false,
  suspendedGame = null;
export const stage = $('stage');
export const api = {
  createMagnet: () => new Magnet(),
  highscore: (value, plus = false) => emit({ topic: 'highscore', value, plus }),
  haptics: (effect, strength = 1) => emit({ topic: 'haptics', effect, strength }),
  sendToPhone: (m, to) => emit({ topic: 'gameMessage', m, forWhom: to }),
  players: () => roster,
  faceOf: (id) => images[id] || '',
  playSound: (name, value) => emit({ topic: 'soundKit', name, value: value }),
  showStatus: (m) => emit({ topic: 'scoreState', ...m }),
};
// After an intro people look at the TV: align once more, if that has only happened in passing so far
api.recenter = () => {
  if (state.automatic && state.latest.length && performance.now() - state.latest.at(-1)[1] < 200) {
    center();
    state.automatic = false;
  }
};
// The game is only built once its card fills the screen. That way the short effort falls on a still picture.
export async function launchGame(id) {
  loading = true;
  try {
    await loadScript('vendor/three.js');
    await loadScript(`games/${id}/tv.js`);
    if (state.gameId === id) {
      quickX.reset();
      quickY.reset();
      state.activeGame = window.TV_GAMES[id](stage, api);
      state.done = 0;
      stage.style.visibility = 'visible';
    }
  } finally {
    loading = false;
  }
}
export function pauseGame() {
  suspendedGame = state.activeGame ? { id: state.gameId, runtime: state.activeGame } : null;
  state.activeGame = null;
  state.gameId = null;
  state.wasOpen = false;
  state.idle = false;
}
export function resumeGame(m) {
  state.gameId = m.id;
  state.activeGame = suspendedGame.runtime;
  suspendedGame = null;
  state.wasOpen = false;
  state.seamless = true;
  state.done = 0.99;
  state.countingDown = m.needsMotion ? 2.1 : 0;
  quickX.reset();
  quickY.reset();
  stage.style.visibility = 'visible';
  state.idle = false;
}
export function finishGame() {
  state.activeGame?.dispose();
  suspendedGame?.runtime.dispose();
  state.activeGame = suspendedGame = null;
  state.seamless = false;
  state.countingDown = 0;
  state.gameId = null;
  state.done = 0;
  state.wasOpen = false;
  stage.style.visibility = 'hidden';
}
