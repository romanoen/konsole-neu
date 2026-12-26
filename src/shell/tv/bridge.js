// Connection to the app and to the phone page.
import GAMES from '@console/games';

export const $ = (id) => document.getElementById(id);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
const N = GAMES.length;
const app = window.webkit?.messageHandlers?.console;
export const radio = app ? null : new BroadcastChannel('console');
export const emit = (m) => (app ? app.postMessage(m) : radio.postMessage({ ...m, sender: 'tv' })),
  numberOf = (id) => GAMES.findIndex((s) => s.id === id);
