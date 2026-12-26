// Cursor: it hangs on the thumb, not on a screen.
import { t } from '@console/i18n';
import { emit } from './bridge.js';
import { gameId, mode, open, pauseClips, place, rosterView, starting } from './index.js';
import { sensor } from './motion.js';
import { connectOpen } from './welcome.js';
import { state } from './state.js';

export const HOLD_MS = 260;
export const atHome = () =>
  state.tvReady &&
  !connectOpen &&
  !gameId &&
  !starting &&
  open.z === 0 &&
  open.x < 0.01 &&
  rosterView.z === 0 &&
  rosterView.x < 0.01 &&
  place.z >= 0;
export function pointOn() {
  if (state.shownNow || !atHome()) return false;
  state.shownNow = true;
  pauseClips();
  sensor(true);
  emit({ topic: 'cursorMode', isOn: true, id: state.lineup[place.z] });
  return true;
}
export function pointOff() {
  if (!state.shownNow) return;
  state.shownNow = false;
  emit({ topic: 'cursorMode', isOn: false });
  sensor(false);
}
export function showMode() {
  mode.querySelector('p').textContent = state.always ? t('cursor.turnToTv') : t('cursor.holdAndPoint');
  for (const b of mode.querySelectorAll('button')) {
    b.classList.toggle('isOn', (b.dataset.m === 'always') === state.always);
    b.setAttribute('aria-pressed', (b.dataset.m === 'always') === state.always);
  }
}
