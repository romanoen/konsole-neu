// The pages: start, waiting, game.
import { t } from '@console/i18n';
import { $, app } from './bridge.js';
import { showFigure } from './character.js';
import { closePanel } from './index.js';
import { state } from './state.js';

/* ---------- Pages ---------- */
export let page = 'start';
export function showAll(s) {
  page = s;
  for (const e of ['start', 'waiting', 'game']) $(e).hidden = e !== s;
  showFigure();
}
export function showWait(title, text, button = true) {
  $('waiting').querySelector('h1').textContent = title;
  $('waiting').querySelector('p').textContent = text;
  $('changeSelf').hidden = !button || !!app;
  showAll('waiting');
}
export const goHome = () => {
  closePanel();
  state.gameId = null;
  showWait(t('guest.joinedTitle'), t('guest.joinedText'));
};
