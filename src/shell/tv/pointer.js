// Direction of the phone -> point on the screen, with the magnet.
import { clamp, numberOf } from './bridge.js';
import { cards } from './lineup.js';
import { H, W, pose } from './layout.js';
import { sparks } from './index.js';
import { state } from './state.js';

/* ---------- Direction of the phone -> point on the screen ---------- */
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  normalize = (a) => {
    const l = Math.hypot(...a) || 1;
    return a.map((x) => x / l);
  };
const ANGLES = Math.tan((20 * Math.PI) / 180); // this far you turn the phone from the middle to the edge
// One euro filter: a calm hand is smoothed strongly, fast movement gets through almost without delay
class Filter {
  constructor(min, beta) {
    this.min = min;
    this.beta = beta;
    this.reset();
  }
  reset() {
    this.x = null;
    this.d = 0;
  }
  a(f, dt) {
    const t = 1 / (2 * Math.PI * f);
    return 1 / (1 + t / dt);
  }
  next(x, dt) {
    if (this.x === null) return (this.x = x);
    const d = (x - this.x) / dt;
    this.d += this.a(1, dt) * (d - this.d);
    return (this.x += this.a(this.min + this.beta * Math.abs(this.d), dt) * (x - this.x));
  }
}
const smoothX = new Filter(1.6, 5);
const smoothY = new Filter(1.6, 5);
export const quickX = new Filter(5, 12);
export const quickY = new Filter(5, 12);
export const cursor = { x: 0, y: 0, zx: 0, zy: 0, pressure: 0, here: 0 };
export const trail = [];
let offsetGame = [0, 0],
  offset = [0, 0],
  lastTime = 0; // wish: the cursor should appear on this card as soon as there is fresh motion data
window.pointer = (v, t) => {
  const current = performance.now();
  state.latest.push([v, current]);
  while (current - state.latest[0][1] > 150) state.latest.shift();
  if (!state.axes && state.expectAim && state.activeGame && state.latest.length > 4) center();
  if (state.startCard && state.latest.length > 2) {
    const k = cards[numberOf(state.startCard)];
    state.startCard = null;
    center(k.x, k.y);
  }
  if (!state.axes) return;
  const foremost = Math.max(0.15, dot(v, state.axes.f));
  let x = dot(v, state.axes.r) / foremost / ANGLES - offset[0],
    y = ((dot(v, state.axes.u) / foremost / ANGLES) * W) / H - offset[1];
  const dt = clamp((t - lastTime) / 1000, 0.004, 0.1);
  lastTime = t;
  if (state.activeGame?.wantsCalmPointer?.() && pose.open > 0.98) {
    slips();
    return state.activeGame.onPointer?.(smoothX.next(x, dt), smoothY.next(y, dt), t);
  } // menu inside a game: calm pointer like on the start screen
  function slips() {
    for (const [i, w] of [
      [0, x],
      [1, y],
    ])
      if (Math.abs(w) > 1.35) offset[i] += w - Math.sign(w) * 1.35;
    x = clamp(x, -1.35, 1.35);
    y = clamp(y, -1.35, 1.35);
  }
  if (state.activeGame || state.gameId) {
    if (!state.activeGame || pose.open < 0.98) return; // In a game the whole arm movement counts, also beyond the edge. The reference slips only very slowly towards the middle, that evens out drift.
    x -= offsetGame[0];
    y -= offsetGame[1];
    if (Math.abs(x) < 1.6 && Math.abs(y) < 1.6) {
      offsetGame[0] += (x * dt) / 30;
      offsetGame[1] += (y * dt) / 30;
    }
    return state.activeGame.onPointer?.(quickX.next(clamp(x, -3, 3), dt), quickY.next(clamp(y, -3, 3), dt), t);
  }
  // Far beyond the edge the reference moves along, so the pointer is back at once when turning back
  slips();
  cursor.zx = clamp((smoothX.next(x, dt) + 1) / 2, 0, 1) * W;
  cursor.zy = clamp((1 - smoothY.next(y, dt)) / 2, 0, 1) * H;
};
// Where the phone points right now becomes the middle of the screen (or the point px, py). Averaged over a moment, so a wobble while swiping or tapping does not count.
export function center(px = W / 2, py = H / 2) {
  if (!state.latest.length) return;
  const f = normalize(state.latest.reduce((s, [v]) => s.map((x, i) => x + v[i]), [0, 0, 0])),
    r = normalize(cross(f, [0, 0, 1]));
  state.axes = { f, r, u: cross(r, f) };
  offset = [1 - (px / W) * 2, (py / H) * 2 - 1];
  offsetGame = [0, 0];
  for (const q of [smoothX, smoothY, quickX, quickY]) q.reset();
  cursor.x = cursor.zx = px;
  cursor.y = cursor.zy = py;
  cursor.pressure = 1;
  trail.length = 0;
  state.expectAim = false;
  if (!state.activeGame && !state.gameId) sparks(cursor.x, cursor.y, 14, 0.6);
}

export class Magnet {
  constructor() {
    this.reset();
  }
  reset() {
    this.x = this.y = this.vx = this.vy = 0;
    this.ax = null;
    this.f = undefined;
  }
  pull(x, y, fields, dt) {
    if (performance.now() < state.magnetOffUntil) {
      this.reset();
      return [x, y];
    }
    if (this.ax !== null && dt > 0) {
      const g = 1 - Math.exp(-dt * 16);
      this.vx += ((x - this.ax) / dt - this.vx) * g;
      this.vy += ((y - this.ay) / dt - this.vy) * g;
    }
    this.ax = x;
    this.ay = y;
    const R = W * 0.1,
      v = Math.hypot(this.vx, this.vy) || 1,
      prior = 0.11 * Math.max(0, 1 - (W * 0.16) / v),
      px = x + clamp(this.vx * prior, -W * 0.1, W * 0.1),
      py = y + clamp(this.vy * prior, -H * 0.1, H * 0.1); // Trembling is no intention: looking ahead starts only at some speed
    let best = null,
      d = R;
    for (const f of fields) {
      const q =
        Math.hypot(Math.max(0, Math.abs(px - f.x) - f.b / 2), Math.max(0, Math.abs(py - f.y) - f.h / 2)) -
        (f.id === this.f ? W * 0.016 : 0);
      if (q < d) {
        d = q;
        best = f;
      }
    }
    this.f = best?.id;
    let zx = 0,
      zy = 0;
    if (best) {
      const near = 1 - Math.max(0, d) / R,
        calm = 1 / (1 + (Math.hypot(this.vx, this.vy) / W / 0.45) ** 2),
        dx = clamp(x, best.x - best.b * 0.15, best.x + best.b * 0.15) - x,
        dy = best.y - y,
        l = Math.hypot(dx, dy) || 1,
        tug = Math.min(l * 0.7, W * 0.06) * near * calm;
      zx = (dx / l) * tug;
      zy = (dy / l) * tug;
    }
    const w = 1 - Math.exp(-dt * 14);
    this.x += (zx - this.x) * w;
    this.y += (zy - this.y) * w;
    return [x + this.x, y + this.y];
  }
}
export const magnet = new Magnet();
