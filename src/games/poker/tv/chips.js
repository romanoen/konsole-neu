// Chips, pot and dealer button.
import T from '@console/three';
import { PEOPLE, PI, cos, min, sin } from './people.js';
import { R2, mat, picture, scene, thing } from './room.js';

/* ---------- Chips ---------- */
const CHIPS = [
    [500, '#7a4fd0'],
    [100, '#16324f'],
    [50, '#1f6fdc'],
    [10, '#e02d43'],
  ],
  cg = new T.CylinderGeometry(0.25, 0.25, 0.085, 28),
  chipMat = CHIPS.map(([, f]) => {
    const s = picture(192, 12, (g, w, h) => {
        g.fillStyle = f;
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#fff';
        for (let i = 0; i < 6; i++) g.fillRect((i * w) / 6, 0, w / 13, h);
      }),
      o = picture(96, 96, (g, w) => {
        g.fillStyle = f;
        g.fillRect(0, 0, w, w);
        g.strokeStyle = '#fff';
        g.lineWidth = 7;
        g.setLineDash([16, 13]);
        g.beginPath();
        g.arc(48, 48, 39, 0, 7);
        g.stroke();
        g.setLineDash([]);
        g.lineWidth = 4;
        g.beginPath();
        g.arc(48, 48, 23, 0, 7);
        g.stroke();
      });
    return [mat(0xffffff, { map: s }), mat(0xffffff, { map: o }), mat(0xffffff, { map: o })];
  });
export function pile(betAmount) {
  const g = new T.Group();
  let n = 0;
  const towers = [];
  for (const [i, [w]] of CHIPS.entries()) {
    let k = min(8, Math.floor(betAmount / w));
    betAmount -= k * w;
    if (k) towers.push([i, k]);
  }
  if (!towers.length) towers.push([3, 1]);
  towers.forEach(([i, k], t) => {
    const a = t * 2.1,
      r = towers.length > 1 ? 0.3 : 0;
    for (let q = 0; q < k; q++) {
      const m = thing(cg, chipMat[i], R2);
      m.position.set(cos(a) * r + sin(q * 3 + t) * 0.015, 0.09 + q * 0.09, sin(a) * r + cos(q * 5) * 0.015);
      m.rotation.y = q * 0.8 + t;
      g.add(m);
      n++;
    }
  });
  scene.add(g);
  return g;
}
export const tidyUp = (g) => {
    if (g) {
      scene.remove(g);
    }
  },
  stack = PEOPLE.map(() => null),
  stake = PEOPLE.map(() => null);

export const button = thing(new T.CylinderGeometry(0.24, 0.24, 0.07, 28), mat(0xffffff), R2);
{
  const d = new T.Mesh(
    new T.CircleGeometry(0.225, 28),
    new T.MeshBasicMaterial({
      map: picture(96, 96, (g, w) => {
        g.fillStyle = '#fff';
        g.fillRect(0, 0, w, w);
        g.fillStyle = '#0c2a54';
        g.font = '900 70px "Avenir Next Condensed", sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('D', 48, 51);
      }),
    }),
  );
  d.rotation.x = -PI / 2;
  d.position.y = 0.037;
  button.add(d);
}
button.position.set(0, 0.08, 0);
scene.add(button);
