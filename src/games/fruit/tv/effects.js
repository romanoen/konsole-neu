// Juice, stains and blade.
import T from '@console/three';
import { PI, cos, hypot, max, min, picture, random, randomOf, scene, sin } from './picture.js';
import { timer } from './index.js';

/* ---------- Juice, stains, blade ---------- */
const DROPS = 200;
export const droplet = new T.InstancedMesh(new T.IcosahedronGeometry(0.15, 1), new T.MeshBasicMaterial(), DROPS);
export const tr = [];
export const M = new T.Matrix4();
export const tint = new T.Color();
droplet.frustumCulled = false;
droplet.count = 0;
for (let i = 0; i < DROPS; i++) droplet.setColorAt(i, tint);
scene.add(droplet);
export function splash(x, y, f, n, d) {
  for (let i = 0; i < n; i++) {
    if (tr.length >= DROPS) tr.shift();
    const a = random() * 2 * PI,
      v = randomOf(2, 9);
    tr.push({
      x,
      y,
      z: randomOf(0, 1.5),
      vx: cos(a) * v + (d ? d.x * 5 : 0),
      vy: sin(a) * v + 2 + (d ? d.y * 5 : 0),
      r: randomOf(0.5, 1.7),
      l: randomOf(0.45, 0.95),
      f,
    });
  }
}
const blob = picture(256, 256, (g, w) => {
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(w / 2, w / 2, 52, 0, 7);
  g.fill();
  for (let i = 0; i < 22; i++) {
    const a = random() * 7,
      d = randomOf(40, 112),
      r = randomOf(5, 22) * (1.25 - d / 130);
    g.beginPath();
    g.arc(w / 2 + cos(a) * d, w / 2 + sin(a) * d, max(3, r), 0, 7);
    g.fill();
    g.lineWidth = max(2, r * 0.8);
    g.strokeStyle = '#fff';
    g.beginPath();
    g.moveTo(w / 2, w / 2);
    g.lineTo(w / 2 + cos(a) * d, w / 2 + sin(a) * d);
    g.stroke();
  }
});
export const spotMarks = Array.from({ length: 14 }, () => {
  const m = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0 }),
  );
  m.position.z = -8;
  m.visible = false;
  scene.add(m);
  return m;
});
let spotNo = 0;
export function blotch(x, y, f) {
  const m = spotMarks[spotNo++ % spotMarks.length];
  m.position.set(x * 1.4, y * 1.4, -8 + (spotNo % 14) * 0.01);
  m.rotation.z = random() * 7;
  m.scale.setScalar(randomOf(4.5, 7));
  m.material.color.set(f);
  m.material.opacity = 0.5;
  m.visible = true;
}
const LONG = 22;
export function stripes(f, op, br) {
  const g = new T.BufferGeometry(),
    i = [];
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(LONG * 6), 3));
  for (let k = 0; k < LONG - 1; k++) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  g.setIndex(i);
  const m = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ color: f, transparent: true, opacity: op, depthTest: false, side: T.DoubleSide }),
  );
  m.frustumCulled = false;
  m.renderOrder = 50;
  m.userData.br = br;
  scene.add(m);
  return m;
}
export function drawBlade(q) {
  q.swingPath = q.swingPath.filter((p) => timer - p.u < 0.15);
  const n = min(LONG, q.swingPath.length),
    a = q.swingPath.slice(-n);
  for (const m of q.blade) {
    m.visible = n > 2;
    if (n < 3) continue;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < LONG; i++) {
      const k = min(i, n - 1),
        p = a[k],
        v = a[max(0, k - 1)],
        w = a[min(n - 1, k + 1)],
        dx = w.x - v.x,
        dy = w.y - v.y,
        l = hypot(dx, dy) || 1,
        b = m.userData.br * sin(min(1, (k / (n - 1)) * 1.02) ** 1.6 * PI * 0.93) * min(1, p.s / 14);
      pos.setXYZ(i * 2, p.x - (dy / l) * b, p.y + (dx / l) * b, 2.5);
      pos.setXYZ(i * 2 + 1, p.x + (dy / l) * b, p.y - (dx / l) * b, 2.5);
    }
    pos.needsUpdate = true;
  }
  const p = q.swingPath.at(-1) || q.lastOne;
  q.point.visible = !!p && timer - q.lastTime < 1.5;
  if (p) q.point.position.set(p.x, p.y, 2.5);
}
