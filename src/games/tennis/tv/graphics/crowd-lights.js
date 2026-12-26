// Flags, camera flashes and phone lights.
import { LIGHTWEIGHT } from '../light.js';
import { far } from './base.js';
import { crowdU, time } from './sky.js';
import { LEN, LOW, along } from './bowl.js';
import { crowd } from './crowd.js';

/* ---------- Flags, camera flashes and phone lights ---------- */
let phoneLights = null;
// During the intro they shine through the darkness (darken lies on layer 5), from the very first frame on
export function seaOfLights(on) {
  if (phoneLights) phoneLights.renderOrder = on ? 5.5 : 4;
  if (on) ambienceU.sea.value = 1;
}
export const ambienceU = {
  t: time,
  blue: crowdU.blue,
  red: crowdU.red,
  cheer: crowdU.cheer,
  sea: { value: 0 },
  px: { value: 500 },
};
if (!LIGHTWEIGHT) {
  const pos = [],
    uv = [],
    foot = [],
    kind = [],
    idx = [],
    NX = 7;
  [
    [0.09, 3],
    [0.15, 6],
    [0.2, 2],
    [0.26, 5],
    [0.31, 3],
    [0.36, 6],
    [0.41, 4],
    [0.59, 4],
    [0.64, 6],
    [0.69, 3],
    [0.74, 5],
    [0.8, 2],
    [0.85, 6],
    [0.91, 3],
  ].forEach(([k, r], n) => {
    const p = along(k * LEN, LOW.d + r * LOW.dd),
      y = LOW.y + r * LOW.dy + 1.15,
      b = pos.length / 3;
    for (let i = 0; i <= NX; i++)
      for (const j of [0, 1]) {
        pos.push((i / NX) * 1.9, 1.0 + j * 1.15, 0);
        uv.push(i / NX, j);
        foot.push(p.x, y, p.z);
        kind.push(k < 0.5 ? 0 : 1, n * 1.7, 0);
      }
    for (let i = 0; i < NX; i++) {
      const a = b + i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const q = pos.length / 3;
    for (const [x, yy] of [
      [-0.03, -0.2],
      [0.03, -0.2],
      [0.03, 2.2],
      [-0.03, 2.2],
    ]) {
      pos.push(x, yy, 0);
      uv.push(0, 0);
      foot.push(p.x, y, p.z);
      kind.push(k < 0.5 ? 0 : 1, n * 1.7, 1);
    }
    idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
  });
  const g = new THREE.BufferGeometry();
  for (const [n, a, k] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['footPart', foot, 3],
    ['kind', kind, 3],
  ])
    g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  g.setIndex(idx);
  const m = far(
    new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: ambienceU,
        vertexShader: `attribute vec3 footPart, kind; uniform float t, blue, red, cheer; varying vec2 u; varying vec3 k; varying float f;
      void main(){ u = uv; k = kind; float volume = max(cheer, kind.x < 0.5 ? blue : red), w = (0.16 + 0.55 * volume) * sin(t * 2.1 + kind.y) ; vec2 q = position.xy; float z = sin(position.x * 3.4 - t * 6.5 + kind.y) * 0.13 * position.x * (1.0 - kind.z); q.y += z * 0.7; f = 1.0 + z * 1.6;
        q = vec2(q.x * cos(w) - q.y * sin(w), q.x * sin(w) + q.y * cos(w)); vec4 p = viewMatrix * vec4(footPart, 1.0); p.xy += q; gl_Position = projectionMatrix * p; }`,
        fragmentShader: `varying vec2 u; varying vec3 k; varying float f; void main(){ vec3 a = k.x < 0.5 ? vec3(0.03, 0.17, 0.80) : vec3(0.80, 0.03, 0.07); float s = step(0.36, u.y) * step(u.y, 0.64); vec3 c = mix(a, vec3(0.92), s); float r = length((u - 0.5) * vec2(1.9, 1.15)); c = mix(c, vec3(0.70, 0.85, 0.03), step(r, 0.33)); if (k.z > 0.5) c = vec3(0.45);
      gl_FragColor = vec4(c * f * 0.85, 1.0);\n#include <colorspace_fragment>\n}`,
      }),
    ),
  );
  m.frustumCulled = false;
  // Camera flashes: rare during a rally, a thunderstorm when cheering. sea: everybody holds up their phone light.
  const seat = crowd.geometry.attributes.seat,
    shirtOf = crowd.geometry.attributes.shirt,
    lp = [],
    ls = [];
  for (let i = 0; i < seat.count && lp.length < 1500; i += Math.max(1, Math.floor(seat.count / 500))) {
    lp.push(seat.getX(i), seat.getY(i) + 1.62, seat.getZ(i));
    ls.push(Math.random(), shirtOf.getW(i) < 0.5 ? 0 : 1);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  lg.setAttribute('s', new THREE.Float32BufferAttribute(ls, 2));
  const lightsOf = far(
    new THREE.Points(
      lg,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: ambienceU,
        vertexShader: `attribute vec2 s; uniform float t, blue, red, cheer, sea, px; varying float a; float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){ float volume = max(cheer, s.y < 0.5 ? blue : red), beatLoop = t * 3.0 + s.x * 9.0, isOn = step(1.0 - 0.012 - 0.11 * volume, h(floor(beatLoop) * 1.31 + s.x * 77.0)), flash = isOn * smoothstep(0.45, 0.0, fract(beatLoop));
        float m = sea * step(0.25, s.x) * (0.75 + 0.25 * sin(t * 5.0 + s.x * 50.0)); a = max(flash, m * 0.8); vec4 p = viewMatrix * vec4(position + vec3(sin(t * 1.6 + position.x * 0.12) * 0.22 * sea, 0.1 * sea, 0.0), 1.0); gl_Position = projectionMatrix * p; gl_PointSize = a < 0.02 ? 0.0 : (0.35 + 1.5 * flash + 0.35 * m) * px / -p.z; }`,
        fragmentShader:
          'varying float a; void main(){ float r = length(gl_PointCoord * 2.0 - 1.0), k = exp(-r * r * 7.0) + exp(-r * r * 45.0); gl_FragColor = vec4(vec3(0.88, 0.95, 1.0) * k * a * smoothstep(1.0, 0.7, r), 1.0); }',
      }),
    ),
  );
  lightsOf.frustumCulled = false;
  lightsOf.renderOrder = 4;
  phoneLights = lightsOf;
}
