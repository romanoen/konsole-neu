// Renderer, light, table and materials.
import { api, stage } from '@console/game';
import T from '@console/three';
import { INK } from './people.js';

/* ---------- Room ---------- */
export const renderer = new T.WebGLRenderer({
    canvas: stage.querySelector('canvas'),
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: !!api.recording,
  }),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 16 / 9, 0.1, 80);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.add(new T.HemisphereLight(0xffffff, 0x8899bb, 1.6));
const sun = new T.DirectionalLight(0xfff4dd, 2.3);
sun.position.set(-4, 11, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, far: 30 });
sun.shadow.bias = -0.0006;
sun.shadow.radius = 4;
scene.add(sun);
export const picture = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
scene.background = picture(1280, 720, (g, w, h) => {
  const v = g.createRadialGradient(w / 2, h * 0.45, 60, w / 2, h * 0.5, w * 0.62);
  v.addColorStop(0, '#9a3a5c');
  v.addColorStop(0.6, '#6b2443');
  v.addColorStop(1, '#351127');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
});
const tiers = new T.DataTexture(new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1);
tiers.minFilter = tiers.magFilter = T.LinearFilter;
tiers.needsUpdate = true;
export const mat = (color, o = {}) => new T.MeshToonMaterial({ color, gradientMap: tiers, ...o });
export const rand = (d) => {
    const m = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 transformed = position + normalize(normal) * ${d.toFixed(4)};`,
      );
    };
    m.customProgramCacheKey = () => 'r' + d;
    return m;
  },
  R3 = rand(0.035),
  R2 = rand(0.022);
export const thing = (geo, m, r = null, shadow = true) => {
  const g = new T.Mesh(geo, m);
  g.castShadow = shadow;
  g.receiveShadow = true;
  if (r) g.add(new T.Mesh(geo, r));
  return g;
};
const oval = (rx, rz, h) => {
  const g = new T.CylinderGeometry(5, 5, h, 96);
  g.scale(rx / 5, 1, rz / 5);
  return g;
};
{
  const a = thing(oval(6.2, 3.65, 0.6), mat(0x1c4fa8), R3);
  a.position.y = -0.31;
  const b = thing(oval(5.7, 3.2, 0.04), mat(0xffc93c));
  const c = thing(
    oval(5.6, 3.1, 0.04),
    mat(0xffffff, {
      map: picture(1024, 1024, (g, w) => {
        g.fillStyle = '#139a80';
        g.fillRect(0, 0, w, w);
        g.strokeStyle = '#ffffff3a';
        g.lineWidth = 6;
        g.beginPath();
        g.arc(w / 2, w / 2, w * 0.4, 0, 7);
        g.stroke();
      }),
    }),
  );
  c.position.y = 0.02;
  scene.add(a, b, c);
}
