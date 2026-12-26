// The ball with glow, flame and shadow.
import { SUN } from '../figures/skeleton.js';
import { C, V, camera, canvasTexture, glow, movable } from './base.js';
import { time } from './sky.js';
import { blobMat } from './courtside.js';
import { FX, NOISE, Ribbon } from './trails.js';
import { spark } from './particles.js';

/* ---------- Ball ---------- */
export const ball = new THREE.Mesh(
  new THREE.SphereGeometry(0.125, 20, 14),
  new THREE.MeshLambertMaterial({
    emissive: 0x9db800,
    emissiveIntensity: 0.55,
    map: canvasTexture(128, 64, (g) => {
      g.fillStyle = '#d6ee2a';
      g.fillRect(0, 0, 128, 64);
      g.strokeStyle = '#fbffe8';
      g.lineWidth = 5;
      g.beginPath();
      for (let x = -4; x <= 132; x += 4) g.lineTo(x, 32 + Math.sin((x / 128) * Math.PI * 4) * 17);
      g.stroke();
    }),
  }),
);
movable.add(ball);
// On the bright beach the ball gets a dark edge, otherwise it gets lost in the sand
export const ballOutline = new THREE.Mesh(
  new THREE.SphereGeometry(0.158, 16, 10),
  new THREE.MeshBasicMaterial({ color: 0x2c3a08, side: THREE.BackSide }),
);
ballOutline.visible = false;
ball.add(ballOutline);
const ballGlow = glow(0xd8ff3a, 1.1, 0.5),
  ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMat().clone());
ballShadow.rotation.x = -Math.PI / 2;
ballShadow.renderOrder = 1;
movable.add(ballShadow, ballGlow);
const path = [],
  tail = new Ribbon(26, 0xdfff3a),
  curl = new Ribbon(30, 0xf2ff9a);
// A square that always faces the camera, also in the second half of the screen
export const toCamera =
  'uniform float s; varying vec2 q; void main(){ q = position.xy; vec4 m = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); m.xy += position.xy * s; m.z += 0.15; gl_Position = projectionMatrix * m; }';
export const shallow =
  'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const quadrat = new THREE.PlaneGeometry(2, 2);
export const effect = (vertexShader, u, core, sorting, opt = {}) => {
  const m = new THREE.Mesh(
    quadrat,
    new THREE.ShaderMaterial({
      ...FX,
      ...opt,
      uniforms: { t: time, c: { value: C(0xffffff) }, a: { value: 0 }, ...u },
      vertexShader,
      fragmentShader: `varying vec2 q; uniform vec3 c; uniform float t, a; ${Object.keys(u)
        .filter((k) => k !== 's')
        .map((k) => `uniform float ${k};`)
        .join(' ')} ${NOISE} void main(){ float r = length(q); if (r > 1.0) discard; ${core} }`,
    }),
  );
  m.frustumCulled = false;
  m.visible = false;
  m.renderOrder = sorting;
  movable.add(m);
  return m;
};
// The burning head of the fireball
const emberHead = effect(
  toCamera,
  { s: { value: 0.5 } },
  'float w = atan(q.y, q.x), h = 1.25 - r * 1.5 + (noiseOf(vec2(w * 1.6, r * 3.0 - t * 11.0)) - 0.5) * 0.75 * smoothstep(0.15, 0.6, r), f = smoothstep(0.03, 0.3, h) * smoothstep(1.0, 0.8, r); gl_FragColor = vec4(embers(h) * f, f * 0.85) * a;',
  7,
);
// Glow of the ball on the court
const shineOf = effect(shallow, {}, 'float f = pow(1.0 - r, 2.2) * a; gl_FragColor = vec4(paint(c) * f, 0.0);', 2);
shineOf.rotation.x = -Math.PI / 2;
// Shock waves: rings across the path the ball was shot through
export const press = Array.from({ length: 5 }, () =>
  effect(
    shallow,
    { alt: { value: 1 } },
    'float R = 0.35 + 0.58 * sqrt(alt), k = smoothstep(0.16 * (1.0 - alt) + 0.02, 0.0, abs(r - R)) * (1.0 - alt), i = smoothstep(R, R - 0.35, r) * 0.0 + smoothstep(R - 0.4, R, r) * step(r, R) * 0.22 * (1.0 - alt); gl_FragColor = vec4((mix(paint(c), vec3(1.0), 0.45) * k + paint(c) * i) * a, k * 0.35 * a);',
    6,
  ),
);
let pressNo = 0;
const pressPos = V(),
  front = V(0, 0, 1);
