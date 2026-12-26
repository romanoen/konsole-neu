// The bar at the top.
import { language, t } from '@console/i18n';
import { $ } from './bridge.js';
import { greeting } from './layout.js';
import { state } from './state.js';

/* ---------- Bar ---------- */
export const right = document.querySelector('#bar .rightSide');
export function name(n) {
  n = (n || '').trim();
  $('greeting').lastChild.textContent = n ? t('home.welcomeName', { name: n }) : t('home.welcome');
  $('selfText').firstChild.textContent = n || t('home.thisIsYou');
  greeting.wideness = $('greeting').offsetWidth;
  state.idle = false;
}
export function battery(m) {
  const a = $('battery');
  a.hidden = !(m.level >= 0);
  const pz = Math.round(m.level * 100);
  a.querySelector('span').textContent = pz + ' %';
  $('cell').firstChild.style.width = Math.max(6, pz) + '%';
  a.classList.toggle('charging', !!m.charging);
  a.classList.toggle('low', pz <= 20 && !m.charging);
}
export const timeOfDay = () => {
  $('timeOfDay').textContent = new Date().toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });
};
