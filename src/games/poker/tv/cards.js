// The playing cards.
import T from '@console/three';
import { HUE_OF, RANK_OF } from '../shared/rules.js';
import { INK, PEOPLE, PI } from './people.js';
import { mat, picture, scene } from './room.js';

/* ---------- Cards ---------- */
const round = (w, h, r) => {
  const s = new T.Shape(),
    x = -w / 2,
    y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
};
const kg = new T.ShapeGeometry(round(1, 1.4, 0.1), 6),
  kr = new T.ShapeGeometry(round(1.06, 1.46, 0.13), 6);
{
  const u = kg.attributes.uv,
    p = kg.attributes.position;
  for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) + 0.5, (p.getY(i) + 0.7) / 1.4);
}
const front = {};
export const frontMat = (c) =>
  (front[c] ||= mat(0xffffff, {
    map: picture(300, 420, (g, W, H) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, W, H);
      g.fillStyle = (c & 3) === 1 || (c & 3) === 2 ? '#e02d43' : '#13294b';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '800 142px "Avenir Next Condensed", sans-serif';
      g.fillText(RANK_OF[c >> 2], 88, 88);
      g.font = '225px "Apple Symbols", "Arial Unicode MS", sans-serif';
      g.fillText(HUE_OF[c & 3] + '\uFE0E', W * 0.58, H * 0.64);
    }),
  }));
export const rear = mat(0xffffff, {
  map: picture(300, 420, (g, W, H) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ff7a1a';
    g.beginPath();
    g.roundRect(18, 18, W - 36, H - 36, 22);
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = '#ffd0a0';
    g.lineWidth = 10;
    for (let i = -12; i < 24; i++) {
      g.beginPath();
      g.moveTo(i * 38, 0);
      g.lineTo(i * 38 + H, H);
      g.moveTo(i * 38, 0);
      g.lineTo(i * 38 - H, H);
      g.stroke();
    }
    g.restore();
  }),
});
const edge = new T.MeshBasicMaterial({ color: INK, side: T.DoubleSide });
function card() {
  const g = new T.Group(),
    a = new T.Mesh(kg, rear),
    b = new T.Mesh(kg, rear),
    d = new T.Mesh(kr, edge);
  a.position.z = 0.012;
  b.rotation.y = PI;
  b.position.z = -0.012;
  d.castShadow = true;
  g.add(a, b, d);
  g.visible = false;
  scene.add(g);
  return {
    g,
    a,
    open: 0,
    x: 0,
    y: 0,
    z: 0,
    w: 0,
    s: 1,
    placeBall() {
      g.position.set(this.x, 0.07 + this.y, this.z);
      g.rotation.set(-PI / 2, 0, 0);
      g.rotateZ(this.w);
      g.rotateY(PI * (1 - this.open));
      g.scale.setScalar(this.s);
    },
  };
}
export const plank = Array.from({ length: 5 }, card),
  hands = PEOPLE.map(() => [card(), card()]);
