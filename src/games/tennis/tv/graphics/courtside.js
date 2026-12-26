// Equipment around the court.
import { Bystander } from '../figures/bystander.js';
import { SUN } from '../figures/skeleton.js';
import { V, at, canvasTexture, far, merge, mirrored, paint, round, stadium } from './base.js';
import { ledMat } from './led.js';

/* ---------- Equipment around the court ---------- */
export const courtside = [];
{
  const p = [],
    T = 0x1f57c8,
    DK = 0x123a8c,
    WH = 0xeaf4f7;
  // Umpire's chair, facing the court
  const ux = -8.1,
    uz = -0.2,
    turn = at(ux, 0, uz, 0, Math.PI / 2).multiply(at(-ux, 0, -uz)),
    box = (w, h, d) => round(w, h, d);
  for (const s of [-1, 1])
    p.push(
      { geo: box(0.1, 2.0, 0.9), color: T, m: at(ux + s * 0.42, 1.0, uz, 0.12) },
      { geo: box(0.05, 0.5, 0.08), color: WH, m: at(ux + s * 0.42, 2.55, uz - 0.2) },
    );
  p.push(
    { geo: box(0.8, 1.7, 0.08), color: DK, m: at(ux, 0.85, uz - 0.34, 0.12) },
    { geo: box(0.95, 0.12, 0.8), color: WH, m: at(ux, 2.0, uz) },
    { geo: box(0.95, 0.85, 0.12), color: T, m: at(ux, 2.45, uz - 0.4) },
    { geo: box(1.05, 0.08, 1.0), color: 0x2f7fd0, m: at(ux, 3.45, uz, 0.1) },
  );
  for (const s of [-1, 1]) p.push({ geo: box(0.05, 1.1, 0.05), color: WH, m: at(ux + s * 0.46, 2.95, uz - 0.4) });
  for (let i = 0; i < 6; i++)
    p.push({ geo: box(0.72, 0.06, 0.1), color: WH, m: at(ux, 0.3 + i * 0.29, uz + 0.52 - i * 0.035) });
  p.push({ geo: box(0.7, 0.06, 0.34), color: WH, m: at(ux, 1.56, uz + 0.44) });
  for (const q of p) q.m.premultiply(turn);
  // Benches
  for (const [x, z] of [
    [-9.3, 3.7],
    [-9.3, -4.6],
  ]) {
    p.push(
      { geo: box(0.55, 0.12, 2.1), color: 0x3f86ff, m: at(x, 0.5, z) },
      { geo: box(0.12, 0.62, 2.1), color: 0x3f86ff, m: at(x - 0.3, 0.85, z, 0, 0, 0.12) },
    );
    for (const k of [-1, 1])
      p.push(
        { geo: box(0.72, 0.72, 0.14), color: WH, m: at(x, 0.36, z + k * 1.1) },
        { geo: box(0.72, 0.1, 0.2), color: WH, m: at(x, 0.76, z + k * 1.1) },
        { geo: box(0.14, 0.64, 0.05), color: WH, m: at(x - 0.28, 0.85, z + k * 0.36) },
      );
    p.push({ geo: new THREE.CylinderGeometry(0.24, 0.2, 0.75, 12), color: 0x2b3f52, m: at(x, 0.38, z - 1.75) });
  }
  // Clock and cooler at the back wall
  p.push(
    { geo: box(1.5, 0.85, 0.35), color: 0x115c40, m: at(6.2, 0.45, -17.2) },
    { geo: new THREE.CylinderGeometry(0.25, 0.25, 0.05, 20), color: 0xffffff, m: at(5.85, 0.5, -17.0, Math.PI / 2) },
    { geo: box(0.04, 0.2, 0.02), color: 0x142c3f, m: at(5.85, 0.58, -16.96) },
    { geo: box(0.13, 0.04, 0.02), color: 0x142c3f, m: at(5.91, 0.5, -16.96) },
    { geo: box(0.5, 0.26, 0.03), color: 0x0a2c20, m: at(6.55, 0.42, -17.01) },
    { geo: box(0.1, 0.16, 0.02), color: 0xffe04a, m: at(6.47, 0.42, -16.98) },
    { geo: box(0.1, 0.16, 0.02), color: 0xffe04a, m: at(6.63, 0.42, -16.98) },
    { geo: box(1.1, 0.95, 0.5), color: 0x16405a, m: at(-6.4, 0.48, -17.4) },
    { geo: box(0.9, 0.35, 0.02), color: 0x7ee0ea, m: at(-6.4, 0.62, -17.14) },
  );
  // Camera
  p.push(
    { geo: box(0.35, 0.3, 0.6), color: 0x1c2733, m: at(10.7, 1.05, -1.4, 0, 0.9) },
    {
      geo: new THREE.CylinderGeometry(0.11, 0.14, 0.5, 12),
      color: 0xdfe8ee,
      m: at(10.35, 1.05, -1.1, Math.PI / 2, 0.9),
    },
    { geo: new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), color: 0x1c2733, m: at(10.7, 0.5, -1.4) },
  );
  stadium.add(new THREE.Mesh(merge(p), paint));
  // Umpire and ball kids as real figures, their heads follow the ball
  const S1 = 0xf2b98f,
    S2 = 0x7d4a30,
    S3 = 0xc98a5e,
    closed = (x, z) => Math.atan2(x, z);
  courtside.push(
    new Bystander(
      stadium,
      {
        build: 'normal',
        shirt: 0xf7fafe,
        twoUp: 0x14224e,
        bottom: 0x14224e,
        skin: S1,
        hair: 0xb8bec9,
        hairstyle: 0,
        extra: 'sunglasses',
        pattern: 0,
      },
      'sits',
      ux + 0.05,
      1.56,
      uz,
      -Math.PI / 2,
    ),
    new Bystander(
      stadium,
      { build: 'tender', skin: S1, hair: 0x7a4526, hairstyle: 8 },
      'stands',
      -4.4,
      0,
      -17.9,
      Math.PI,
    ),
    new Bystander(stadium, { skin: S2, hair: 0x1f1720, extra: 'hat' }, 'stands', 4.3, 0, -17.9, Math.PI),
    new Bystander(stadium, { skin: S3, hair: 0x2a1b14, extra: 'hat' }, 'stands', 10.2, 0, -11.4, Math.PI / 2),
    new Bystander(
      stadium,
      { build: 'tender', skin: S2, hair: 0x2a1b22, hairstyle: 3 },
      'stands',
      -10.2,
      0,
      -12.6,
      -Math.PI / 2,
    ),
    new Bystander(stadium, { skin: S1, hair: 0xe0b04e, extra: 'hat' }, 'squats', 7.35, 0, 0.1, Math.PI / 2),
  );
  // Advertising boards, tilted back slightly
  const g = [],
    uvs = [],
    back = [];
  const panel = (x, z, len, ry, u) => {
    const geo = new THREE.PlaneGeometry(len, 0.95).toNonIndexed(),
      q = geo.attributes.position,
      m = at(x, 0.5, z, -0.28, ry),
      v = V();
    for (let i = 0; i < q.count; i++) {
      v.fromBufferAttribute(q, i).applyMatrix4(m);
      g.push(v.x, v.y, v.z);
      uvs.push(u + (geo.attributes.uv.getX(i) * len) / 22, geo.attributes.uv.getY(i));
    }
    back.push({
      geo: box(len + 0.12, 1.08, 0.16),
      color: 0x142536,
      m: at(x, 0.5, z, -0.28, ry).multiply(at(0, 0, -0.1)),
    });
  };
  let k = 0;
  for (const s of [-1, 1])
    for (const z of [-12, -7.5, 8.2, 13, 17.8]) {
      if (s < 0 && z === -7.5) continue;
      panel(s * 11.6, z, 4.4, (-s * Math.PI) / 2, k++ * 0.2);
    }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(g, 3));
  pg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  mirrored(far(new THREE.Mesh(pg, ledMat)));
  stadium.add(new THREE.Mesh(merge(back), paint));
  // Soft shadows under everything that stands on the floor
  const sh = [
    [ux, uz, 2.2, 1.8],
    [-9.3, 3.7, 1.8, 3.2],
    [-9.3, -4.6, 1.8, 3.2],
    [6.2, -17.1, 2.4, 1.2],
    [-6.4, -17.2, 1.9, 1.2],
    [10.6, -1.3, 1.4, 1.4],
    [-4.4, -17.9, 1, 0.9],
    [4.3, -17.9, 1, 0.9],
    [10.2, -11.4, 1, 0.9],
    [-10.2, -12.6, 1, 0.9],
    [7.35, 0.1, 1.1, 1.1],
  ].map(([x, z, a, b]) => ({
    geo: new THREE.PlaneGeometry(a * 1.25, b * 1.2),
    m: at(x + SUN.x * 0.5, 0.02, z + SUN.z * 0.4, -Math.PI / 2),
  }));
  for (const { geo, m } of sh) {
    const q = new THREE.Mesh(geo, blobMat());
    q.applyMatrix4(m);
    q.renderOrder = 1;
    stadium.add(q);
  }
}
export function blobMat() {
  return (blobMat.m ||= new THREE.MeshBasicMaterial({
    map: canvasTexture(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      r.addColorStop(0, 'rgba(4,40,50,.6)');
      r.addColorStop(0.55, 'rgba(4,40,50,.34)');
      r.addColorStop(1, 'rgba(4,40,50,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    }),
    transparent: true,
    depthWrite: false,
  }));
}
