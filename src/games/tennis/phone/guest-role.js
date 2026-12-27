// What guests with the app see until their match starts.
import { t } from '@console/i18n';
import { api } from '@console/game';
import { $, center, text, title } from './ui.js';
import { alignRacket, calib, closeQuestion, knows, question, startPlaying, useForm } from './index.js';
import { side } from './menu.js';
import { state } from './state.js';

/* As a guest with the app: no menu, the host decides. Calibration already happens while the host is still choosing. */
export let inMatch = false;
let roleNow = null;
const start = () => {
  inMatch = true;
  clearTimeout(state.starting);
  title.textContent = t('guest.pointAtTv');
  text.textContent = t('guest.pointAndTap');
  center.classList.add('aim');
  // The tap says for sure that the phone points at the TV. The match waits for it, but not forever.
  const go = () => {
    clearTimeout(state.starting);
    stopAiming();
    alignRacket();
    api.haptics('strong');
    startPlaying();
  };
  center.onclick = go;
  state.starting = setTimeout(go, 20000);
};
export const stopAiming = () => {
  center.onclick = null;
  center.classList.remove('aim');
};
export function role(m) {
  roleNow = m;
  if (m.menu || !m.joined) {
    if (center.onclick) clearTimeout(state.starting);
    stopAiming();
  }
  if (!state.reported) {
    state.reported = true;
    api.sendToTv({ type: 'hello', app: true });
  } // the first message may have come before the game was loaded on the TV
  if (!$('.question').hidden) {
    if (m.joined) return;
    closeQuestion();
  }
  side(false);
  const withOthers = m.playsBoth ? t('guest.playsBoth') : m.partner ? t('guest.withPartner', { name: m.partner }) : '';
  if (m.menu) inMatch = false;
  if (!m.joined) {
    inMatch = false;
    if (!calib) {
      title.textContent = t('guest.watch');
      text.textContent = m.menu ? t('guest.noSeat') : t('guest.nextMatch');
    }
    return;
  }
  if (calib || inMatch) return void (calib && !m.menu && (inMatch = true));
  useForm();
  if (!knows()) return question(() => role(roleNow));
  if (m.menu) {
    title.textContent = t('guest.joined');
    text.textContent = withOthers + t('guest.soon');
  } else start();
}
// After the tap there is a moment to point the phone at the TV again
export const startPlay = () => {
  if (!knows()) api.sendToTv({ type: 'asking' });
  question(() => {
    api.sendToTv({ type: 'start', warmUpFirst: state.extra });
    state.extra = false;
    side(false);
    title.textContent = t('play.pointAtTv');
    text.textContent = t('play.holdLikeGrip');
    clearTimeout(state.starting);
    state.starting = setTimeout(() => {
      alignRacket();
      useForm();
      startPlaying();
    }, 1500);
  });
};
