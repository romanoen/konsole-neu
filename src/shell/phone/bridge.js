// Connection to the app and to the TV page, storage, and the list of games.
import GAMES from '@console/games';

export const $ = (id) => document.getElementById(id);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const N = GAMES.length;
export const SELF = -1;
export const app = window.webkit?.messageHandlers?.console,
  radio = app ? null : new BroadcastChannel('console'); // without the app: a second page in the same browser is the TV
export const emit = (m) => (app ? app.postMessage(m) : radio.postMessage({ ...m, sender: 'phone' })),
  feel = (effect, strength = 1) => {
    if (app) app.postMessage({ topic: 'haptics', effect, strength });
  };
export const numberOf = (id) => GAMES.findIndex((s) => s.id === id),
  game = (id) => GAMES[numberOf(id)],
  remember = (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
  recall = (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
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
