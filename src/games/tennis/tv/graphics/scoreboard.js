// The big scoreboard in the stadium.
import { FONT, emblem } from './base.js';

/* ---------- Scoreboard ---------- */
const boardImage = document.createElement('canvas');
boardImage.width = 1024;
boardImage.height = 256;
export const boardTex = new THREE.CanvasTexture(boardImage);
boardTex.colorSpace = THREE.SRGBColorSpace;
boardTex.anisotropy = 4;
let scoreBefore = null;
// left, right: { name, points, games, serving }. shout: a big word instead of the score
export function panelBoard(score, call) {
  if (score) scoreBefore = score;
  const g = boardImage.getContext('2d'),
    w = 1024,
    h = 256,
    q = scoreBefore;
  g.clearRect(0, 0, w, h);
  const v = g.createLinearGradient(0, 0, w, 0);
  if (call) {
    v.addColorStop(0, '#ff3d0a');
    v.addColorStop(0.5, '#ffb21a');
    v.addColorStop(1, '#ff3d0a');
  } else {
    v.addColorStop(0, '#0f55e8');
    v.addColorStop(0.42, '#0a1c66');
    v.addColorStop(0.58, '#4a0c3a');
    v.addColorStop(1, '#e0203a');
  }
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  g.save();
  g.globalAlpha = 0.16;
  g.fillStyle = '#fff';
  for (let i = -2; i < 14; i++) {
    g.beginPath();
    g.moveTo(i * 90, h);
    g.lineTo(i * 90 + 34, h);
    g.lineTo(i * 90 + 134, 0);
    g.lineTo(i * 90 + 100, 0);
    g.fill();
  }
  g.restore();
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  if (call) {
    g.font = `italic 900 210px ${FONT}`;
    g.shadowColor = 'rgba(90,0,0,.7)';
    g.shadowBlur = 26;
    g.fillText(call, w / 2, h / 2 + 10, w - 60);
    g.shadowBlur = 0;
  } else if (q) {
    g.fillStyle = 'rgba(4,8,34,.72)';
    g.beginPath();
    g.roundRect(w / 2 - 190, 24, 380, h - 48, 26);
    g.fill();
    g.fillStyle = '#fff';
    g.font = `900 150px ${FONT}`;
    g.fillText(q.leftSide.points, w / 2 - 98, h / 2 + 8, 160);
    g.fillText(q.rightSide.points, w / 2 + 98, h / 2 + 8, 160);
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.fillRect(w / 2 - 3, 70, 6, h - 140);
    for (const [k, x] of [
      [q.leftSide, 158],
      [q.rightSide, w - 158],
    ]) {
      g.fillStyle = '#fff';
      g.font = `italic 900 84px ${FONT}`;
      g.fillText(k.name.toUpperCase(), x, h / 2 - 22, 270);
      if (k.serve) {
        g.fillStyle = '#e4ff3a';
        g.beginPath();
        g.arc(x, h / 2 + 62, 17, 0, 7);
        g.fill();
      }
    }
  } else {
    emblem(g, w / 2, h / 2, 100, '#fff', '#20206a');
  }
  g.fillStyle = 'rgba(0,4,30,.20)';
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.3);
  for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 1, h);
  boardTex.needsUpdate = true;
}
