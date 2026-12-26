// Light trails of ball and racket.
import { C, clamp, movable } from './base.js';
import { time } from './sky.js';

/* ---------- Light trails ---------- */
// All shot effects compute directly in screen colors and blend premultiplied: opacity 0 only glows, 1 covers
export const FX = {
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
};
export const NOISE = `float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noiseOf(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  vec3 embers(float h){ return mix(mix(mix(vec3(0.75, 0.05, 0.02), vec3(1.0, 0.36, 0.03), smoothstep(0.05, 0.35, h)), vec3(1.0, 0.80, 0.18), smoothstep(0.32, 0.68, h)), vec3(1.0, 0.99, 0.88), smoothstep(0.66, 1.0, h)); }
  vec3 paint(vec3 c){ return pow(c, vec3(0.4545)); }`;
// kind 0: ball trail, 1: racket arc. fire 0..1 turns both into flames.
export function Ribbon(n, color, kind = 0) {
  this.n = n;
  this.pts = [];
  const g = (this.geo = new THREE.BufferGeometry()),
    sideways = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    sideways[i * 2] = -1;
    sideways[i * 2 + 1] = 1;
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n * 2), 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('q', new THREE.BufferAttribute(sideways, 1));
  const idx = [];
  for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setIndex(idx);
  this.mat = new THREE.ShaderMaterial({
    ...FX,
    uniforms: { c: { value: C(color) }, a: { value: 0 }, fireHit: { value: 0 }, t: time },
    vertexShader:
      'attribute float k, q; varying float v, w; void main(){ v = k; w = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying float v, w; uniform vec3 c; uniform float a, fireHit, t; ${NOISE}
    void main(){ vec3 b = paint(c); vec4 o;
      ${
        kind
          ? `float s = 0.5 - 0.5 * w, st = 0.55 + 0.45 * noiseOf(vec2(s * 17.0, v * 1.5)), m = v * v * smoothstep(0.0, 0.75, s) * st;      // s 1 = tip of the racket
      float edgeOf = smoothstep(0.80, 0.97, s) * v; o = vec4(b * m * 0.75 + vec3(1.0) * edgeOf * 0.8, m * 0.35 + edgeOf * 0.4);
      float h = v * 0.75 + s * 0.45 - 0.28 + (noiseOf(vec2(s * 5.0, v * 6.0 + t * 14.0)) - 0.5) * 0.8;`
          : `float r = abs(w), st = 0.6 + 0.4 * noiseOf(vec2(w * 5.0, v * 2.0)), m = smoothstep(1.0, 0.1, r) * pow(v, 1.3) * st, core = smoothstep(0.42, 0.0, r) * v * v;
      o = vec4(b * m * 0.95 + vec3(1.0) * core * 0.75, m * 0.45 + core * 0.4);
      float x = (1.0 - v) * 7.0 - t * 16.0, h = v * 1.12 - r * r * 0.62 - 0.10 + (noiseOf(vec2(w * 2.2, x)) * 0.65 + noiseOf(vec2(w * 5.0 + 9.0, x * 2.1)) * 0.35 - 0.5) * (1.45 - v * 0.7);`
      }
      float f = smoothstep(0.03, 0.24, h) * smoothstep(0.0, 0.12, v) * smoothstep(1.0, 0.82, abs(w)); o = mix(o, vec4(embers(h) * f, f * 0.88), fireHit);
      gl_FragColor = o * a; }`,
  });
  this.mesh = new THREE.Mesh(g, this.mat);
  this.mesh.frustumCulled = false;
  this.mesh.renderOrder = 6;
  movable.add(this.mesh);
}
// edges: [[a, b], ...] newest first
Ribbon.prototype.draw = function (edges, alpha) {
  this.mesh.visible = alpha > 0.01 && edges.length > 2;
  if (!this.mesh.visible) return;
  const p = this.geo.attributes.position,
    k = this.geo.attributes.k,
    m = Math.min(edges.length, this.n);
  for (let i = 0; i < this.n; i++) {
    const [a, b] = edges[Math.min(i, m - 1)],
      v = Math.max(0, 1 - i / (m - 1));
    p.setXYZ(i * 2, a.x, a.y, a.z);
    p.setXYZ(i * 2 + 1, b.x, b.y, b.z);
    k.setX(i * 2, v);
    k.setX(i * 2 + 1, v);
  }
  p.needsUpdate = k.needsUpdate = true;
  this.mat.uniforms.a.value = alpha;
};
export function updateSmear(p, dt) {
  p.smear ||= new Ribbon(14, 0xf4fbff, 1);
  const e = (p.edges ||= []);
  const v = e.length ? p.tip.distanceTo(e[0][0]) / Math.max(dt, 0.004) : 0;
  e.unshift([p.tip.clone(), p.root.clone()]);
  if (e.length > 12) e.pop();
  p.smearK = Math.max((p.smearK || 0) - dt * 5, clamp((v - 8) / 13, 0, 1));
  p.smear.draw(e, p.smearK);
}
