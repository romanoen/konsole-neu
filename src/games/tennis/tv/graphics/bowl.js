// The stands: one profile, pulled around the court.
import { t } from '@console/i18n';
import { LIGHTWEIGHT } from '../light.js';
import {
  C,
  FONT,
  V,
  at,
  box,
  canvasTexture,
  clamp,
  emblem,
  far,
  lerp,
  mapMat,
  merge,
  mirrored,
  night,
  paint,
} from './base.js';
import { crowdU, time } from './sky.js';
import { show } from './court.js';
import { ledMat } from './led.js';

/* ---------- The bowl: one profile, pulled around the court ---------- */
const HXW = 13.4,
  HZB = -19.6,
  RC = 7,
  ZF = 25; // half width, back wall, corner radius, open end at the front
export const PATH = [];
{
  const add = (x, z, nx, nz) => {
    const l = PATH.at(-1);
    PATH.push({ x, z, nx, nz, s: l ? l.s + Math.hypot(x - l.x, z - l.z) : 0 });
  };
  const zc = HZB + RC,
    xc = HXW - RC;
  for (let i = 0; i <= 12; i++) add(-HXW, lerp(ZF, zc, i / 12), -1, 0);
  for (let i = 1; i <= 10; i++) {
    const a = ((i / 10) * Math.PI) / 2;
    add(-xc - RC * Math.cos(a), zc - RC * Math.sin(a), -Math.cos(a), -Math.sin(a));
  }
  for (let i = 1; i <= 8; i++) add(lerp(-xc, xc, i / 8), HZB, 0, -1);
  for (let i = 1; i <= 10; i++) {
    const a = ((1 - i / 10) * Math.PI) / 2;
    add(xc + RC * Math.cos(a), zc - RC * Math.sin(a), Math.cos(a), -Math.sin(a));
  }
  for (let i = 1; i <= 12; i++) add(HXW, lerp(zc, ZF, i / 12), 1, 0);
}
export const LEN = PATH.at(-1).s;
export function along(s, d) {
  // Point on the path, moved outwards by d
  let i = 1;
  while (i < PATH.length - 1 && PATH[i].s < s) i++;
  const a = PATH[i - 1],
    b = PATH[i],
    t = clamp((s - a.s) / (b.s - a.s), 0, 1),
    nx = lerp(a.nx, b.nx, t),
    nz = lerp(a.nz, b.nz, t),
    l = Math.hypot(nx, nz);
  return { x: lerp(a.x, b.x, t) + (nx / l) * d, z: lerp(a.z, b.z, t) + (nz / l) * d, nx: nx / l, nz: nz / l };
}
function sweep(profiles, uScale = 0) {
  // profile: [[d, y, color], ...], two points each make a surface
  const pos = [],
    col = [],
    uv = [],
    nor = [];
  for (let j = 0; j < profiles.length - 1; j++) {
    const [d0, y0, c0] = profiles[j],
      [d1, y1, c1] = profiles[j + 1];
    if (c0 === null) continue;
    const a = C(c0),
      b = C(c1 === null ? c0 : (profiles[j][3] ?? c0)),
      len = Math.hypot(d1 - d0, y1 - y0) || 1,
      nd = -(y1 - y0) / len,
      ny = (d1 - d0) / len;
    for (let i = 0; i < PATH.length - 1; i++) {
      const p = PATH[i],
        q = PATH[i + 1];
      const P = (o, d, y) => [o.x + o.nx * d, y, o.z + o.nz * d],
        N = (o) => [o.nx * nd, ny, o.nz * nd];
      const A = P(p, d0, y0),
        B2 = P(q, d0, y0),
        E = P(p, d1, y1),
        F = P(q, d1, y1);
      pos.push(...A, ...B2, ...E, ...B2, ...F, ...E);
      nor.push(...N(p), ...N(q), ...N(p), ...N(q), ...N(q), ...N(p));
      for (const c of [a, a, b, a, b, b]) col.push(c.r, c.g, c.b);
      const u0 = p.s * uScale,
        u1 = q.s * uScale;
      uv.push(u0, 0, u1, 0, u0, 1, u1, 0, u1, 1, u0, 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
export const LOW = { d: 0.7, y: 1.95, rows: 9, dd: 0.92, dy: 0.44 },
  TOP = { d: 9.6, y: 7.35, rows: 7, dd: 0.86, dy: 0.5 };
{
  const steps = (T, a, b) => {
    const p = [];
    for (let r = 0; r < T.rows; r++) {
      const d = T.d + r * T.dd,
        y = T.y + r * T.dy;
      p.push([d, y - T.dy, a], [d, y, b]);
    }
    p.push([T.d + T.rows * T.dd, T.y + (T.rows - 1) * T.dy, b]);
    return p;
  };
  const dl = LOW.d + LOW.rows * LOW.dd,
    yl = LOW.y + (LOW.rows - 1) * LOW.dy,
    dt = TOP.d + TOP.rows * TOP.dd,
    yt = TOP.y + (TOP.rows - 1) * TOP.dy;
  far(
    new THREE.Mesh(
      sweep([
        [0, 1.72, 0x2b6be0],
        [0, 1.95, 0x2b6be0],
        [0.18, 1.95, 0x0a1c44],
        [LOW.d, 1.5, 0x0a1c44],
      ]),
      paint,
    ),
  );
  // The boards are an LED wall: blue on the left, red on the right, arrows of light run between them. The louder a group of fans, the brighter its side.
  mirrored(
    far(
      new THREE.Mesh(
        sweep(
          [
            [0, 0, 0xffffff],
            [0, 1.72, 0xffffff],
          ],
          1,
        ),
        new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          uniforms: {
            t: time,
            blue: crowdU.blue,
            red: crowdU.red,
            cheer: crowdU.cheer,
            len: { value: LEN },
          },
          vertexShader:
            'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `varying vec2 u; uniform float t, blue, red, cheer, len; void main(){ float k = u.x / len, m = smoothstep(0.40, 0.60, k), loud = max(cheer, mix(blue, red, m)); vec3 a = mix(vec3(0.010, 0.10, 0.62), vec3(0.55, 0.012, 0.10), m), b = mix(vec3(0.05, 0.55, 1.0), vec3(1.0, 0.20, 0.16), m); float middle = 1.0 - abs(m * 2.0 - 1.0); a = mix(a, vec3(0.012, 0.016, 0.10), middle); b = mix(b, vec3(0.16, 0.14, 0.75), middle);
      float r = k < 0.5 ? 1.0 : -1.0, p = fract(u.x * 0.42 * r - t * (0.10 + 0.5 * loud) * 1.0 + abs(u.y - 0.5) * 0.55), pf = smoothstep(0.0, 0.05, p) * smoothstep(0.34, 0.28, p), p2 = smoothstep(0.42, 0.45, p) * smoothstep(0.54, 0.50, p);
      vec3 c = a * (0.30 + 0.62 * u.y) + b * (pf * 0.17 + p2 * 0.10) * (0.6 + 1.5 * loud); vec2 z = fract(vec2(u.x * 14.0, u.y * 24.0)); c *= 0.86 + 0.14 * smoothstep(0.5, 0.2, length(z - 0.5)); c *= smoothstep(-0.02, 0.10, u.y); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}`,
        }),
      ),
    ),
  );
  if (LIGHTWEIGHT)
    far(
      new THREE.Mesh(
        sweep([
          [LOW.d, 1.5, 0x0f3a55],
          [1.2, 1.5, 0x0f3a55],
        ]),
        paint,
      ),
    ); // the stands themselves are painted by the crowd code
  else {
    far(new THREE.Mesh(sweep(steps(LOW, 0x274a78, 0x3b62a0)), night));
    far(new THREE.Mesh(sweep(steps(TOP, 0x1c3460, 0x2a4a80)), night));
  }
  far(
    new THREE.Mesh(
      sweep([
        [dl, yl, 0x18293c, 0x101c2b],
        [dl, 6.35, 0x101c2b],
        [dl - 0.9, 6.0, 0x1c3046],
      ]),
      night,
    ),
  );
  far(
    new THREE.Mesh(
      sweep([
        [dt, yt, 0x1b2f45],
        [dt, yt + 0.9, 0x5f7488],
        [dt + 0.3, yt + 0.9, 0x5f7488],
      ]),
      night,
    ),
  );
  far(
    new THREE.Mesh(
      sweep(
        [
          [dl - 0.92, 6.02, 0xffffff],
          [dl - 0.98, 7.05, 0xffffff],
        ],
        1 / 29,
      ),
      ledMat,
    ),
  );
  mirrored(
    far(
      new THREE.Mesh(
        sweep([
          [-0.03, 1.72, 0x8fe6ff],
          [-0.03, 1.88, 0x8fe6ff],
        ]),
        new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      ),
    ),
  ); // Light strips
  const parts = [],
    AISLE = 7.4;
  for (let s = AISLE * 0.5; s < LEN; s += AISLE) {
    // Stairs, gates, railings
    if (!LIGHTWEIGHT)
      for (const T of [LOW, TOP])
        for (let r = 0; r < T.rows; r++) {
          const p = along(s, T.d + (r + 0.5) * T.dd);
          parts.push({
            geo: box(0.95, 0.06, T.dd * 0.98),
            color: r % 2 ? 0x8fa3b3 : 0xa7b8c5,
            m: at(p.x, T.y + r * T.dy + 0.03, p.z, 0, Math.atan2(p.nx, p.nz)),
          });
        }
    const q = along(s + AISLE / 2, dl - 0.02);
    parts.push({ geo: box(1.7, 0.85, 0.1), color: 0x070d15, m: at(q.x, yl + 0.42, q.z, 0, Math.atan2(q.nx, q.nz)) });
  }
  for (let s = 1.2; s < LEN; s += 2.4)
    for (const [d, y] of [
      [0.16, 1.95],
      [dl - 0.75, 7.0],
    ]) {
      const p = along(s, d),
        q = along(s + 1.2, d);
      parts.push(
        { geo: box(0.05, 0.5, 0.05), color: 0x9fb6c6, m: at(p.x, y + 0.25, p.z) },
        { geo: box(2.42, 0.05, 0.05), color: 0xcfe0ea, m: at(q.x, y + 0.5, q.z, 0, Math.atan2(q.nx, q.nz)) },
      );
    }
  // Glowing step edges in the aisles and light bars under the roof: a running light that matches the group of fans
  const lp = [],
    lk = [],
    li = [],
    bar = (a, b, br, k, w) => {
      const d = b.clone().sub(a),
        q = V(-d.z, 0, d.x)
          .normalize()
          .multiplyScalar(br / 2),
        n = lp.length / 3;
      if (!q.lengthSq()) q.set(br / 2, 0, 0);
      for (const [o, v] of [
        [a, 0],
        [b, 1],
      ])
        for (const e of [-1, 1]) {
          lp.push(o.x + q.x * e, o.y + q.y * e, o.z + q.z * e);
          lk.push(k, lerp(w[0], w[1], v), e);
        }
      li.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    };
  for (let s = AISLE * 0.5; s < LEN; s += AISLE)
    for (const T of [LOW, TOP])
      for (let r = 0; r < T.rows; r++) {
        const p = along(s, T.d + r * T.dd - 0.02),
          y = T.y + r * T.dy + 0.075,
          q = V(p.nz, 0, -p.nx).multiplyScalar(0.46);
        bar(V(p.x - q.x, y, p.z - q.z), V(p.x + q.x, y, p.z + q.z), 0.1, s / LEN, [r * 0.05, r * 0.05]);
      }
  // Roof: dark underside, bright beams, open middle
  const RO = dt + 2.2,
    YO = 13.2,
    RI = -1.2,
    YI = 15.4;
  far(
    new THREE.Mesh(
      sweep([
        [RO, YO, 0x35495e, 0x4d667e],
        [RI + 0.5, YI, 0x4d667e],
      ]),
      night,
    ),
  );
  far(
    new THREE.Mesh(
      sweep([
        [RI + 0.5, YI - 0.35, 0xc3d2dd],
        [RI, YI - 0.35, 0xdfe9f0],
        [RI, YI + 0.95, 0xf4f8fb],
        [RI + 0.9, YI + 0.95, 0xf4f8fb],
      ]),
      night,
    ),
  );
  for (let s = 2.5; s < LEN; s += 5.2) {
    const a = along(s, RO),
      b = along(s, RI + 0.5),
      l = Math.hypot(RO - RI, YI - YO),
      ry = Math.atan2(a.nx, a.nz),
      tilt = Math.atan2(YI - YO, RO - RI - 0.5);
    parts.push(
      {
        geo: box(0.34, 0.5, l),
        color: 0x6d8296,
        m: at((a.x + b.x) / 2, (YO + YI) / 2 - 0.35, (a.z + b.z) / 2, tilt, ry),
      },
      { geo: box(0.7, 4.2, 0.7), color: 0x74889b, m: at(a.x - a.nx, YO - 2.1, a.z - a.nz, 0, ry) },
    );
    bar(
      V(b.x, YI - 0.68, b.z),
      V(lerp(b.x, a.x, 0.92), lerp(YI, YO, 0.92) - 0.68, lerp(b.z, a.z, 0.92)),
      0.2,
      s / LEN,
      [0, 1.6],
    );
    const c = along(s + 2.6, (RO + RI) / 2);
    parts.push({
      geo: box(5.4, 0.22, 0.22),
      color: 0x5a6f83,
      m: at(c.x, (YO + YI) / 2 - 0.3, c.z, 0, Math.atan2(c.nx, c.nz)),
    });
  }
  far(new THREE.Mesh(merge(parts), night));
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    g.setAttribute('k', new THREE.Float32BufferAttribute(lk, 3));
    g.setIndex(li);
    far(
      new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          uniforms: { t: time, isOn: show.isOn, blue: crowdU.blue, red: crowdU.red, cheer: crowdU.cheer },
          vertexShader:
            'attribute vec3 k; varying vec3 v; void main(){ v = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `varying vec3 v; uniform float t, isOn, blue, red, cheer; void main(){ float m = smoothstep(0.42, 0.58, v.x), loud = max(max(cheer, isOn), mix(blue, red, m)), l = 0.42 + 0.25 * loud + (0.35 + 0.9 * loud) * pow(0.5 + 0.5 * sin(v.y * 5.0 - t * (1.6 + 3.0 * loud) + v.x * 26.0), 3.0); vec3 c = mix(vec3(0.05, 0.42, 1.0), vec3(1.0, 0.14, 0.20), m); c = mix(c, vec3(0.60, 0.25, 1.0), 1.0 - abs(m * 2.0 - 1.0)); gl_FragColor = vec4(c * l + 0.35 * l * l * smoothstep(0.7, 0.0, abs(v.z)), 1.0);\n#include <colorspace_fragment>\n}`,
        }),
      ),
    );
  }
  // Light edge on the roof
  far(
    new THREE.Mesh(
      sweep([
        [RI - 0.02, YI + 0.1, 0xbfe6ff],
        [RI - 0.02, YI + 0.34, 0xbfe6ff],
      ]),
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    ),
  );
}

// Back wall with swooshes and emblem
{
  const map = canvasTexture(1024, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    emblem(g, w / 2, 64, 48, '#fff', '#3a1f9e');
    g.fillStyle = '#fff';
    g.font = `italic 900 74px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'right';
    g.fillText(t('board.play1'), w / 2 - 74, 68);
    g.textAlign = 'left';
    g.fillText(t('board.play2'), w / 2 + 74, 68);
  });
  const m = far(
    new THREE.Mesh(new THREE.PlaneGeometry(12.6, 1.5), mapMat(map, { transparent: true, color: 0x5f6cc4 })),
  );
  m.position.set(0, 0.86, HZB + 0.05);
}
