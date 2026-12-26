// Connection to the app, storage and the list of games.
import * as AVATAR_PARTS from '../../avatar/parts.js';

export const $ = (id) => document.getElementById(id),
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  { PARTS } = AVATAR_PARTS,
  param = new URLSearchParams(location.search),
  code = param.get('c') || '';
// The same page also runs inside the console app (app=1). There it has a motion sensor and real vibration, name and figure are already known.
export const app = param.has('app') ? window.webkit?.messageHandlers?.console || { postMessage() {} } : null,
  host = app ? param.get('h') : location.hostname,
  port = app ? 8771 : (+location.port || 80) + 1;
export const remember = (k, v) => {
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
