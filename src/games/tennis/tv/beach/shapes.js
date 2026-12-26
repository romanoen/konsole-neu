// Building blocks of the beach: palm trees, parasols, loungers, hills. Everything has a color per vertex, so it stays one draw call.
import { HAZE, sinks } from './terrain.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(
    V(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    V(sx, sy, sz),
  );
// Always the same sequence, so the beach looks the same every time
let seedNo = 7;
export const random = () => {
  seedNo = (seedNo * 16807) % 2147483647;
  return seedNo / 2147483647;
};

/* ---------- Shapes: everything with a color per vertex, so it stays one single draw call ---------- */
// parts: { geo, color, m } or instead of color a function (position) in coordinates of the shape
export function addPart(parts) {
  const pos = [],
    nor = [],
    col = [],
    n3 = new THREE.Matrix3(),
    v = V(),
    unit = new THREE.Matrix4();
  for (const { geo, color, tint, m = unit } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo,
      p = g.attributes.position,
      n = g.attributes.normal;
    let c = color !== undefined && C(color);
    n3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (tint) c = tint(v, i);
      v.applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      col.push(c.r, c.g, c.b);
      v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize();
      nor.push(v.x, v.y, v.z);
    }
  }
  const o = new THREE.BufferGeometry();
  for (const [n, a] of [
    ['position', pos],
    ['normal', nor],
    ['color', col],
  ])
    o.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
  return o;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  tube = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n),
  sphere = (n = 14) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7));
export const WOOD = 0xc08a55,
  WOOD_ALT = 0x9a6a3e,
  WHITE_HEX = 0xfdfaf2;
// pole from a to b
export const rod = (a, b, r, color, r2 = r) => {
  const l = a.distanceTo(b);
  return {
    geo: tube(r2, r, l, 7),
    color,
    m: new THREE.Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()),
      V(1, 1, 1),
    ),
  };
};

// Palm tree: ringed, leaning trunk and feathered fronds
export function palmTree(x, z, h, pitchDeg, turn, sheet) {
  const p = [],
    y0 = sinks(x, z) - 0.1,
    atCard = (k) => V(x + Math.cos(turn) * pitchDeg * k * k, y0 + h * k, z + Math.sin(turn) * pitchDeg * k * k),
    N = 11;
  for (let i = 0; i < N; i++) {
    const a = atCard(i / N),
      b = atCard((i + 1) / N + 0.01),
      r = lerp(0.25, 0.14, i / N) * (i ? 1 : 1.25);
    p.push(rod(a, b, r * 0.86, i % 2 ? 0xa67c52 : 0xb98f62, r * 1.1));
  }
  const o = atCard(1);
  for (let i = 0; i < 4; i++)
    p.push({
      geo: sphere(8),
      color: 0x6b4526,
      m: at(o.x + Math.cos(i * 1.6) * 0.2, o.y - 0.14, o.z + Math.sin(i * 1.6) * 0.2, 0, 0, 0, 0.14, 0.16, 0.14),
    });
  const W = 13,
    dark = C(0x2c7d3a),
    bright = C(0x8fce4a),
    peak = C(0xd4dc6a);
  for (let w = 0; w < W; w++) {
    const a = (w / W) * 6.283 + random() * 0.3,
      high = w % 2 ? 0.95 : 0.35,
      L = ((2.7 + random() * 0.7) * h) / 7,
      prior = V(Math.cos(a), 0, Math.sin(a)),
      sideways = V(-prior.z, 0, prior.x),
      S = 11;
    const rib = (k) =>
        o
          .clone()
          .addScaledVector(prior, L * k * (1 - 0.16 * k * k))
          .add(V(0, L * (high * k * 0.75 - (0.55 + high * 0.75) * k * k), 0)),
      t = [],
      f = [],
      tint = (k, h2) =>
        dark
          .clone()
          .lerp(bright, h2)
          .lerp(peak, k * k * 0.45);
    for (let i = 0; i < S; i++) {
      const k = (i + 0.35) / S,
        k2 = Math.min(1, k + 0.085),
        A = rib(k),
        B = rib(k2),
        l = L * 0.34 * Math.sin(Math.PI * Math.min(1, 0.16 + k * 0.86)) + 0.05,
        startAt = -l * (0.35 + 0.35 * k);
      for (const s of [-1, 1]) {
        const E = A.clone()
            .lerp(B, 0.9)
            .addScaledVector(sideways, s * l)
            .addScaledVector(prior, l * 0.55)
            .add(V(0, startAt, 0)),
          M = B.clone()
            .addScaledVector(sideways, s * l * 0.5)
            .addScaledVector(prior, l * 0.28)
            .add(V(0, startAt * 0.3, 0));
        for (const [q, h2] of [
          [A, 0.1],
          [B, 0.35],
          [M, 0.8],
          [A, 0.1],
          [M, 0.8],
          [E, 1],
        ]) {
          t.push(q.x, q.y, q.z);
          f.push(tint(k, h2), k * L);
        }
      }
    }
    sheet.push({ t, f });
  }
  return p;
}
export function sheetMesh(sheet) {
  const pos = [],
    nor = [],
    col = [],
    ouch = [];
  for (const { t, f } of sheet)
    for (let i = 0; i < t.length; i += 3) {
      pos.push(t[i], t[i + 1], t[i + 2]);
      nor.push(0, 1, 0);
      const c = f[(i / 3) * 2];
      col.push(c.r, c.g, c.b);
      ouch.push(f[(i / 3) * 2 + 1]);
    }
  const g = new THREE.BufferGeometry();
  for (const [n, a, k] of [
    ['position', pos, 3],
    ['normal', nor, 3],
    ['color', col, 3],
    ['blows', ouch, 1],
  ])
    g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  return g;
}
// Parasol with eight panels and a small valance
export function parasol(x, z, a, b, pitchDeg = 0.14, turn = 0, h = 2.5, r = 1.55) {
  const m = at(x, 0, z, 0, turn).multiply(at(0, 0, 0, pitchDeg)),
    p = [
      { geo: tube(0.035, 0.035, h, 8), color: WHITE_HEX, m: m.clone().multiply(at(0, h / 2, 0)) },
      { geo: sphere(8), color: a, m: m.clone().multiply(at(0, h + 0.05, 0, 0, 0, 0, 0.07, 0.07, 0.07)) },
    ];
  for (let i = 0; i < 8; i++) {
    const c = i % 2 ? a : b,
      g = new THREE.SphereGeometry(1, 3, 5, (i * Math.PI) / 4, Math.PI / 4, 0, 1.12);
    p.push(
      { geo: g, color: c, m: m.clone().multiply(at(0, h - 0.78 * r * 0.72, 0, 0, 0, 0, r * 1.1, r * 0.8, r * 1.1)) },
      {
        geo: new THREE.CylinderGeometry(r * 0.99, r * 1.0, 0.16, 3, 1, true, (i * Math.PI) / 4, Math.PI / 4),
        color: c,
        m: m.clone().multiply(at(0, h - 0.78 * r * 0.72 + r * 0.8 * Math.cos(1.12) - 0.07, 0)),
      },
    );
  }
  return p;
}
// Lounger, facing -x (turn 0)
export function lying(x, z, fabric, turn = 0) {
  const m = at(x, 0, z, 0, turn),
    q = (geo, color, ...a) => ({ geo, color, m: m.clone().multiply(at(...a)) }),
    p = [];
  for (const s of [-1, 1])
    p.push(
      q(box(1.7, 0.07, 0.07), WOOD, 0.1, 0.34, s * 0.36),
      q(box(0.07, 0.36, 0.07), WOOD_ALT, -0.62, 0.17, s * 0.36),
      q(box(0.07, 0.36, 0.07), WOOD_ALT, 0.72, 0.17, s * 0.36),
      q(box(0.05, 0.95, 0.06), WOOD, 0.66, 0.7, s * 0.36, 0, 0, -0.42),
    );
  p.push(
    q(box(1.15, 0.09, 0.64), fabric, -0.12, 0.41, 0),
    q(box(0.09, 0.98, 0.64), fabric, 0.62, 0.78, 0, 0, 0, -0.42),
    q(box(0.13, 0.22, 0.5), WHITE_HEX, 0.74, 1.12, 0, 0, 0, -0.42),
  );
  return p;
}
export const plank = (x, z, a, b, turn, tipping, h = 1.25) =>
  [
    [1, a, 0],
    [0.42, b, 0.012],
    [0.12, WHITE_HEX, 0.02],
  ].map(([k, color, prior]) => ({
    geo: sphere(18),
    color,
    m: at(x, h * 0.82, z, 0, turn, tipping).multiply(
      at(0, 0, 0, 0, 0, 0, 0.31 * k, h * (k < 1 ? 0.93 : 1), 0.045 + prior),
    ),
  }));
