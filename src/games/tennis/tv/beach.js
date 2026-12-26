// The court at the beach: bright afternoon, sand-colored court on a spit of land, the sea behind and to the left, a handful of spectators.
// It is only built when somebody chooses it. setVenue() in graphics.js switches, net, ball and effects are there as well.

import { Bystander } from './figures/bystander.js';
import { SUN } from './figures/skeleton.js';
import {
  V,
  WHITE_HEX,
  WOOD,
  WOOD_ALT,
  addPart,
  at,
  box,
  hills,
  lying,
  palmTree,
  parasol,
  plank,
  random,
  rod,
  sheetMesh,
  sphere,
  tube,
} from './beach/shapes.js';
import { WIDTH_REACH, noiseImage, sinks } from './beach/terrain.js';
import { B, T, courtImage } from './beach/court-image.js';

// w: tools from graphics.js { far, time, paint, boardTex, FONT, group }
export function buildBeach({ far, time, paint, boardTex, FONT, group }) {
  const noise = { value: noiseImage() },
    u = { t: time, noiseOf: noise };

  /* ---------- Sky ---------- */
  const sky = far(
    new THREE.Mesh(
      new THREE.SphereGeometry(170, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: u,
        vertexShader:
          'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 d; uniform float t; uniform sampler2D noiseOf;
      void main(){ vec3 n = normalize(d); float y = n.y + 0.06, a = atan(n.x, -n.z) * 0.15915; vec3 c = mix(vec3(0.60, 0.86, 0.95), vec3(0.20, 0.60, 0.92), smoothstep(0.0, 0.22, y)); c = mix(c, vec3(0.05, 0.30, 0.76), smoothstep(0.15, 0.75, y));
        vec2 q = vec2(a * 5.0 + t * 0.0011, y * 1.7); float f = texture2D(noiseOf, q).r * 0.7 + texture2D(noiseOf, q * 2.7 + 0.3).r * 0.3, w = smoothstep(0.50, 0.66, f) * smoothstep(0.015, 0.08, y) * smoothstep(0.95, 0.35, y), u2 = texture2D(noiseOf, q + vec2(0.012, 0.045)).r;
        c = mix(c, mix(vec3(0.72, 0.82, 0.93), vec3(1.0, 0.985, 0.95), smoothstep(0.10, -0.06, u2 - f + 0.02)), w * 0.92); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}`,
      }),
    ),
  );
  sky.renderOrder = -10;

  /* ---------- Sand and sea: one surface, the shader decides ---------- */
  {
    const R = [0, 8, 14, 19, 23, 27, 32, 38, 46, 56, 68, 82, 98, 116, 136, 160, WIDTH_REACH],
      S = 72,
      pos = [],
      idx = [];
    R.forEach((r) => {
      for (let i = 0; i < S; i++) {
        const a = (i / S) * 6.28319,
          x = Math.cos(a) * r,
          z = Math.sin(a) * r;
        pos.push(x, sinks(x, z) - 0.03, z);
      }
    });
    for (let j = 0; j < R.length - 1; j++)
      for (let i = 0; i < S; i++) {
        const a = j * S + i,
          b = j * S + ((i + 1) % S),
          c = a + S,
          d = b + S;
        if (j) idx.push(a, b, c);
        idx.push(b, d, c);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const m = far(
      new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          uniforms: u,
          vertexShader:
            'varying vec3 o; void main(){ o = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `varying vec3 o; uniform float t; uniform sampler2D noiseOf;
        float shore(vec2 p){ float a = p.y + 23.5 + sin(p.x * 0.11 + 1.0) * 1.7 + sin(p.x * 0.29) * 0.5, b = p.x + 18.5 + sin(p.y * 0.13) * 1.5 + sin(p.y * 0.31 + 2.0) * 0.5, h = clamp(0.5 + 0.5 * (b - a) / 13.0, 0.0, 1.0); return mix(b, a, h) - 13.0 * h * (1.0 - h); }
        void main(){ vec2 p = o.xz; float d = -shore(p), far = length(p - cameraPosition.xz); vec3 r1 = texture2D(noiseOf, p * 0.021).rgb;
          float run = sin(t * 0.55 + r1.r * 9.0) * 0.55 + sin(t * 0.31 + p.x * 0.12) * 0.35, e = d + run; vec3 c;                                  // e: water above this spot, runs back and forth
          if (e < 0.0) {
            vec3 k = texture2D(noiseOf, p * 0.17).rgb; float grain = texture2D(noiseOf, p * 0.71).g, dune = texture2D(noiseOf, vec2(p.x * 0.05 + p.y * 0.03, p.y * 0.22 + r1.r * 0.3)).r;
            c = vec3(0.86, 0.68, 0.42) * (0.80 + 0.22 * r1.r + 0.20 * (grain - 0.5) + 0.16 * (k.r - 0.5)) + vec3(0.10, 0.08, 0.05) * smoothstep(0.45, 0.65, dune); float wetness = smoothstep(-2.6, -0.5, d - 0.25 + (r1.r - 0.5) * 1.2);
            c = mix(c, vec3(0.50, 0.36, 0.215) + vec3(0.10, 0.15, 0.18) * smoothstep(-1.1, -0.1, d), wetness * 0.9); c = mix(c, vec3(0.30, 0.23, 0.12), smoothstep(0.62, 0.72, k.r) * smoothstep(0.7, 0.0, abs(d + 3.0 + (r1.r - 0.5) * 2.0)) * 0.35);
          } else {
            vec2 w = p * vec2(0.055, 0.085); float a = texture2D(noiseOf, w + vec2(t * 0.011, t * 0.017)).r, b = texture2D(noiseOf, w * 2.3 - vec2(t * 0.019, -t * 0.012)).r, ripples = texture2D(noiseOf, p * 0.075 + (a - 0.5) * 0.12 + t * 0.006).b;
            c = mix(vec3(0.36, 0.80, 0.70), vec3(0.045, 0.56, 0.62), smoothstep(0.0, 9.0, e)); c = mix(c, vec3(0.010, 0.27, 0.52), smoothstep(7.0, 44.0, e + (r1.r - 0.5) * 16.0)); c = mix(vec3(0.70, 0.62, 0.40), c, smoothstep(0.0, 2.2, e) * 0.92 + 0.05);
            float swell = a + b - 1.0; c += c * swell * 1.15; c += vec3(0.30, 0.42, 0.36) * ripples * smoothstep(12.0, 1.0, e) * 0.42; c += vec3(0.9, 1.0, 1.0) * smoothstep(0.24, 0.40, swell) * 0.20 * smoothstep(120.0, 30.0, far);
            float g = texture2D(noiseOf, p * vec2(0.19, 0.31) + vec2(t * 0.03, -t * 0.021)).g * texture2D(noiseOf, p * vec2(0.23, 0.27) - vec2(t * 0.027, t * 0.017)).g; c += vec3(1.0, 0.98, 0.88) * smoothstep(0.42, 0.52, g) * 0.9 * smoothstep(4.0, 14.0, e);      // Glitter
            // Three breakers roll towards the beach, the seam at the edge of the water always foams
            float q = e * 0.155 + t * 0.10 + (r1.r - 0.5) * 1.3, f = fract(q), br = smoothstep(0.72, 0.93, f) * smoothstep(1.0, 0.965, f), strength = smoothstep(19.0, 5.0, e) * smoothstep(0.3, 1.6, e), z = texture2D(noiseOf, p * 0.23 + vec2(t * 0.012)).r;
            float foam = br * strength * smoothstep(0.34, 0.56, z + br * 0.18) + smoothstep(0.85, 0.05, e) * smoothstep(0.30, 0.50, z + 0.10); c = mix(c, vec3(0.97, 0.99, 0.98), clamp(foam, 0.0, 1.0) * 0.94);
          }
          c = mix(c, vec3(0.52, 0.80, 0.90), smoothstep(60.0, 205.0, far) * 0.72); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}`,
        }),
      ),
    );
    m.renderOrder = -7;
  }
  {
    const m = far(
      new THREE.Mesh(
        new THREE.PlaneGeometry(B, T),
        new THREE.MeshBasicMaterial({ map: courtImage(FONT), transparent: true }),
      ),
    );
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = -4;
  }

  /* ---------- Everything that stands. `stands` casts a real shadow, `far` does not. ---------- */
  const stands = [],
    distant = [],
    sheet = [];
  for (const [x, z, h, n, d] of [
    [15.5, -20.5, 7.4, 1.8, 2.6],
    [19, -16.5, 8.4, 2.2, 0.4],
    [17.2, -2, 7.2, 1.5, 2.2],
    [23, -23, 6.6, 1.6, 5.4],
    [26, -14, 9, 2, 1.2],
    [31, -24, 7.6, 2.4, 0.2],
    [-15.6, -16.8, 6.6, 1.9, 3.9],
    [-15.2, 9.5, 7.2, 1.8, 2.9],
    [22, 4, 8, 1.6, 0.9],
    [35, -9, 8.6, 1.5, 2],
  ])
    stands.push(...palmTree(x, z, h, n, d, sheet));
  // Umpire's chair made of wood with a parasol
  {
    const x = -8.1,
      z = -0.2,
      m = at(x, 0, z, 0, Math.PI / 2),
      q = (geo, color, ...a) => stands.push({ geo, color, m: m.clone().multiply(at(...a)) });
    for (const s of [-1, 1])
      for (const k of [-1, 1]) q(box(0.09, 2.05, 0.09), WHITE_HEX, s * 0.42, 1.0, k * 0.34, -k * 0.1);
    for (let i = 0; i < 6; i++) q(box(0.76, 0.06, 0.1), WOOD, 0, 0.3 + i * 0.29, 0.49 - i * 0.03);
    q(box(1.0, 0.1, 0.8), WOOD, 0, 2.01, 0);
    q(box(0.95, 0.72, 0.08), WOOD, 0, 2.42, -0.4);
    q(box(0.72, 0.06, 0.3), WOOD, 0, 1.56, 0.44);
    for (const s of [-1, 1]) q(box(0.07, 0.06, 0.7), WHITE_HEX, s * 0.46, 2.42, 0);
    stands.push(...parasol(x - 0.62, z, 0xff7a5a, WHITE_HEX, 0, 0, 4.1, 1.25));
  }
  // Benches with a towel, cooler
  for (const [x, z, f] of [
    [-9.4, 3.7, 0x2fa9c9],
    [-9.4, -4.6, 0xff7a5a],
  ]) {
    for (const k of [-1, 1])
      stands.push(
        { geo: box(0.6, 0.46, 0.1), color: WHITE_HEX, m: at(x, 0.23, z + k * 0.9) },
        { geo: box(0.08, 0.95, 0.1), color: WHITE_HEX, m: at(x - 0.32, 0.5, z + k * 0.9, 0, 0, 0.12) },
      );
    for (let i = 0; i < 3; i++)
      stands.push(
        { geo: box(0.17, 0.06, 2.2), color: WOOD, m: at(x - 0.19 + i * 0.2, 0.49, z) },
        { geo: box(0.05, 0.13, 2.2), color: WOOD, m: at(x - 0.33 - i * 0.022, 0.62 + i * 0.17, z, 0, 0, 0.12) },
      );
    stands.push(
      { geo: box(0.64, 0.03, 0.6), color: f, m: at(x, 0.535, z + 0.45) },
      { geo: box(0.03, 0.5, 0.6), color: f, m: at(x - 0.3, 0.78, z + 0.45, 0, 0, 0.12) },
      { geo: box(0.62, 0.42, 0.42), color: 0xf4574a, m: at(x, 0.21, z - 1.75) },
      { geo: box(0.66, 0.1, 0.46), color: WHITE_HEX, m: at(x, 0.46, z - 1.75) },
    );
  }
  // Net posts made of wood
  for (const s of [-1, 1])
    stands.push(
      { geo: tube(0.09, 0.1, 1.16, 12), color: WOOD, m: at(s * 6.46, 0.58, 0) },
      { geo: sphere(10), color: WHITE_HEX, m: at(s * 6.46, 1.18, 0, 0, 0, 0, 0.12, 0.09, 0.12) },
    );
  // Low fence of posts and rope, with pennants at the back. You look over it at the sea.
  {
    const corner = [
        [-12.7, 13],
        [-12.7, -17.4],
        [12.7, -17.4],
        [12.7, 13],
      ],
      W = [0xff6a4d, 0xffc62e, 0x2fc0b4, WHITE_HEX, 0x3d8bff];
    let n = 0;
    for (let i = 0; i < 3; i++) {
      const a = V(corner[i][0], 0, corner[i][1]),
        b = V(corner[i + 1][0], 0, corner[i + 1][1]),
        l = a.distanceTo(b),
        N = Math.round(l / 2.9),
        placeAt = b.clone().sub(a).normalize(),
        ry = Math.atan2(-placeAt.z, placeAt.x);
      for (let j = 0; j <= N; j++) {
        const p = a.clone().lerp(b, j / N);
        if (j < N || i === 2)
          stands.push(
            { geo: tube(0.075, 0.09, 1.0, 9), color: WOOD_ALT, m: at(p.x, 0.5, p.z, 0, 0, Math.sin(j * 7) * 0.04) },
            { geo: tube(0.085, 0.08, 0.07, 9), color: WHITE_HEX, m: at(p.x, 1.0, p.z) },
          );
        if (j === N) continue;
        const e = a.clone().lerp(b, (j + 1) / N),
          S = 6,
          tauT = (k, y, deep) =>
            p
              .clone()
              .lerp(e, k)
              .setY(y - deep * 4 * k * (1 - k));
        for (const [y, deep] of [
          [0.88, 0.16],
          [0.5, 0.12],
        ])
          for (let k = 0; k < S; k++)
            stands.push(rod(tauT(k / S, y, deep), tauT((k + 1) / S, y, deep), 0.022, 0xf0e2c0));
        if (i === 1)
          for (let k = 0; k < 6; k++) {
            const o = tauT((k + 0.5) / 6, 0.88, 0.16),
              g = new THREE.BufferGeometry().setFromPoints([V(-0.15, 0, 0.02), V(0, -0.32, 0.05), V(0.15, 0, 0.02)]);
            g.computeVertexNormals();
            distant.push({ geo: g, color: W[n++ % 5], m: at(o.x, o.y, o.z, 0, ry) });
          }
      }
    }
  }
  // Spectator seats on the right, beach towels, boards, ball
  for (const [z, a] of [
    [-11.6, 0x2fa9c9],
    [-7.4, 0xff7a5a],
    [-3.2, 0xffc23a],
  ])
    stands.push(...parasol(15.0, z - 0.95, a, WHITE_HEX, 0.12, 1.2), ...lying(14.3, z, a));
  const cloth = (x, z, a, b, turn) => {
    for (let i = 0; i < 7; i++)
      distant.push({
        geo: new THREE.PlaneGeometry(0.98, 0.29),
        color: i % 2 ? a : b,
        m: at(x, 0.02, z, 0, turn).multiply(at(0, 0, (i - 3) * 0.29, -Math.PI / 2)),
      });
  };
  cloth(-14.6, -10.4, 0xff6a8a, WHITE_HEX, 1.2);
  cloth(-15.4, -7.6, 0x3d8bff, 0xffe27a, 1.5);
  cloth(14.6, 1.6, 0x2fc0b4, WHITE_HEX, 1.5);
  cloth(9.6, -20.2, 0xffc23a, WHITE_HEX, 0.3);
  stands.push(
    ...parasol(-15.6, -9, 0xffc23a, WHITE_HEX, 0.16, -1.1),
    ...plank(11.6, -19.4, 0xff6a4d, 0xffd66a, 0.35, 0.08),
    ...plank(12.5, -19.6, 0x2fc0b4, WHITE_HEX, 0.1, -0.05, 1.35),
    ...plank(13.4, -19.4, 0x3d6fe0, 0xffc23a, -0.2, 0.06),
  );
  for (let i = 0; i < 6; i++)
    stands.push({
      geo: new THREE.SphereGeometry(0.27, 4, 8, (i * Math.PI) / 3, Math.PI / 3),
      color: [0xff5a4a, WHITE_HEX, 0x2f8fe0, WHITE_HEX, 0xffc62e, WHITE_HEX][i],
      m: at(-13.9, 0.26, -13.4, 0.5, 0.4, 0.3),
    });
  // Beach bar with a thatched roof
  {
    const x = 21,
      z = -9,
      m = at(x, 0, z, 0, -0.45),
      q = (geo, color, ...a) => stands.push({ geo, color, m: m.clone().multiply(at(...a)) });
    for (const s of [-1, 1]) for (const k of [-1, 1]) q(tube(0.09, 0.11, 2.7, 8), WOOD_ALT, s * 1.9, 1.35, k * 1.25);
    for (let i = 0; i < 9; i++) q(box(0.4, 1.05, 0.08), i % 2 ? WOOD : 0xd09a63, -1.68 + i * 0.42, 0.55, 1.25);
    q(box(4.2, 0.09, 0.6), 0xe8c08a, 0, 1.12, 1.3);
    for (const [y, r, h, f] of [
      [2.75, 3.5, 0.9, 0xd9b25e],
      [3.25, 2.7, 0.85, 0xe5c274],
      [3.75, 1.8, 0.85, 0xeccd84],
    ])
      q(new THREE.CylinderGeometry(r * 0.34, r, h, 14, 1), f, 0, y, 0, 0, 0, 0, 1, 1, 0.8);
    q(box(2.5, 0.5, 0.07), 0x1f8fa0, 0, 2.35, 1.42);
    for (const [k, f] of [
      [-1.2, 0xff6a4d],
      [-0.8, 0xffd23a],
      [0.9, 0x7ad04a],
      [1.3, 0xff8a3a],
    ])
      q(tube(0.08, 0.06, 0.26, 8), f, k, 1.3, 1.35);
  }
  // Lifeguard tower
  {
    const x = 17.6,
      z = -21.5,
      m = at(x, 0, z, 0, 0.3),
      q = (geo, color, ...a) => stands.push({ geo, color, m: m.clone().multiply(at(...a)) });
    for (const s of [-1, 1])
      for (const k of [-1, 1]) q(box(0.13, 1.9, 0.13), WHITE_HEX, s * 0.95, 0.95, k * 0.8, k * -0.07, 0, s * 0.07);
    q(box(2.4, 0.12, 2.1), WOOD, 0, 1.9, 0);
    q(box(1.7, 1.35, 1.3), WHITE_HEX, 0, 2.6, -0.2);
    q(box(1.72, 0.34, 1.32), 0xf4483a, 0, 2.3, -0.2);
    q(box(1.1, 0.6, 0.06), 0x2b5f7a, 0, 2.86, 0.47);
    q(box(2.3, 0.12, 1.9), 0xf4483a, 0, 3.35, -0.1, 0.1);
    for (let i = 0; i < 5; i++) q(box(0.7, 0.06, 0.2), WOOD, 0, 0.3 + i * 0.36, 1.75 - i * 0.16);
  }
  // Pier with a rowing boat
  {
    const a = V(-15, 0.34, -21),
      b = V(-27, 0.3, -46),
      placeAt = b.clone().sub(a),
      l = placeAt.length(),
      ry = Math.atan2(placeAt.x, placeAt.z),
      N = 44;
    for (let i = 0; i < N; i++) {
      const p = a.clone().lerp(b, i / N);
      stands.push({
        geo: box(1.9, 0.07, (l / N) * 0.86),
        color: i % 3 ? WOOD : 0xcf9d66,
        m: at(p.x, 0.36 + sinks(p.x, p.z), p.z, 0, ry),
      });
      if (i % 6 === 0)
        for (const s of [-1, 1])
          stands.push({
            geo: tube(0.1, 0.1, 1.5, 7),
            color: WOOD_ALT,
            m: at(p.x, sinks(p.x, p.z), p.z, 0, ry).multiply(at(s * 0.98, 0.2, 0)),
          });
    }
  }
  // Small wooden scoreboard
  {
    const m = at(-9.6, 2.35, -18.9, 0, 0.3);
    for (const s of [-1, 1])
      stands.push({ geo: tube(0.09, 0.1, 3.1, 8), color: WOOD_ALT, m: m.clone().multiply(at(s * 2.35, -0.8, -0.1)) });
    stands.push({ geo: box(5.5, 1.6, 0.12), color: WOOD, m: m.clone().multiply(at(0, 0, -0.08)) });
    const t = far(new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({ map: boardTex })));
    t.applyMatrix4(m);
  }
  // Bushes on the dunes
  for (let i = 0; i < 26; i++) {
    const x = 15.5 + random() * 24,
      z = -21 + random() * 30,
      f = random();
    if (Math.hypot(x - 21, z + 9) < 4 || (x < 17 && z > -14)) continue;
    for (let k = 0; k < 4; k++)
      distant.push({
        geo: sphere(7),
        color: [0x4f9f48, 0x6db24c, 0x3d8a44, 0x86c257][(i + k) % 4],
        m: at(
          x + (random() - 0.5) * 1.3,
          0.2 + random() * 0.25,
          z + (random() - 0.5) * 1.1,
          0,
          0,
          0,
          0.45 + f * 0.4,
          0.4 + f * 0.35,
          0.45 + f * 0.4,
        ),
      });
  }
  // Islands and the spit of land on the right
  distant.push(
    hills(-66, -140, 30, 14, 11, 0.42, 0.2, 1),
    hills(-36, -150, 14, 9, 5.5, 0.48, 0, 4),
    hills(70, -78, 34, 19, 11, 0.24, 0.35, 2.2),
    hills(104, -96, 34, 24, 18, 0.36, 0.2, 5),
    hills(-150, 18, 13, 28, 11, 0.45, 0, 3),
    hills(-140, -46, 9, 15, 7, 0.55, 0, 6),
    hills(66, -20, 24, 26, 9, 0.18, 0, 7),
    hills(74, 26, 26, 30, 11, 0.2, 0, 8),
  );
  for (const [x, z, s] of [
    [37, -56, 1.6],
    [34.4, -58.5, 1],
    [40, -53, 1.2],
    [-21, -31, 0.7],
    [-22.4, -30, 0.45],
  ])
    distant.push({
      geo: new THREE.IcosahedronGeometry(s, 1),
      color: 0x9a8470,
      m: at(x, sinks(x, z) + 0.05, z, x, z, 1, 1.4, 0.9, 1.1),
    });

  const geoS = addPart(stands),
    geoB = sheetMesh(sheet);
  far(new THREE.Mesh(geoS, paint));
  far(new THREE.Mesh(addPart(distant), paint));
  const foliage = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  foliage.onBeforeCompile = (s) => {
    s.uniforms.t = time;
    s.vertexShader =
      'attribute float blows; uniform float t;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n { float a = t * 1.15 + position.x * 0.45 + position.z * 0.3; transformed += vec3(sin(a) * 0.035, sin(a * 1.7 + blows) * 0.05, cos(a * 0.8) * 0.03) * blows; }',
      );
  };
  far(new THREE.Mesh(geoB, foliage));
  // Shadows: the same shapes, pressed flat onto the sand, in the same direction as for the figures
  const shallow = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    stencilWrite: true,
    stencilRef: 255,
    stencilFunc: THREE.NotEqualStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: `void main(){ vec3 p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x + p.y * ${SUN.x.toFixed(3)}, 0.012, p.z + p.y * ${SUN.z.toFixed(3)}, 1.0); }`,
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.20, 0.10, 0.13, 0.36); }',
  });
  for (const g of [geoS, geoB]) {
    const m = far(new THREE.Mesh(g, shallow));
    m.renderOrder = 1;
  }

  /* ---------- What moves: sailing boats, rowing boat, seagulls ---------- */
  const boats = [];
  const boat = (x, z, s, a, b, tempo, sideways = false) => {
    const p = [
      { geo: sphere(12), color: WHITE_HEX, m: at(0, 0.1, 0, 0, 0, 0, 2.2, 0.5, 0.65) },
      { geo: tube(0.05, 0.06, 5.4, 6), color: 0x8a6a4a, m: at(0.2, 2.9, 0) },
    ];
    for (const [f, l] of [
      [
        a,
        [
          [0.05, 0.7],
          [0.05, 5.5],
          [-2.2, 0.8],
        ],
      ],
      [
        b,
        [
          [0.4, 0.8],
          [0.35, 4.6],
          [2.0, 0.7],
        ],
      ],
    ]) {
      const g = new THREE.BufferGeometry().setFromPoints(l.map(([q, y]) => V(q, y, 0)));
      g.computeVertexNormals();
      p.push({ geo: g, color: f });
    }
    const m = far(new THREE.Mesh(addPart(p), paint));
    m.scale.setScalar(s);
    boats.push({ m, x, z, tempo, sideways, n: boats.length });
  };
  boat(-8, -88, 1.5, 0xff6a4d, WHITE_HEX, 0.35);
  boat(24, -112, 1.6, WHITE_HEX, 0xffc23a, -0.3);
  boat(-52, -66, 1.3, WHITE_HEX, 0x3d8bff, 0.25);
  boat(-74, 6, 1.5, 0xffc23a, WHITE_HEX, 0.3, true);
  boat(-60, -34, 1.2, WHITE_HEX, 0xff6a4d, -0.2, true);
  const barge = far(
    new THREE.Mesh(
      addPart([
        {
          geo: new THREE.SphereGeometry(1, 14, 7, 0, 6.2832, Math.PI / 2, Math.PI / 2),
          color: 0xe8504a,
          m: at(0, 0.32, 0, 0, 0, 0, 0.62, 0.5, 1.6),
        },
        { geo: new THREE.CircleGeometry(1, 18), color: 0x7a4a2a, m: at(0, 0.2, 0, -Math.PI / 2, 0, 0, 0.55, 1.5, 1) },
        { geo: box(1.1, 0.06, 0.3), color: WOOD, m: at(0, 0.32, 0.2) },
      ]),
      paint,
    ),
  );
  const vp = [],
    vn = [],
    vf = [];
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1])
      for (const [x, z, k] of [
        [0, -0.28, 0],
        [0, 0.22, 0],
        [0.62, 0.02, 0.6],
        [0.62, 0.02, 0.6],
        [0.62, -0.26, 0.6],
        [0, -0.28, 0],
        [0.62, -0.26, 0.6],
        [0.62, 0.02, 0.6],
        [1.35, 0.2, 1],
      ]) {
        vp.push(x * s, 0, z);
        vn.push(i, k);
        vf.push(k > 0.9 ? 0.25 : 1);
      }
  const vg = new THREE.BufferGeometry();
  vg.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
  vg.setAttribute('v', new THREE.Float32BufferAttribute(vn, 2));
  vg.setAttribute('bright', new THREE.Float32BufferAttribute(vf, 1));
  const gulls = far(
    new THREE.Mesh(
      vg,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: u,
        vertexShader: `attribute vec2 v; attribute float bright; uniform float t; varying float h; void main(){ h = bright; float n = v.x, w = t * (0.16 + n * 0.013) + n * 1.9, r = 13.0 + n * 3.2, segelt = smoothstep(-0.2, 0.5, sin(t * 0.7 + n * 2.0)); vec3 p = position; p.y += v.y * (0.28 + sin(t * 8.5 + n) * 0.55 * segelt); float a = -w; p = vec3(p.x * cos(a) + p.z * sin(a), p.y, -p.x * sin(a) + p.z * cos(a));
      p += vec3(cos(w) * r - 12.0 + n * 5.0, 5.2 + n * 0.75 + sin(t * 0.6 + n) * 0.6, sin(w) * r * 0.7 - 42.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
        fragmentShader:
          'varying float h; void main(){ gl_FragColor = vec4(mix(vec3(0.25, 0.28, 0.34), vec3(0.98), h), 1.0); }',
      }),
    ),
  );
  gulls.frustumCulled = false;

  /* ---------- The few people ---------- */
  const closed = (x, z, tx = 0, tz = -2) => Math.atan2(x - tx, z - tz),
    people = [],
    placeAt = (o, kindOf, x, y, z, d = closed(x, z)) => {
      const s = new Bystander(group, o, kindOf, x, y, z, d);
      people.push(s);
      return s;
    },
    S1 = 0xf2b98f,
    S2 = 0x7d4a30,
    S3 = 0xc98a5e;
  placeAt(
    {
      shirt: WHITE_HEX,
      twoUp: 0x2fa9c9,
      bottom: 0x2fa9c9,
      skin: S1,
      hair: 0xb8bec9,
      hairstyle: 0,
      extra: 'sunglasses',
      pattern: 0,
    },
    'sits',
    -8.05,
    1.56,
    -0.2,
    -Math.PI / 2,
  );
  placeAt(
    {
      shirt: 0xff7a5a,
      twoUp: 0xffe27a,
      bottom: WHITE_HEX,
      skin: S3,
      hair: 0x2a1b14,
      hairstyle: 1,
      extra: 'sunglasses',
      pattern: 2,
    },
    'sits',
    14.1,
    -0.06,
    -11.6,
    Math.PI / 2,
  );
  placeAt(
    {
      build: 'tender',
      shirt: 0x2fc0b4,
      twoUp: WHITE_HEX,
      bottom: 0x2fc0b4,
      skin: S1,
      hair: 0xe0b04e,
      hairstyle: 3,
      pattern: 1,
    },
    'sits',
    14.1,
    -0.06,
    -7.4,
    Math.PI / 2,
  );
  const standing = [
    placeAt(
      {
        build: 'tender',
        shirt: 0xffc23a,
        twoUp: WHITE_HEX,
        bottom: 0xff6a8a,
        skin: S2,
        hair: 0x2a1b22,
        hairstyle: 8,
        pattern: 1,
      },
      'stands',
      6.6,
      0,
      -18.6,
    ),
    placeAt(
      {
        shirt: 0x3d8bff,
        twoUp: WHITE_HEX,
        bottom: 0xf0dcae,
        skin: S1,
        hair: 0x7a4526,
        hairstyle: 5,
        extra: 'hat',
        head: 0xff6a4d,
        pattern: 2,
      },
      'stands',
      7.7,
      0,
      -18.9,
    ),
    placeAt(
      {
        build: 'tender',
        shirt: 0xff6a8a,
        twoUp: WHITE_HEX,
        bottom: 0x3d8bff,
        skin: S1,
        hair: 0xc2452d,
        hairstyle: 2,
        pattern: 1,
      },
      'stands',
      -13.9,
      0,
      -5.2,
    ),
  ];
  placeAt(
    { shirt: 0xf7fafe, twoUp: 0xff7a5a, bottom: 0x1f8fa0, skin: S3, hair: 0x1f1720, hairstyle: 6, pattern: 0 },
    'stands',
    20.7,
    0,
    -9.6,
    0.9,
  ); // behind the bar
  placeAt(
    { shirt: 0xffc23a, twoUp: WHITE_HEX, bottom: 0x1f8fa0, head: 0xff7a5a, skin: S2, hair: 0x1f1720, extra: 'hat' },
    'stands',
    -4.6,
    0,
    -16.4,
  ); // ball kid at the back
  const kind = placeAt(
    { shirt: 0xffc23a, twoUp: WHITE_HEX, bottom: 0x1f8fa0, head: 0xff7a5a, skin: S1, hair: 0xe0b04e, extra: 'hat' },
    'squats',
    7.35,
    0,
    0.1,
    Math.PI / 2,
  ); // ball kid at the net

  let timeLeft = 0;
  return {
    picture(dt, cheering, ballPos, cameraOn) {
      timeLeft += dt;
      sky.position.copy(cameraOn.position); // otherwise the camera cuts a hole into it during the intro
      for (const p of people) p.gazeAt(dt, ballPos);
      standing.forEach((p, i) => {
        p.mesh.position.y =
          cheering > 0.35
            ? 0.3 * Math.min(1, cheering) * Math.abs(Math.sin(timeLeft * 6.4 + i * 1.3))
            : p.mesh.position.y * Math.exp(-dt * 12);
      }); // whoever stands hops when cheering
      kind.mesh.visible = cameraOn.x < 5 || Math.abs(cameraOn.z) > 4; // in the menu it would otherwise sit in front of the camera
      for (const b of boats) {
        const w = timeLeft * 0.012 * Math.sign(b.tempo) + b.n,
          gone = Math.sin(w) * 27 * Math.abs(b.tempo),
          prior = Math.cos(w) * b.tempo,
          x = b.x + (b.sideways ? 0 : gone),
          z = b.z + (b.sideways ? gone : 0);
        b.m.position.set(x, sinks(x, z) + Math.sin(timeLeft * 0.9 + b.n * 2) * 0.12, z); // across: sails in front of the court on the left, so the menu shows the sails from the side
        b.m.rotation.set(
          Math.sin(timeLeft * 0.7 + b.n) * 0.05,
          (prior < 0 ? Math.PI : 0) - (b.sideways ? Math.PI / 2 : 0),
          Math.sin(timeLeft * 0.8 + b.n) * 0.035,
        );
      }
      barge.position.set(-18.6, 0.02 + Math.sin(timeLeft * 1.1) * 0.05, -32.5);
      barge.rotation.set(Math.sin(timeLeft * 0.9) * 0.04, 0.45, Math.sin(timeLeft * 1.2) * 0.07);
    },
  };
}
