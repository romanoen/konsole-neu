// Renderer, scene, camera and small helpers for building things.
import { stage } from '@console/game';
import { Athlete } from '../figure.js';
import { LIGHTWEIGHT, painted, picture } from '../light.js';

export { Athlete };

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = (h) => new THREE.Color(h);
export const FONT =
  '"Avenir Next Condensed", "Arial Narrow", "Roboto Condensed", "Liberation Sans Narrow", Arial, sans-serif';

export const renderer = new THREE.WebGLRenderer({
  canvas: stage.querySelector('#c'),
  antialias: true,
  stencil: true,
  powerPreference: 'high-performance',
});
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(48, 1, 0.4, 220);
const FAR = 1; // Layer 1: arena. The video wall only films layer 0 (court and figures).
camera.layers.enable(FAR);
// Everything that moves. In split screen the second half turns only this group around: both sides see the same arena,
// which is built for one direction only.
export const movable = new THREE.Group();
scene.add(movable);
// There are two venues: the stadium (graphics/) and the beach (beach.js). Only one is visible at a time, see setVenue().
// Net, ball, figures and effects hang directly in the scene and are the same everywhere.
export const stadium = new THREE.Group();
scene.add(stadium);
// The group that far() puts things into
let venueGroup = stadium;
export const buildInto = (group) => (venueGroup = group);
export const far = (m) => {
  m.layers.set(FAR);
  venueGroup.add(m);
  return m;
};
// Mirror image below the floor
export const mirrored = (m) => {
  const k = new THREE.Mesh(m.geometry, m.material);
  m.updateMatrix();
  k.matrixAutoUpdate = false;
  k.matrix.makeScale(1, -1, 1).multiply(m.matrix);
  k.renderOrder = -5;
  far(k);
  return m;
};

/* ---------- Helpers ---------- */
export function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function merge(parts) {
  const pos = [],
    nor = [],
    col = [],
    n3 = new THREE.Matrix3(),
    v = V();
  for (const { geo, color, m = new THREE.Matrix4() } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo,
      p = g.attributes.position,
      n = g.attributes.normal,
      c = C(color);
    n3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize();
      nor.push(v.x, v.y, v.z);
      col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
export const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(
    V(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    V(sx, sy, sz),
  );
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// Box with soft edges
export function round(w, h, d) {
  const k = Math.min(w, h, d) * 0.28,
    f = new THREE.Shape(),
    a = w / 2 - k,
    b = h / 2 - k;
  f.moveTo(-a, -h / 2 + k);
  f.lineTo(a, -b);
  f.lineTo(a, b);
  f.lineTo(-a, b);
  f.closePath();
  const g = new THREE.ExtrudeGeometry(f, {
    depth: Math.max(0.001, d - 2 * k),
    bevelEnabled: true,
    bevelThickness: k,
    bevelSize: k,
    bevelSegments: 2,
    curveSegments: 1,
  });
  g.translate(0, 0, -Math.max(0.001, d - 2 * k) / 2);
  return g;
}
export const paint = LIGHTWEIGHT
  ? painted()
  : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export const night = LIGHTWEIGHT
  ? paint
  : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0x6a78b4 });
export const mapMat = (map, opts = {}) =>
  LIGHTWEIGHT ? picture(map, opts) : new THREE.MeshBasicMaterial({ map, ...opts });
export const glowTex = canvasTexture(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.2, 'rgba(255,255,255,.5)');
  r.addColorStop(0.5, 'rgba(255,255,255,.12)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});
export function glow(color, size, opacity = 1, depthTest = true) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      depthTest,
      blending: THREE.AdditiveBlending,
    }),
  );
  s.scale.setScalar(size);
  scene.add(s);
  return s;
}
// The emblem of the game: a ball with a swoosh
export function emblem(g, x, y, r, fg, bg) {
  g.save();
  g.translate(x, y);
  g.fillStyle = fg;
  g.beginPath();
  g.arc(0, 0, r, 0, 7);
  g.fill();
  g.strokeStyle = bg;
  g.lineWidth = r * 0.17;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(-r * 1.05, -r * 0.2, r * 1.05, -0.75, 0.95);
  g.stroke();
  g.beginPath();
  g.arc(r * 1.05, r * 0.2, r * 1.05, Math.PI - 0.75, Math.PI + 0.95);
  g.stroke();
  g.restore();
}
