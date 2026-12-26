// Impact: flash, rays, shock wave, speed lines.
import { far, movable, scene } from './base.js';
import { time } from './sky.js';
import { effect, shallow, toCamera } from './ball.js';
import { dust, low, spark } from './particles.js';
import { beachOn } from '../graphics.js';

/* ---------- Impact: flash, rays, shock wave, speed lines ---------- */
// age 0..1: how far the flash is, p: force, kind: random, so none looks like the other
const LIGHTNING = `float z = 1.0 - alt, e = 1.0 - z * z * z, w = atan(q.y, q.x) / 6.28318 + 0.5; vec3 b = paint(c);
  float R = 0.12 + 0.8 * e, ring = smoothstep(0.10 * z + 0.012, 0.0, abs(r - R)) * z * smoothstep(0.0, 0.18, alt) * (0.3 + 0.6 * p);
  float n = 26.0, g = w * n, i = floor(g), l = h2(vec2(i, kind)), L = (0.35 + 0.62 * l) * min(1.0, e * 1.5), beam = smoothstep(0.5, 0.0, abs(fract(g) - 0.5) * (1.0 + r * 1.5)) * smoothstep(L, L - 0.18, r) * smoothstep(L * alt * 0.9 - 0.1, L * alt * 0.9 + 0.12, r) * step(0.45, l) * z;
  float core = exp(-r * r * (34.0 - 12.0 * p)) * z * z * 1.25, lens = exp(-abs(q.y) * 46.0) * exp(-abs(q.x) * 3.2) * z * z * p;
  vec3 o = mix(b, vec3(1.0), 0.55) * ring + mix(b, vec3(1.0, 1.0, 0.9), 0.6) * beam * 1.1 + mix(b, vec3(1.0), clamp(core, 0.0, 1.0)) * core + mix(b, vec3(1.0), 0.7) * lens;
  gl_FragColor = vec4(o * smoothstep(1.0, 0.85, r), clamp(ring * 0.4 + beam * 0.55 + core * 0.6, 0.0, 1.0)) * a;`;
