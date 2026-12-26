// Sparks, splinters, dust and confetti in one draw call.
import { LIGHTWEIGHT } from '../light.js';
import { C, V, camera, clamp, movable } from './base.js';
import { beachOn } from '../graphics.js';

/* ---------- Particles: sparks, splinters, dust, confetti in one draw call ---------- */
const PN = 460,
  parts = Array.from({ length: PN }, () => ({ life: 0, max: 1, p: V(), v: V(), c: C(0), s: 0, kind: 0, g: 12, a: 0 })),
  pGeo = new THREE.BufferGeometry();
for (const [n, k] of [
  ['position', 3],
  ['col', 4],
  ['fx', 3],
])
  pGeo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(PN * k), k).setUsage(THREE.DynamicDrawUsage));
export const pMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { px: { value: 500 } },
  vertexShader:
    'attribute vec4 col; attribute vec3 fx; varying vec4 c; varying vec2 k; uniform float px; void main(){ c = col; k = fx.yz; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = fx.x * px / -p.z; }',
  fragmentShader: `varying vec4 c; varying vec2 k; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y; float a; vec3 o = c.rgb;
    if (k.x > 3.5) { float f = exp(-dot(q, q) * 3.0) * smoothstep(1.0, 0.6, length(q)) * c.a * 0.22; gl_FragColor = vec4(vec3(0.52, 0.52, 0.68) * f, f);
      return; }
    if (k.x > 2.5) { float r = length(q); float f = exp(-r * r * 3.2) * smoothstep(1.0, 0.6, r) * c.a; gl_FragColor = vec4(o * f, f * 0.55);
      return; }
    if (k.x < 0.5) a = smoothstep(1.0, 0.35, length(q));                                              // Spark
    else if (k.x < 1.5) { vec2 r = vec2(q.x * cos(k.y) + q.y * sin(k.y), -q.x * sin(k.y) + q.y * cos(k.y)); a = smoothstep(1.0, 0.75, abs(r.x) + abs(r.y) * 7.0); o = mix(o, vec3(1.0, 1.0, 0.85), smoothstep(0.7, 0.1, abs(r.x) + abs(r.y) * 9.0)); }   // Shard
    else { float b = 0.0; for (int i = 0; i < 5; i++) { float n = k.y + float(i) * 1.256; b = max(b, smoothstep(0.52, 0.47, length(q - vec2(cos(n), sin(n)) * 0.4))); } a = max(b, smoothstep(0.6, 0.55, length(q)));   // Comic cloud
      o = mix(o * 0.78, o, smoothstep(-0.45, 0.35, q.y + q.x * -0.4)); }
    a *= c.a; if (a < 0.01) discard; gl_FragColor = vec4(o, 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * a, k.x < 1.5 && k.x > 0.5 ? a * 0.7 : a); }`,
});
const pPoints = new THREE.Points(pGeo, pMat);
pPoints.frustumCulled = false;
pPoints.renderOrder = 6;
movable.add(pPoints);
let nextPart = 0;
const vv = V();
export const low = V();
export function spark(pos, color, life, vx, vy, vz, size = 0.13, kind = 0, g = 12) {
  const p = parts[(nextPart = (nextPart + 1) % PN)];
  p.life = p.max = life;
  p.p.copy(pos);
  p.v.set(vx, vy, vz);
  p.c.set(color);
  p.s = size;
  p.kind = kind;
  p.g = g;
  p.a = Math.random() * 6.3;
}
// Burst of flames from the floor, for the victory ceremony
export function fountain(x, z) {
  for (let i = 0; i < 6; i++) {
    low.set(x + (Math.random() - 0.5) * 0.3, 0.1 + Math.random() * 0.5, z);
    spark(
      low,
      0xffffff,
      0.35 + Math.random() * 0.38,
      (Math.random() - 0.5) * 1.5,
      5 + Math.random() * 5.5,
      (Math.random() - 0.5) * 1.5,
      0.95,
      3,
      2,
    );
  }
}
export function burst(pos, n, color, force = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283,
      b = Math.acos(Math.random() * 2 - 1),
      v = (3 + Math.random() * 6) * force,
      sh = i % 3 !== 0;
    spark(
      pos,
      sh ? 0xffd34a : color,
      0.22 + Math.random() * 0.3,
      Math.cos(a) * Math.sin(b) * v,
      Math.cos(b) * v * 0.8 + 1.2,
      Math.sin(a) * Math.sin(b) * v - 1,
      sh ? 0.45 + Math.random() * 0.45 * force : 0.1 + Math.random() * 0.08,
      sh ? 1 : 0,
      sh ? 3 : 12,
    );
  }
}
export function dust(pos, n = 1) {
  for (let i = 0; i < n; i++) {
    low.set(pos.x + (Math.random() - 0.5) * 0.5, 0.12 + Math.random() * 0.1, pos.z + (Math.random() - 0.3) * 0.4);
    spark(
      low,
      beachOn ? 0xf2d9a6 : 0xc9d8f0,
      0.4 + Math.random() * 0.25,
      (Math.random() - 0.5) * 2.6,
      0.5 + Math.random() * 1.1,
      (Math.random() - 0.3) * 1.6,
      0.2 + Math.random() * 0.24,
      2,
      0.6,
    );
    if (Math.random() < 0.35)
      spark(
        low,
        beachOn ? 0xe0bb7c : 0xa9bfe6,
        0.4,
        (Math.random() - 0.5) * 4,
        2 + Math.random() * 1.5,
        Math.random() * 2,
        0.07,
        0,
        9,
      );
  }
}
export function confetti(x, z) {
  const c = [0xff6a4d, 0xffc62e, 0x2fc0a4, 0xffffff, 0x3d8bff, 0xef6aa0];
  for (let i = 0; i < 190; i++) {
    low.set(x + (Math.random() - 0.5) * 13, 6 + Math.random() * 4, z - 4 - Math.random() * 6);
    spark(
      low,
      c[i % 6],
      2.2 + Math.random() * 1.4,
      (Math.random() - 0.5) * 3,
      Math.random() * 2,
      (Math.random() - 0.5) * 2,
      0.17,
      0,
      2.2,
    );
  }
}
export function updateParts(dt) {
  const P = pGeo.attributes.position,
    K = pGeo.attributes.col,
    F = pGeo.attributes.fx;
  let any = false;
  for (let i = 0; i < PN; i++) {
    const p = parts[i];
    if (p.life <= 0) {
      F.setXYZ(i, 0, 0, 0);
      continue;
    }
    any = true;
    p.life -= dt;
    p.v.y -= p.g * dt;
    if (p.kind === 2 || p.kind === 4) p.v.multiplyScalar(1 - dt * 4);
    p.p.addScaledVector(p.v, dt);
    if (p.p.y < 0.05) {
      p.p.y = 0.05;
      p.v.multiplyScalar(0.4);
      p.v.y *= -0.6;
    }
    const a = clamp(p.life / p.max, 0, 1);
    let red = p.a;
    if (p.kind === 3) p.c.setRGB(1, 0.08 + 0.62 * a * a, 0.01 + 0.22 * a * a * a);
    if (p.kind === 1) {
      vv.copy(p.v).transformDirection(camera.matrixWorldInverse);
      red = Math.atan2(vv.y, vv.x);
    }
    P.setXYZ(i, p.p.x, p.p.y, p.p.z);
    K.setXYZW(
      i,
      p.c.r,
      p.c.g,
      p.c.b,
      p.kind === 2
        ? Math.min(1, a * 2.2)
        : p.kind === 4
          ? a * Math.min(1, (1 - a) * 8)
          : p.kind === 3
            ? Math.min(1, a * 3) * Math.min(1, 0.25 + (1 - a) * 6)
            : Math.min(1, a * 3),
    );
    F.setXYZ(
      i,
      p.s *
        (p.kind === 2
          ? 1.5 - 0.7 * a
          : p.kind === 1
            ? 0.4 + a * 0.6
            : p.kind === 3
              ? 0.35 + 0.65 * a
              : p.kind === 4
                ? 1.6 - 0.9 * a
                : 1),
      p.kind,
      red,
    );
  }
  pPoints.visible = any;
  if (any || !LIGHTWEIGHT) P.needsUpdate = K.needsUpdate = F.needsUpdate = true;
}
