// Without a motion sensor a finger moves the cursor.
import { $, clamp } from './bridge.js';
import { emit } from './connection.js';
import { state } from './state.js';

// Touch area: the whole area corresponds to the TV picture
export const surface = $('surface');
const canvas = surface.querySelector('canvas');
const paper = canvas.getContext('2d');
let trail = [],
  painting = 0;
export function onResize() {
  const d = Math.min(3, devicePixelRatio || 1);
  canvas.width = canvas.clientWidth * d;
  canvas.height = canvas.clientHeight * d;
  paper.setTransform(d, 0, 0, d, 0, 0);
}
function paint() {
  const t = performance.now();
  trail = trail.filter((p) => t - p.t < 200);
  paper.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  paper.lineCap = 'round';
  paper.strokeStyle = state.tint;
  for (let i = 1; i < trail.length; i++)
    if (!trail[i].isNew) {
      paper.globalAlpha = 1 - (t - trail[i].t) / 200;
      paper.lineWidth = 16 * paper.globalAlpha;
      paper.beginPath();
      paper.moveTo(trail[i - 1].x, trail[i - 1].y);
      paper.lineTo(trail[i].x, trail[i].y);
      paper.stroke();
    }
  paper.globalAlpha = 1;
  painting = trail.length ? requestAnimationFrame(paint) : 0;
}
export function finger(e, beginning) {
  e.preventDefault();
  const r = surface.getBoundingClientRect(),
    t = e.touches[0];
  if (!t) return;
  const x = t.clientX - r.left,
    y = t.clientY - r.top;
  if (beginning) state.isNew = true;
  trail.push({ x, y, t: performance.now(), isNew: state.isNew });
  emit({
    topic: 'z',
    directly: 1,
    x: +clamp((x / r.width) * 2.16 - 1.08, -1.2, 1.2).toFixed(4),
    y: +clamp(1.08 - (y / r.height) * 2.16, -1.2, 1.2).toFixed(4),
    t: Math.round(performance.now() * 10) / 10,
    isNew: state.isNew,
  });
  state.isNew = false;
  if (!painting) paint();
  surface.querySelector('p').style.opacity = 0;
}
surface.addEventListener('touchstart', (e) => finger(e, true), { passive: false });