export const flashes = Array.from({ length: 3 }, () =>
  effect(toCamera, { s: { value: 1 }, alt: { value: 1 }, p: { value: 0 }, kind: { value: 0 } }, LIGHTNING, 8, {
    depthTest: false,
  }),
);
let flashNo = 0;
// Embers on the floor: cracks that run outwards and fade, plus a wave of flames
export const floor = effect(
  shallow,
  { alt: { value: 1 }, kind: { value: 0 } },
  `float z = 1.0 - alt, e = 1.0 - pow(z, 4.0), w = atan(q.y, q.x) / 6.28318 + 0.5, u = w * 11.0 + (noiseOf(vec2(r * 9.0, floor(w * 11.0) + kind)) - 0.5) * 0.7 * smoothstep(0.02, 0.2, r), l = 0.35 + 0.6 * h2(vec2(floor(w * 11.0), kind + 3.0));
  float crack = smoothstep(0.10 * (1.0 - r / l) + 0.015, 0.0, abs(fract(u) - 0.5) * r * 1.4) * smoothstep(l, l - 0.15, r) * step(r, e * 1.1) * smoothstep(0.0, 0.35, z);
  float R = e * 0.92, h = 1.0 - abs(r - R) * 7.0 - alt * 1.25 + (noiseOf(vec2(w * 26.0, r * 7.0 - t * 5.0)) - 0.5) * 0.9, f = smoothstep(0.05, 0.3, h) * smoothstep(1.0, 0.86, r), core = exp(-r * r * 20.0) * z * z;
  gl_FragColor = vec4(embers(z * 0.9) * crack + embers(h) * f + embers(0.4 + z * 0.6) * core, max(crack * 0.8, f * 0.8) + core * 0.3);`,
  3,
);
floor.rotation.x = -Math.PI / 2;
export function groundEmbers(p) {
  floor.position.set(p.x, 0.034, p.z);
  floor.userData.t = 0;
  floor.scale.setScalar(3.1);
  floor.material.uniforms.kind.value = Math.random() * 90;
  for (let i = 0; i < 34; i++) {
    const w = Math.random() * 6.283,
      v = 1 + Math.random() * 2.6;
    low.set(p.x + Math.cos(w) * 0.25, 0.12, p.z + Math.sin(w) * 0.25);
    spark(
      low,
      0xffffff,
      0.3 + Math.random() * 0.45,
      Math.cos(w) * v,
      2.5 + Math.random() * 5.5,
      Math.sin(w) * v,
      0.6 + Math.random() * 0.4,
      3,
      6,
    );
  }
  for (let i = 0; i < 7; i++)
    spark(
      p,
      0xffffff,
      1 + Math.random() * 0.6,
      (Math.random() - 0.5) * 3,
      1.5 + Math.random(),
      (Math.random() - 0.5) * 3,
      1.3,
      4,
      -0.5,
    );
}
// For the big shot the stadium goes dark for a moment, only the ball glows
export const nightB = far(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { a: { value: 0 } },
      vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader:
        'varying vec2 p; uniform float a; void main(){ gl_FragColor = vec4(0.012, 0.012, 0.07, a * (0.72 + 0.28 * min(1.0, dot(p, p)))); }',
    }),
  ),
);
nightB.frustumCulled = false;
nightB.renderOrder = 5;
nightB.visible = false;
scene.add(nightB);
export function darken(k) {
  if (beachOn) k *= 0.45;
  nightB.material.uniforms.a.value = Math.max(nightB.material.uniforms.a.value, k);
}
const ringMat = (o) =>
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, ...o });
export const wave = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), ringMat({ depthTest: false }));
wave.renderOrder = 6;
movable.add(wave);
export const floorWave = new THREE.Mesh(new THREE.RingGeometry(0.76, 1, 40), ringMat());
floorWave.rotation.x = -Math.PI / 2;
floorWave.position.y = 0.03;
floorWave.renderOrder = 3;
movable.add(floorWave);
export function impact(pos, power, color) {
  const m = flashes[(flashNo = (flashNo + 1) % flashes.length)],
    u = m.material.uniforms;
  m.position.copy(pos);
  m.userData.t = 0;
  m.userData.duration = 0.26 + 0.24 * power;
  u.s.value = 0.9 + 2.3 * power;
  u.p.value = power;
  u.kind.value = Math.random() * 90;
  u.c.value.set(color);
  u.a.value = 1;
  wave.position.copy(pos);
  wave.material.color.set(color);
  wave.material.opacity = 0.35 * power;
  wave.scale.setScalar(0.25);
}
export function bounceMark(pos, color, strong) {
  floorWave.position.set(pos.x, 0.03, pos.z);
  floorWave.material.color.set(color);
  floorWave.material.opacity = strong ? 1 : 0.7;
  floorWave.scale.setScalar(0.16);
  floorWave.userData.v = strong ? 5 : 2.6;
  if (strong) dust(pos, 3);
}
export const lines = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { a: { value: 0 }, t: time, r: { value: 1.7 } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 p; uniform float a, t, r; float h(float n){ return fract(sin(n) * 43758.5453); }
    void main(){ vec2 d = p; d.x *= r; float g = atan(d.y, d.x) * 22.0, i = floor(g), s = h(i + floor(t * 24.0) * 7.0), w = smoothstep(0.5, 0.0, abs(fract(g) - 0.5) / max(0.05, s * 0.9)); gl_FragColor = vec4(vec3(1.0), step(0.55, s) * w * smoothstep(0.75, 1.7, length(d)) * a); }`,
  }),
);
lines.frustumCulled = false;
lines.renderOrder = 20;
scene.add(lines);
export function speedLines(k) {
  lines.material.uniforms.a.value = Math.max(lines.material.uniforms.a.value, k);
}