// Island or spit of land: round hump, sand and rock below, green on top. haze blends in the color of the air.
export function hills(x, z, rx, rz, h, haze, turn = 0, seed = 1) {
  const g = new THREE.SphereGeometry(1, 30, 12, 0, 6.2832, 0, Math.PI / 2),
    p = g.attributes.position,
    wildness = (a, k) =>
      Math.sin(a * 3 + seed) * 0.13 + Math.sin(a * 5 + seed * 2.3) * 0.09 + Math.sin(a * 9 + k * 6 + seed * 4.1) * 0.06;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i),
      Y = p.getY(i),
      Z = p.getZ(i),
      r = Math.hypot(X, Z),
      a = Math.atan2(Z, X),
      k = 1 + wildness(a, Y) * r;
    p.setXYZ(
      i,
      X * k,
      Math.max(
        -0.02,
        Y ** 1.35 * (1 + Math.sin(a * 2 + seed * 3) * 0.28 * r) + Math.sin(X * 9 + seed) * Math.sin(Z * 8) * 0.05 * Y,
      ),
      Z * k,
    );
  }
  g.computeVertexNormals();
  const breeze = C(HAZE),
    sand = C(0xf0dcae),
    cliff = C(0xa98d72),
    greenOf = C(0x4c9a4a),
    bright = C(0x93c356);
  return {
    geo: g,
    m: at(x, sinks(x, z) - 0.25, z, 0, turn, 0, rx, h, rz),
    tint: (v) => {
      const y = v.y,
        c =
          y < 0.07
            ? sand.clone()
            : y < 0.2
              ? cliff.clone().lerp(greenOf, clamp((y - 0.1) * 9))
              : greenOf
                  .clone()
                  .lerp(
                    bright,
                    clamp(
                      y * 0.8 +
                        Math.sin(v.x * 14 + v.z * 11) * 0.2 +
                        Math.sin(v.x * 31 - v.z * 27) * Math.sin(v.y * 23) * 0.22,
                    ),
                  );
      return c.lerp(breeze, haze);
    },
  };
}
