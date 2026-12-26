// In the game: the phone page of the game, points, dimming.
import { t } from '@console/i18n';
import { $, app, emit, feel, loadScript } from './bridge.js';
import { PAUSE, gameId, gameSheet, open } from './index.js';
import { touchedAt } from './taps.js';
import { sensor } from './motion.js';
import { state } from './state.js';

/* ---------- In the game ---------- */
$('hearts').innerHTML =
  '<svg viewBox="0 0 48 44"><path d="M24 41C10 31 3 23 3 14 3 7 8 3 14 3c4 0 8 2 10 6 2-4 6-6 10-6 6 0 11 4 11 11 0 9-7 17-21 27z"/></svg>'.repeat(
    3,
  );
export function gameStatus(m) {
  const z = $('points');
  z.querySelector('span').textContent = m.phase === 'ready' ? '' : m.points;
  $('hearts').hidden = m.phase !== 'running' || !!m.roster;
  [...$('hearts').children].forEach((e, i) => e.classList.toggle('gone', i < 3 - m.hearts));
  z.querySelector('small').textContent =
    m.phase === 'ready'
      ? t('common.holdAndSwing')
      : m.phase === 'over' && m.best
        ? t('game.yourRecord', { value: m.best })
        : '';
  $('again').hidden = m.phase !== 'over';
}
// If a game brings its own phone page it replaces the points display. Messages that come too early wait for it.
export let phoneGame = null,
  pending = [];
const phoneApi = {
  sendToTv: (m) => emit({ topic: 'gameMessage', m }),
  haptics: feel,
  setMotion: (kind) => {
    state.motionNeeded = { isOn: kind !== 'none', rawData: kind === 'raw' };
    if (gameId) sensor(state.motionNeeded.isOn, state.motionNeeded.rawData);
  },
  setInMenu: (on) => gameSheet.classList.toggle('inMenu', on),
  recenter: () => emit({ topic: 'recenter' }),
  allowDarkScreen: (on) => {
    state.wantsDark = on;
    savePower();
  },
  playPhoneSound: app && ((game, name) => app.postMessage({ topic: 'phoneSound', game, name })),
}; // The api for phone pages of games, see docs/creating-a-game.md
export async function openPanel(s) {
  $('panel').hidden = !s.hasPhonePage;
  $('points').hidden = s.hasPhonePage;
  $('again').hidden = true;
  gameSheet.querySelector('.recenterButton').hidden = s.motion === 'none';
  pending = [];
  if (!s.hasPhonePage) return;
  await loadScript(`games/${s.id}/phone.js`);
  if (gameId !== s.id || phoneGame) return;
  phoneGame = window.PHONE_GAMES[s.id]($('panel'), phoneApi);
  for (const m of pending) phoneGame.onMessage?.(m);
  pending = [];
}
export function closePanel() {
  phoneGame?.dispose();
  phoneGame = null;
  state.wantsDark = false;
  savePower();
  gameSheet.classList.remove('inMenu');
  pending = [];
}
/* Saving battery: during a rally everybody looks at the TV, so after a short time the phone turns black and almost dark. A short tap brings it back.
   During the pause the sensor rests. It keeps running slowly, otherwise the alignment with the TV would be lost. */
export function savePower() {
  const front = !!gameId && open.z === 1 && open.x > 0.98 && !document.hidden,
    rests = !!gameId && state.motionNeeded.rawData && open.z === PAUSE;
  if (rests !== state.sensorResting) {
    state.sensorResting = rests;
    app?.postMessage({ topic: 'sensorRest', isOn: rests });
  }
  if (!front || !state.wantsDark) {
    clearTimeout(state.darkTimer);
    state.darkTimer = 0;
    return setDark(false);
  }
  if (!state.dark && !state.darkTimer)
    state.darkTimer = setTimeout(() => {
      state.darkTimer = 0;
      setDark(true);
    }, 4000);
}
function setDark(on) {
  if (on === state.dark) return;
  state.dark = on;
  gameSheet.classList.toggle('darkness', on);
  app?.postMessage({ topic: 'darkness', isOn: on });
}
addEventListener(
  'touchend',
  () => {
    if (state.dark && performance.now() - touchedAt < 600) {
      setDark(false);
      savePower();
    }
  },
  { passive: true },
); // if the thumb rests longer while swinging it stays dark
window.motionData = (d) => {
  if (open.x > 0.98) phoneGame?.onMotion?.(d);
};
