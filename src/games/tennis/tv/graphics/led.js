// The LED strips around the court.
import { FONT, emblem, mapMat } from './base.js';
import { panelBoard } from './scoreboard.js';

/* ---------- LED strips ---------- */
const led = document.createElement('canvas');
led.width = 2048;
led.height = 96;
export const ledTex = new THREE.CanvasTexture(led);
ledTex.colorSpace = THREE.SRGBColorSpace;
ledTex.wrapS = THREE.RepeatWrapping;
ledTex.anisotropy = 4;
export let ledSpeed = 0.012;
const SEG = [
  ['#1238a8', '#2f74ff'],
  ['#0a8f9c', '#22d3d6'],
  ['#e2571e', '#ff9a3c'],
  ['#1238a8', '#2f74ff'],
  ['#0a8f9c', '#22d3d6'],
  ['#1238a8', '#2f74ff'],
  ['#e2571e', '#ff9a3c'],
  ['#0a8f9c', '#22d3d6'],
];
export function board(text, hot = false) {
  panelBoard(null, hot ? text : '');
  const g = led.getContext('2d'),
    n = hot ? 4 : 8,
    w = 2048 / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = hot ? (i % 2 ? SEG[2] : SEG[0]) : SEG[i];
    const r = g.createLinearGradient(i * w, 0, (i + 1) * w, 0);
    r.addColorStop(0, a);
    r.addColorStop(0.75, b);
    r.addColorStop(1, a);
    g.fillStyle = r;
    g.fillRect(i * w, 0, w + 1, 96);
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.beginPath();
    g.moveTo(i * w + w * 0.72, 0);
    g.lineTo(i * w + w * 0.8, 0);
    g.lineTo(i * w + w * 0.66, 96);
    g.lineTo(i * w + w * 0.58, 96);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(i * w - 6, 0);
    g.lineTo(i * w + 10, 0);
    g.lineTo(i * w - 8, 96);
    g.lineTo(i * w - 24, 96);
    g.fill();
    if (hot || i % 2) {
      g.font = `italic 900 62px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      g.fillText(text, (i + 0.48) * w, 51, w - 50);
    } else emblem(g, (i + 0.45) * w, 48, 32, '#fff', b);
  }
  g.fillStyle = 'rgba(0,20,40,.16)';
  for (let y = 0; y < 96; y += 4) g.fillRect(0, y, 2048, 1);
  ledTex.needsUpdate = true;
  ledSpeed = hot ? 0.09 : 0.012;
}
export const ledMat = mapMat(ledTex, { side: THREE.DoubleSide });
