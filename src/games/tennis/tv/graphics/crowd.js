// The crowd with its banners: small 3D people, rendered once into a sheet of pictures.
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
  paint,
  renderer,
} from './base.js';
import { crowdU, time } from './sky.js';
import { LEN, LOW, PATH, TOP, along } from './bowl.js';

/* ---------- Crowd: small 3D people, rendered once into a sheet of pictures ---------- */
export let crowd,
  crowdMax = 0;
{
  const COL = 8,
    ROW = 5,
    CELL = 128,
    rt = new THREE.WebGLRenderTarget(COL * CELL, ROW * CELL, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      samples: 4,
    });
  // The colors are masks: red = shirt, green = skin, blue = hair. That way everybody can look different.
  const S = new THREE.Scene(),
    cam2 = new THREE.OrthographicCamera(-0.85, 0.85, 1.72, 0.02, -5, 5),
    R = 0xff0000,
    G = 0x00ff00,
    U = 0x0000ff,
    K = 0x000000,
    ball = (a = 14) => new THREE.SphereGeometry(1, a, 10),
    cap = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 9);
  const mat = new THREE.ShaderMaterial({
    vertexShader:
      'attribute vec3 color; varying vec3 c, n; void main(){ c = color; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:
      'varying vec3 c, n; void main(){ float d = dot(normalize(n), normalize(vec3(-0.45, 0.75, 0.65))); float l = 0.50 + 0.42 * smoothstep(-0.25, 0.55, d) + 0.08 * max(d, 0.0); gl_FragColor = vec4(c * l, 1.0); }',
  });
  const arm = (p, s, a, b) => {
    const sh = V(s * 0.17, 0.86, 0),
      el = V(sh.x + Math.sin(a) * 0.2 * s, sh.y - Math.cos(a) * 0.2, 0.05),
      ha = V(el.x + Math.sin(b) * 0.21 * s, el.y - Math.cos(b) * 0.21, 0.1);
    const seg = (u, v, r, c) => {
      const m = u.clone().add(v).multiplyScalar(0.5),
        q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), v.clone().sub(u).normalize());
      p.push({ geo: cap(r, u.distanceTo(v)), color: c, m: new THREE.Matrix4().compose(m, q, V(1, 1, 1)) });
    };
    seg(sh, el, 0.052, R);
    seg(el, ha, 0.04, G);
    p.push({ geo: ball(10), color: G, m: at(ha.x, ha.y, ha.z, 0, 0, 0, 0.056, 0.062, 0.05) });
    return ha;
  };
  //          left (shoulder, forearm), right, head tilt
  const POSE = [
    [2.7, 3.0, 2.7, 3.0, 0],
    [2.3, 2.75, 2.3, 2.75, 0.06],
    [2.8, 3.1, 0.5, 1.5, -0.08],
    [2.4, 2.7, 0.4, 1.9, 0.08],
    [0.9, 2.6, 0.9, 2.6, 0],
    [0.7, 3.4, 0.7, 3.4, 0.04],
    [0.25, 0.6, 0.25, 0.6, 0],
    [0.3, 0.9, 2.6, 3.0, 0.07],
  ];
  const setClear = new THREE.Color();
  renderer.getClearColor(setClear);
  const alpha = renderer.getClearAlpha();
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.autoClear = false;
  rt.scissorTest = true;
  for (let row = 0; row < ROW; row++)
    for (let i = 0; i < COL; i++) {
      const [la, lb, ra, rb, tilt] =
          row === 4
            ? [
                [0.6, 1.2, 2.9, 3.1, 0.05],
                [0.5, 1.0, 2.6, 3.1, -0.05],
              ][i % 2]
            : POSE[i],
        p = [],
        h = 1.2;
      p.push(
        { geo: cap(0.075, 0.36), color: 0x000026, m: at(-0.085, 0.3, 0) },
        { geo: cap(0.075, 0.36), color: 0x000026, m: at(0.085, 0.3, 0) },
        { geo: cap(0.155, 0.26), color: R, m: at(0, 0.72, 0, 0, 0, 0, 1.08, 1, 0.78) },
        { geo: cap(0.05, 0.08), color: G, m: at(0, 0.98, 0) },
      );
      arm(p, -1, la, lb);
      const ha = arm(p, 1, ra, rb),
        H = new THREE.Matrix4().multiplyMatrices(at(0, h - 0.02, 0.02, 0, 0, tilt), new THREE.Matrix4()),
        hp = (geo, color, ...m) => p.push({ geo, color, m: H.clone().multiply(at(...m)) });
      hp(ball(20), G, 0, 0, 0, 0, 0, 0, 0.168, 0.178, 0.165);
      for (const s of [-1, 1]) {
        hp(ball(8), K, s * 0.062, 0.018, 0.152, 0, 0, 0, 0.022, 0.03, 0.012);
        hp(ball(8), G, s * 0.17, -0.005, 0, 0, 0, 0, 0.03, 0.045, 0.03);
      }
      if (i !== 6) hp(ball(12), 0x3a0c00, 0.0, -0.075, 0.142, 0.2, 0, 0, 0.056, 0.034, 0.02);
      else hp(box(0.07, 0.012, 0.01), 0x003000, 0, -0.075, 0.158);
      hp(new THREE.SphereGeometry(1, 20, 10, 0, 6.3, 0, 1.35), U, 0, 0.02, -0.012, -0.32, 0, 0, 0.186, 0.196, 0.184);
      if (row === 1) {
        hp(ball(12), U, -0.125, -0.09, -0.06, 0, 0, 0, 0.075, 0.17, 0.09);
        hp(ball(12), U, 0.125, -0.09, -0.06, 0, 0, 0, 0.075, 0.17, 0.09);
      }
      if (row === 2) hp(ball(12), U, 0.0, 0.2, -0.06, 0, 0, 0, 0.085, 0.08, 0.085);
      if (row === 3) {
        hp(new THREE.SphereGeometry(1, 20, 8, 0, 6.3, 0, 1.4), R, 0, 0.035, 0, 0, 0, 0, 0.192, 0.186, 0.192);
        hp(ball(12), R, 0, 0.06, 0.17, 0, 0, 0, 0.12, 0.018, 0.1);
      }
      if (row === 4) {
        if (i < 4) {
          p.push(
            { geo: box(0.2, 0.2, 0.05), color: R, m: at(ha.x, ha.y + 0.1, 0.16) },
            { geo: cap(0.036, 0.2), color: R, m: at(ha.x - 0.05, ha.y + 0.28, 0.16) },
            { geo: cap(0.036, 0.06), color: R, m: at(ha.x + 0.1, ha.y + 0.09, 0.16, 0, 0, -0.9) },
          );
        } else {
          p.push(
            { geo: box(0.02, 0.42, 0.02), color: 0x006000, m: at(ha.x, ha.y + 0.16, 0.14) },
            {
              geo: box(0.36, 0.2, 0.02),
              color: R,
              m: at(ha.x + 0.19 * (ha.x > 0.3 ? -1 : 1), ha.y + 0.26 + (i % 2) * 0.02, 0.15, 0, 0, i % 2 ? 0.12 : -0.1),
            },
          );
        }
      }
      const m = new THREE.Mesh(merge(p), mat);
      S.add(m);
      rt.viewport.set(i * CELL, row * CELL, CELL, CELL);
      rt.scissor.set(i * CELL + 1, row * CELL + 1, CELL - 2, CELL - 2);
      renderer.setRenderTarget(rt);
      renderer.render(S, cam2);
      S.remove(m);
      m.geometry.dispose();
    }
  renderer.setRenderTarget(null);
  renderer.autoClear = true;
  renderer.setClearColor(setClear, alpha);
  crowdU.map.value = rt.texture;

  const P = [],
    shirts = [
      0xf05a4a, 0xffc62e, 0x35b7e8, 0x3fb768, 0xffffff, 0x2f66d0, 0xf58a2c, 0x8a5fd0, 0xef6aa0, 0x8bd04a, 0x1fb3aa,
      0xe8edf2,
    ].map(C),
    skins = [0xffcfa6, 0xf2b485, 0xd9925f, 0xa9693f, 0x7a4a2c].map(C),
    hairs = [0x2a1a12, 0x4a2c18, 0x7d4c26, 0xc98f3e, 0xf0cc70, 0x1a1a22, 0x9a4a22].map(C),
    any = (a) => a[Math.floor(Math.random() * a.length)];
  const FANS = [[0x2f6fe6, 0x4a90ff, 0x1f4fb8, 0xffffff].map(C), [0xe8384c, 0xff5a4a, 0xb81f36, 0xffffff].map(C)]; // the blue fans sit on the left, the red ones on the right, mixed in the middle
  const fan = (k) => {
    const w = (k - 0.5) * 2,
      here = Math.random() < clamp(Math.abs(w) * 2.6, 0, 0.8);
    return here ? { fan: Math.sign(w), shirt: any(FANS[w < 0 ? 0 : 1]) } : { fan: 0, shirt: any(shirts) };
  };
  if (!LIGHTWEIGHT)
    for (const [T, step, size, shade] of [
      [LOW, 0.63, 1.12, 1],
      [TOP, 0.62, 1.05, 0.7],
    ])
      for (let r = 0; r < T.rows; r++) {
        for (let s = 0.4 + Math.random() * 0.4; s < LEN - 0.3; s += step) {
          const a = (s - 3.7 + 74) % 7.4;
          if (a < 0.72 || a > 6.68 || Math.random() < 0.05) continue;
          const p = along(s, T.d + (r + 0.42) * T.dd);
          P.push({
            x: p.x + (Math.random() - 0.5) * 0.14,
            y: T.y + r * T.dy,
            z: p.z,
            size: size * (0.92 + Math.random() * 0.16),
            row: Math.random() < 0.05 && r < 6 ? 4 : Math.floor(Math.random() * 4),
            shirt: any(shirts),
            skin: any(skins),
            hair: any(hairs),
            shade: shade * (1 - 0.03 * r),
            calm: 0,
            gone: s / LEN,
            ...fan(s / LEN),
          });
        }
      }
  P.sort(() => Math.random() - 0.5);
  const people = (P) => {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-0.85, 0, 0, 0.85, 0, 0, 0.85, 1.7, 0, -0.85, 1.7, 0], 3),
    );
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const inst = (n, k, f) => {
      const a = new Float32Array(P.length * k);
      P.forEach((p, i) => a.set(f(p), i * k));
      geo.setAttribute(n, new THREE.InstancedBufferAttribute(a, k));
    };
    inst('seat', 4, (p) => [p.x, p.y, p.z, p.size]);
    inst('shirt', 4, (p) => [...p.shirt.toArray(), p.gone ?? -9]);
    inst('skin', 3, (p) => p.skin.toArray());
    inst('hair', 4, (p) => [...p.hair.toArray(), p.fan || 0]);
    inst('info', 4, (p) => [Math.random(), p.row, p.shade, p.calm]);
    geo.instanceCount = P.length;
    return geo;
  };
  const geo = people(P);
  crowdMax = P.length;
  crowd = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: crowdU,
      side: THREE.DoubleSide,
      alphaToCoverage: true,
      vertexShader: `attribute vec4 seat, info, shirt, hair; attribute vec3 skin; uniform float t, cheer, blue, red, beatLoop, wave; varying vec2 u; varying vec3 a, b, c; varying float l;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){ float s = info.x, volume = max(cheer, hair.w < -0.5 ? blue : hair.w > 0.5 ? red : max(blue, red) * 0.7), beat = t * (2.0 + s * 1.4 + volume * 3.4) + s * 40.0;
        float la = smoothstep(0.07, 0.0, abs(shirt.w - wave)), mood = h(s * 91.0 + floor(t * 0.23 + s * 7.0)), up = step(mood, 0.07 + volume * 0.9);          // who is cheering right now?
        float claps = step(h(s * 13.0 + floor(t * 0.4 + s * 5.0)), 0.12 + volume * 1.6), frame = 6.0 + step(0.96, fract(beat * 0.05));
        if (claps > 0.5) frame = 4.0 + step(0.5, fract(beat * 0.9)); if (beatLoop >= 0.0 && s < 0.86) frame = 4.0 + step(0.32, fract(beatLoop + s * 0.05));
        if (up > 0.5) frame = floor(h(s * 17.0) * 2.0) * 2.0 + step(0.5, fract(beat * 0.5)); if (la > 0.25) { frame = 0.0; up = 1.0; }
        if (info.w > 0.5) { frame = 6.0; up = 0.0; la = 0.0; } if (info.y > 3.5) frame = floor(h(s * 3.0) * 4.0) * 2.0 + step(0.5, fract(beat * 0.4));
        float jump = up * abs(sin(beat * 1.6)) * (0.04 + 0.30 * volume) + la * 0.34;
        vec4 p = viewMatrix * vec4(seat.xyz + vec3(0.0, jump, 0.0), 1.0); p.xy += vec2(position.x * (h(s * 33.0) > 0.5 ? 1.0 : -1.0), position.y) * seat.w; p.x += sin(t * (0.8 + s) + s * 30.0) * 0.03 * position.y * (1.0 - info.w);
        u = vec2((frame + position.x / 1.7 + 0.5) / 8.0, (info.y + position.y / 1.7) / 5.0); a = shirt.rgb; b = skin; c = hair.rgb; l = info.z; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 u; varying vec3 a, b, c; varying float l;
      void main(){ vec4 m = texture2D(map, u); float k = clamp((m.a - 0.45) / max(fwidth(m.a), 0.001) + 0.5, 0.0, 1.0); if (k < 0.02) discard;
        vec3 q = m.rgb / max(m.a, 0.2); vec3 o = (a * q.r + b * q.g + c * q.b * 1.15) * mix(vec3(0.50, 0.58, 0.95), vec3(1.10, 1.05, 0.98), clamp(l, 0.0, 1.0)) * l + vec3(0.004, 0.010, 0.03); gl_FragColor = vec4(o, k);
        #include <colorspace_fragment>
      }`,
    }),
  );
  crowd.frustumCulled = false;
  far(crowd);

  // TV: the stands are painted flat once, four phases calm and four cheering.
  // After that every stand is just one slanted surface with a texture.
  if (LIGHTWEIGHT)
    for (const [T, step, size, shade, y0, y1, d0, d1, px] of [
      [LOW, 0.63, 1.12, 1, 1.5, 6.05, 1.15, 6.9, 288],
      [TOP, 0.62, 1.05, 0.7, 7.05, 12.25, 9.8, 15.2, 224],
    ]) {
      const BLOCK = 7.4,
        BW = BLOCK * 4,
        FR = 8,
        H = y1 - y0,
        L = [],
        bg = [],
        deep = T === TOP ? 0.8 : 1;
      const shallow = (x, y, w, h, z, color) => bg.push({ geo: new THREE.PlaneGeometry(w, h), color, m: at(x, y, z) });
      if (T === LOW) shallow(BW / 2, y0 + H / 2, BW, H, -30, 0x18293c);
      for (let r = T.rows - 1; r >= 0; r--) {
        const y = T.y + r * T.dy;
        shallow(BW / 2, y - T.dy * 0.75, BW, T.dy * 1.5, -20 - r, C(0x274a68).multiplyScalar(deep));
        shallow(BW / 2, y - 0.03, BW, 0.06, -19.9 - r, C(0x4a7ba3).multiplyScalar(deep));
        for (let k = 0; k <= 4; k++)
          shallow(k * BLOCK, y - 0.05, 0.95, 0.1, -19.8 - r, C(r % 2 ? 0x8fa3b3 : 0xa7b8c5).multiplyScalar(deep));
        for (let x = 0.75 + Math.random() * 0.3; x < BW - 0.5; x += step) {
          const a = x % BLOCK;
          if (a < 0.72 || a > 6.68 || Math.random() < 0.05) continue;
          L.push({
            x: x + (Math.random() - 0.5) * 0.14,
            y,
            z: -r,
            size: size * (0.92 + Math.random() * 0.16),
            row: Math.random() < 0.05 && r < 6 ? 4 : Math.floor(Math.random() * 4),
            shirt: any(shirts),
            skin: any(skins),
            hair: any(hairs),
            shade: shade * (1 - 0.018 * r),
            calm: 0,
          });
        }
      }
      const S2 = new THREE.Scene(),
        cameraOn = new THREE.OrthographicCamera(0, BW, y1, y0, 0, 60),
        paintAll = new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          vertexShader: crowd.material.vertexShader,
          fragmentShader: crowd.material.fragmentShader,
        });
      paintAll.uniforms = {
        map: crowdU.map,
        t: { value: 0 },
        cheer: { value: 0 },
        blue: { value: 0 },
        red: { value: 0 },
        beatLoop: { value: -1 },
        wave: { value: -1 },
      };
      paintAll.transparent = true;
      paintAll.depthTest = paintAll.depthWrite = false;
      paintAll.blending = THREE.CustomBlending;
      paintAll.blendSrc = THREE.SrcAlphaFactor;
      paintAll.blendDst = THREE.OneMinusSrcAlphaFactor;
      paintAll.blendSrcAlpha = THREE.OneFactor;
      paintAll.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
      paintAll.fragmentShader = paintAll.fragmentShader.replace(
        '#include <colorspace_fragment>',
        'vec3 e = clamp(gl_FragColor.rgb, 0.0, 1.0); gl_FragColor.rgb = mix(e * 12.92, 1.055 * pow(e, vec3(0.41666)) - 0.055, step(0.0031308, e));',
      );
      const ground = new THREE.Mesh(merge(bg), paint),
        crowdOf = new THREE.Mesh(people(L), paintAll);
      crowdOf.frustumCulled = false;
      S2.add(ground, crowdOf);
      const rt = new THREE.WebGLRenderTarget(2048, px * FR, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        wrapS: THREE.RepeatWrapping,
      });
      renderer.getClearColor(setClear);
      const previous = renderer.getClearAlpha();
      renderer.setClearColor(0x000000, 0);
      rt.scissorTest = true;
      for (let f = 0; f < FR; f++) {
        paintAll.uniforms.t.value = f < 4 ? 10 + f * 0.31 : 30 + f * 0.17;
        paintAll.uniforms.cheer.value = f < 4 ? 0 : 0.9;
        rt.viewport.set(0, f * px, 2048, px);
        rt.scissor.set(0, f * px, 2048, px);
        renderer.setRenderTarget(rt);
        renderer.render(S2, cameraOn);
      }
      renderer.setRenderTarget(null);
      renderer.setClearColor(setClear, previous);
      ground.geometry.dispose();
      crowdOf.geometry.dispose();
      paintAll.dispose();

      // Slanted surface around the court. It goes back along the direction of view, not at a right angle
      // to the boards, and the width is measured as seen from the camera. That way everybody sits upright.
      const mid = (d0 + d1) / 2,
        beam = PATH.map((p) => {
          const x = p.x,
            z = p.z - 16,
            l = Math.hypot(x, z),
            k = Math.max(0.4, (x * p.nx + z * p.nz) / l);
          return [x / l / k, z / l / k, x / l, z / l];
        });
      const venue = (i, d) => [PATH[i].x + beam[i][0] * d, PATH[i].z + beam[i][1] * d];
      const U = [0];
      for (let i = 1; i < PATH.length; i++) {
        const a = venue(i - 1, mid),
          b = venue(i, mid),
          r = beam[i];
        U.push(U[i - 1] + Math.max(0.3, Math.abs((b[0] - a[0]) * r[3] - (b[1] - a[1]) * r[2])));
      }
      const shift = BLOCK * 40.5 - U.at(-1) / 2;
      const area = (from, until) => {
        const pos = [],
          uv = [],
          blk = [],
          D = (y) => lerp(d0, d1, (y - y0) / H);
        for (let i = 1; i < PATH.length; i++) {
          const u0 = U[i - 1] + shift,
            u1 = U[i] + shift,
            cut = [u0];
          for (let k = Math.ceil((u0 + 1e-3) / BLOCK) * BLOCK; k < u1 - 1e-3; k += BLOCK) cut.push(k);
          cut.push(u1);
          for (let j = 1; j < cut.length; j++) {
            const P4 = [cut[j - 1], cut[j]].map((u) => {
              const k = (u - u0) / (u1 - u0);
              return [from, until].map((y) => {
                const a = venue(i - 1, D(y)),
                  b = venue(i, D(y));
                return [lerp(a[0], b[0], k), y, lerp(a[1], b[1], k), u / BW, (y - y0) / H];
              });
            });
            const id = Math.floor((cut[j - 1] + cut[j]) / 2 / BLOCK);
            for (const [a, b] of [
              [0, 0],
              [1, 0],
              [0, 1],
              [1, 0],
              [1, 1],
              [0, 1],
            ]) {
              const q = P4[a][b];
              pos.push(q[0], q[1], q[2]);
              uv.push(q[3], q[4]);
              blk.push(id);
            }
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setAttribute('blk', new THREE.Float32BufferAttribute(blk, 1));
        return g;
      };
      const mat = (recall) =>
        new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          uniforms: { map: { value: rt.texture }, t: time, cheer: crowdU.cheer },
          vertexShader: `attribute float blk; uniform float t, cheer; varying vec2 u; float h(float n){ return fract(sin(n) * 43758.5453); }
        void main(){ float z = h(blk * 3.7 + 1.3), volume = step(0.12 + 0.6 * h(blk * 9.1 + floor(t * 0.5 + z)), cheer + 0.02);          // which block is cheering?
          float f = floor(mod(t * mix(2.2, 7.0, volume) + z * 4.0, 4.0)) + volume * 4.0; u = vec2(uv.x, (f + clamp(uv.y, 0.004, 0.996)) / 8.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `uniform sampler2D map; varying vec2 u; void main(){ mediump vec4 c = texture2D(map, u); ${recall ? 'if (c.a < 0.5) discard; c.rgb /= c.a;' : ''} gl_FragColor = vec4(c.rgb, 1.0); }`,
        });
      if (T === LOW) far(new THREE.Mesh(area(y0, y1), mat(false)));
      else {
        far(new THREE.Mesh(area(y0, 10.3), mat(false)));
        far(new THREE.Mesh(area(10.3, y1), mat(true)));
      } // only the heads at the very top need gaps
    }
}

/* ---------- Banners in the crowd ---------- */
{
  const words = [
    [t('banners.go'), '#2f8fd8'],
    [t('board.play'), '#1fa596'],
    [t('banners.wow'), '#e8506a'],
    [t('board.serve'), '#2f9f5a'],
    [t('banners.smash'), '#f08a32'],
    [t('banners.hop'), '#2f66d0'],
  ];
  const map = canvasTexture(1024, 768, (g) =>
    words.forEach(([t, c], i) => {
      g.fillStyle = c;
      g.fillRect(0, i * 128, 1024, 128);
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fillRect(0, i * 128 + 112, 1024, 16);
      emblem(g, 90, i * 128 + 60, 42, '#fff', c);
      g.fillStyle = '#fff';
      g.font = `italic 900 92px ${FONT}`;
      g.textBaseline = 'middle';
      g.fillText(t, 165, i * 128 + 64, 820);
    }),
  );
  const pos = [],
    uv = [],
    idx = [];
  [
    [0, 16, LOW, 1, 3.2],
    [1, 28, TOP, 0, 2.6],
    [2, 24.5, LOW, 3, 1.6],
    [3, 52, TOP, 1, 2.6],
    [4, 44, LOW, 2, 2.1],
    [5, LEN - 17, LOW, 1, 2.8],
    [2, LEN - 25, TOP, 1, 1.6],
    [0, LEN - 28, LOW, 3, 2.4],
  ].forEach(([w, s, T, r, len], n) => {
    for (let i = 0; i <= 8; i++) {
      const p = along(s + (i / 8 - 0.5) * len, T.d + r * T.dd - 0.12),
        y = T.y + r * T.dy + 0.22 + Math.sin(i * 0.9 + n) * 0.03;
      for (const k of [0, 1]) {
        pos.push(p.x, y + k * 0.52, p.z);
        uv.push(1 - i / 8, 1 - (w + 1 - k) / 6);
      }
      if (i < 8) {
        const a = n * 18 + i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  });
  // Readable from inside: seen from the court the path runs from left to right
  for (let i = 0; i < uv.length; i += 2) uv[i] = 1 - uv[i];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  far(new THREE.Mesh(g, mapMat(map, { side: THREE.DoubleSide })));
}
