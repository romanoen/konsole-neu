// What was played last, best results, playing time. Only stored on this phone.
import { language, t } from '@console/i18n';
import GAMES from '@console/games';
import { emit, recall, remember } from './bridge.js';
import { gameId, open, resting } from './index.js';
import { state } from './state.js';

/* ---------- History: what was played last, best results, playing time. Only stored on this phone. ---------- */
let history = {};
try {
  history = JSON.parse(recall('player.history')) || {};
} catch {}
if (!history.fruit?.best && +recall('fruit.best'))
  history.fruit = { ...history.fruit, best: { value: +recall('fruit.best') } };
export const entry = (id) => (history[id] ||= {}),
  saveHistory = () => remember('player.history', JSON.stringify(history));
function formatDay(day) {
  const midnight = (x) => new Date(x).setHours(0, 0, 0, 0),
    n = Math.round((midnight(Date.now()) - midnight(day)) / 864e5);
  return n <= 0
    ? t('history.today')
    : n === 1
      ? t('history.yesterday')
      : n < 7
        ? t('history.daysAgo', { count: n })
        : new Date(day).toLocaleDateString(language, { day: 'numeric', month: 'long' });
}
function formatDuration(s) {
  const m = Math.max(1, Math.round(s / 60));
  return m < 60
    ? t('history.minutes', { count: m })
    : t(m % 60 ? 'history.hoursMinutes' : 'history.hours', { hours: Math.floor(m / 60), minutes: m % 60 });
}
// What the record of a game counts is part of its language pack (info.record), only the number is stored
const recordText = (id, value) => t(`games.${id}.record.value`, { count: value });
export function planLineup() {
  const last = GAMES.filter((s) => history[s.id]?.lastTime)
    .sort((a, b) => history[b.id].lastTime - history[a.id].lastTime)
    .map((s) => s.id);
  state.lineup = [
    ...last,
    ...GAMES.filter((s) => s.playable && !last.includes(s.id)).map((s) => s.id),
    ...GAMES.filter((s) => !s.playable).map((s) => s.id),
  ]; // played last, then the rest, at the end what is still to come
  sendPlan(last.length);
}
let lastAmount = 0;
export function sendPlan(n = lastAmount) {
  lastAmount = n;
  const info = {};
  for (const s of GAMES) {
    const v = history[s.id];
    if (v?.lastTime)
      info[s.id] = {
        facts: [
          [t('history.last'), formatDay(v.lastTime)],
          ...(v.best ? [[t(`games.${s.id}.record.label`), recordText(s.id, v.best.value)]] : []),
          ...(v.secs > 30 ? [[t('history.played'), formatDuration(v.secs)]] : []),
        ],
        record: v.best ? t(`games.${s.id}.record.short`, { value: recordText(s.id, v.best.value) }) : '',
      };
  }
  emit({ topic: 'lineup', lineup: state.lineup, lastTime: n, info, halted: resting });
}
setInterval(() => {
  if (open.x === 1 && gameId && !document.hidden) {
    entry(gameId).secs = (history[gameId].secs || 0) + 5;
    saveHistory();
  }
}, 5000);