function shockwave(p, facingDir) {
  const m = press[(pressNo = (pressNo + 1) % press.length)];
  m.position.copy(p);
  m.quaternion.setFromUnitVectors(front, sideV.copy(facingDir).normalize());
  m.userData.t = 0;
  m.material.uniforms.c.value.copy(tail.mat.uniforms.c.value);
  m.material.uniforms.a.value = look.fire ? 1 : 0.75;
  m.scale.setScalar(look.fire ? 0.72 : 0.8);
}
const LOOK = {
  drive: 0xd4f53a,
  topspin: 0xe6ff4a,
  slice: 0xb6fff2,
  lob: 0xffffff,
  stopShot: 0xffd0e4,
  rescue: 0xc9d7de,
  matt: 0xb0bfc8,
  high: 0xffffff,
  fire: 0xff8a1f,
  attack: 0xff4a35,
};
const look = { size: 1, fire: false, curl: false };
export function setTrail(name, size = 1) {
  const c = LOOK[name] ?? LOOK.drive;
  tail.mat.uniforms.c.value.set(c);
  ballGlow.material.color.set(name === 'fire' || name === 'attack' ? 0xffa03a : c);
  look.size = size;
  look.fire = name === 'fire' || name === 'attack';
  look.curl = name === 'topspin' && size > 1.2;
  look.waves = look.fire ? 3 : size > 1.35 ? 2 : 0;
  look.start = true;
  tail.mat.uniforms.fireHit.value = look.fire ? 1 : 0;
}
const sideV = V(),
  toCam = V(),
  seg = V(),
  upV = V();
export function updateBall(visible, dt, T) {
  ball.visible = ballGlow.visible = ballShadow.visible = visible;
  if (!visible) {
    tail.mesh.visible = curl.mesh.visible = emberHead.visible = shineOf.visible = false;
    return;
  }
  const p = ball.position;
  ball.rotation.x -= dt * 14;
  ball.rotation.y += dt * 5;
  if (path.length && p.distanceTo(path[0]) > 3) path.length = 0;
  path.unshift(p.clone());
  if (path.length > 26) path.pop();
  if (look.start) {
    look.start = false;
    pressPos.copy(p);
  }
  if (look.waves > 0 && path.length > 1 && p.distanceTo(pressPos) > 1.7) {
    look.waves--;
    pressPos.copy(p);
    shockwave(p, seg.copy(p).sub(path[1]));
  }
  const w = (look.fire ? 0.105 : 0.125) * look.size,
    edges = [],
    spin = [];
  for (let i = 0; i < path.length; i++) {
    seg.copy(path[Math.max(0, i - 1)]).sub(path[Math.min(path.length - 1, i + 1)]);
    toCam.copy(camera.position).sub(path[i]);
    sideV.crossVectors(seg, toCam).normalize();
    upV.crossVectors(sideV, seg).normalize();
    const z = i / path.length,
      k = w * (look.fire ? Math.sin(Math.min(1, z * 5 + 0.45) * 1.57) * (1 - z * 0.45) : 1 - z * 0.8),
      at0 = (a) => path[i].clone().addScaledVector(sideV, a);
    edges.push([at0(k), at0(-k)]);
    if (look.curl) {
      const a = i * 0.62 - T * 9,
        r = 0.2 + i * 0.012,
        c = at0(Math.cos(a) * r).addScaledVector(upV, Math.sin(a) * r);
      spin.push([c.clone().addScaledVector(upV, 0.022), c.addScaledVector(upV, -0.022)]);
    }
  }
  tail.draw(edges, 1);
  curl.draw(spin, look.curl ? 0.75 : 0);
  ballGlow.visible = !look.fire;
  ballGlow.position.copy(p);
  ballGlow.scale.setScalar(0.95 * (0.8 + look.size * 0.25));
  emberHead.visible = look.fire;
  emberHead.position.copy(p);
  emberHead.material.uniforms.a.value = 1;
  emberHead.material.uniforms.s.value = 0.17 + 0.075 * look.size + Math.random() * 0.03;
  const near = 1 / (1 + p.y * p.y * (look.fire ? 0.22 : 0.7));
  shineOf.visible = true;
  shineOf.position.set(p.x, 0.026, p.z);
  shineOf.scale.setScalar((look.fire ? 1.3 + 0.5 * look.size : 0.7 + 0.5 * look.size) * (0.8 + p.y * 0.18));
  shineOf.material.uniforms.c.value.set(look.fire ? 0xff7a1c : ballGlow.material.color);
  shineOf.material.uniforms.a.value = near * (look.fire ? 0.85 + Math.random() * 0.25 : 0.3);
  ballShadow.position.set(p.x + p.y * SUN.x, 0.022, p.z + p.y * SUN.z);
  ballShadow.scale.setScalar(0.42 + p.y * 0.05);
  ballShadow.material.opacity = 1 / (1 + p.y * 0.25);
  // Embers fall from the tail and fade on the court, smoke stays behind
  if (look.fire) {
    for (let n = dt * 60 * (look.size > 2 ? 2.2 : 1.1); n > Math.random(); n--)
      spark(
        p,
        Math.random() < 0.5 ? 0xffb52a : 0xff6a1a,
        0.4 + Math.random() * 0.5,
        (Math.random() - 0.5) * 3,
        Math.random() * 2,
        (Math.random() - 0.5) * 3,
        0.05 + Math.random() * 0.07,
        0,
        7,
      );
    if (path.length > 5 && Math.random() < dt * 34)
      spark(
        path[5],
        0x5a5578,
        0.7 + Math.random() * 0.4,
        (Math.random() - 0.5) * 0.5,
        0.5,
        (Math.random() - 0.5) * 0.5,
        0.7 + look.size * 0.15,
        4,
        -0.6,
      );
  }
}
