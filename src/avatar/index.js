// The avatar: a cartoon figure made of simple shapes. Shown big on the TV, small on the phone if there is no TV.
import T from '@console/three';
import { PARTS, DEFAULTS } from './parts.js';

const { PI, sin, cos, min, max, abs, exp } = Math,
  INK = 0x0c2a54;

const GAZE = {
  everything: [1.98, 10.5],
  head: [3.05, 5.3],
  face: [2.8, 3.5],
  above: [1.72, 4.6],
  below: [0.85, 4.6],
  shoeColor: [0.32, 3.7],
  peek: [2.75, 13],
};
const random = () =>
  Object.fromEntries(PARTS.map((t) => [t.id, Math.floor(Math.random() * (t.tint?.length ?? t.num))]));

function figure() {
  const tiers = new T.DataTexture(new Uint8Array([150, 150, 150, 255, 208, 208, 208, 255, 255, 255, 255, 255]), 3, 1);
  tiers.minFilter = tiers.magFilter = T.LinearFilter;
  tiers.needsUpdate = true;
  const rand = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
  rand.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <begin_vertex>',
      'vec3 transformed = position + normalize(normal) * 0.032;',
    );
  };
  const mats = {},
    mat = (f) => (mats[f] ||= new T.MeshToonMaterial({ color: f, gradientMap: tiers })),
    dark = new T.MeshBasicMaterial({ color: 0x1a1430 }),
    bright = new T.MeshBasicMaterial({ color: 0xffffff }),
    red = new T.MeshBasicMaterial({ color: 0xc23a4a });
  const geos = {},
    geo = (k, f) => (geos[k] ||= f()),
    egg = (a, b, c) => geo('e' + [a, b, c], () => new T.SphereGeometry(1, 30, 22).scale(a, b, c)),
    capsules = (r, l) => geo('k' + [r, l], () => new T.CapsuleGeometry(r, l, 8, 20)),
    ring = (r, d, arc = 2 * PI) => geo('r' + [r, d, arc], () => new T.TorusGeometry(r, d, 10, 32, arc));
  const g = new T.Group(),
    body = new T.Group(),
    head = new T.Group(),
    armL = new T.Group(),
    armR = new T.Group();
  g.add(body);
  body.add(head, armL, armR);
  head.position.set(0, 2.82, 0);
  armL.position.set(-0.6, 2.02, 0);
  armR.position.set(0.6, 2.02, 0);
  const part = (where, ge, m, x = 0, y = 0, z = 0, contour = true) => {
    const e = new T.Mesh(ge, m);
    e.position.set(x, y, z);
    if (contour) e.add(new T.Mesh(ge, rand));
    where.add(e);
    return e;
  };
  let eyeStyle = [],
    brows = [],
    eyeKind = 0,
    isNew = [];
  const clearOut = (where, keep = []) => {
    for (const c of [...where.children]) if (!keep.includes(c)) where.remove(c);
  };
  function jerseyImage(tint, pattern) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const q = c.getContext('2d'),
      lightJersey = tint === '#f4f7fc',
      two = lightJersey ? '#e02d43' : '#ffffff';
    q.fillStyle = tint;
    q.fillRect(0, 0, 512, 256);
    q.fillStyle = two;
    if (pattern === 1) q.fillRect(0, 108, 512, 30);
    if (pattern === 2) for (let i = 0; i < 5; i++) q.fillRect(0, 58 + i * 34, 512, 15);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  function set(k) {
    const f = (id) => {
        const t = PARTS.find((x) => x.id === id).tint;
        return t[k[id]] ?? t[0];
      },
      skinTone = mat(f('skinTone')),
      hairColor = mat(f('hairColor')),
      pants = mat(f('pants')),
      shoe = mat(f('shoeColor')),
      jerseyColor = f('jersey'),
      sleeve = mat(jerseyColor),
      two = mat(jerseyColor === '#f4f7fc' ? '#e02d43' : '#f4f7fc');
    clearOut(body, [head, armL, armR]);
    clearOut(head);
    clearOut(armL);
    clearOut(armR);
    for (const x of isNew) {
      x.map?.dispose();
      x.dispose();
    }
    isNew = [];
    // legs, shoes, pants
    for (const s of [-1, 1]) {
      part(body, capsules(0.17, 0.42), skinTone, s * 0.25, 0.52, 0);
      part(body, egg(0.235, 0.19, 0.36), shoe, s * 0.26, 0.17, 0.09);
      part(
        body,
        geo('sole', () => new T.SphereGeometry(1, 24, 10).scale(0.25, 0.06, 0.38)),
        bright,
        s * 0.26,
        0.055,
        0.09,
        false,
      );
      part(
        body,
        geo('legPart', () => new T.CylinderGeometry(0.25, 0.27, 0.46, 24)),
        pants,
        s * 0.25,
        0.86,
        0,
      );
    }
    part(body, egg(0.54, 0.3, 0.38), pants, 0, 1.08, 0);
    // torso with pattern
    const tm = new T.MeshToonMaterial({ map: jerseyImage(jerseyColor, k.pattern), gradientMap: tiers });
    isNew.push(tm);
    const torso = part(
      body,
      geo('torso', () =>
        new T.LatheGeometry(
          [
            [0, 0],
            [0.5, 0.02],
            [0.56, 0.2],
            [0.58, 0.5],
            [0.6, 0.78],
            [0.5, 1],
            [0.27, 1.13],
            [0, 1.16],
          ].map((p) => new T.Vector2(...p)),
          36,
        ).scale(1, 1, 0.72),
      ),
      tm,
      0,
      1.1,
      0,
    );
    torso.rotation.y = PI;
    if (k.pattern === 3) {
      const st = geo('starTile', () => {
        const s = new T.Shape();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 0.1 : 0.235,
            a = (i * PI) / 5 + PI / 2;
          s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r);
        }
        return new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
      });
      part(body, st, two, 0, 1.64, 0.4, false);
    }
    part(
      body,
      geo('throat', () => new T.CylinderGeometry(0.17, 0.2, 0.3, 20)),
      skinTone,
      0,
      2.26,
      0,
      false,
    );
    for (const [a, s] of [
      [armL, -1],
      [armR, 1],
    ]) {
      part(a, egg(0.21, 0.24, 0.22), sleeve, s * 0.03, -0.05, 0);
      part(a, capsules(0.125, 0.44), skinTone, s * 0.1, -0.42, 0);
      part(a, egg(0.16, 0.17, 0.15), skinTone, s * 0.11, -0.78, 0.02);
    }
    // head
    part(head, egg(0.74, 0.74, 0.68), skinTone);
    part(head, egg(0.13, 0.17, 0.1), skinTone, -0.74, -0.03, 0);
    part(head, egg(0.13, 0.17, 0.1), skinTone, 0.74, -0.03, 0);
    part(head, egg(0.1, 0.085, 0.1), skinTone, 0, -0.08, 0.68);
    for (const s of [-1, 1])
      part(
        head,
        egg(0.1, 0.055, 0.03),
        new T.MeshBasicMaterial({ color: 0xff6f7d, transparent: true, opacity: 0.32 }),
        s * 0.44,
        -0.18,
        0.555,
        false,
      );
    eyeKind = k.eyeStyle;
    eyeStyle = [-1, 1].map((s) => {
      const a = new T.Group();
      a.position.set(s * 0.27, 0.08, 0.605);
      head.add(a);
      if (eyeKind === 0) {
        part(a, egg(0.095, 0.145, 0.06), dark, 0, 0, 0, false);
        part(a, egg(0.032, 0.042, 0.02), bright, 0.03, 0.06, 0.055, false);
      }
      if (eyeKind === 1) {
        part(a, egg(0.155, 0.175, 0.07), bright, 0, 0, 0, false);
        part(a, egg(0.09, 0.115, 0.05), dark, -s * 0.02, -0.01, 0.045, false);
        part(a, egg(0.03, 0.035, 0.02), bright, 0.02, 0.045, 0.092, false);
      }
      if (eyeKind === 2) {
        const b = part(a, ring(0.11, 0.03, PI), dark, 0, -0.04, 0.03, false);
        b.rotation.x = -0.1;
      }
      if (eyeKind === 3) {
        part(a, egg(0.105, 0.105, 0.055), dark, 0, -0.02, 0, false);
        part(a, egg(0.028, 0.03, 0.02), bright, 0.03, 0.02, 0.05, false);
        const l = part(
          a,
          geo('lid', () => new T.CapsuleGeometry(0.028, 0.17, 6, 10).rotateZ(PI / 2)),
          dark,
          0,
          0.075,
          0.03,
          false,
        );
        l.rotation.z = s * -0.12;
      }
      return a;
    });
    brows = [-1, 1].map((s) => {
      const b = part(
        head,
        geo('brow', () => new T.CapsuleGeometry(0.033, 0.17, 6, 10).rotateZ(PI / 2)),
        k.hairstyle === 7 ? mat('#5b2f1c') : hairColor,
        s * 0.28,
        0.33,
        0.61,
        false,
      );
      b.rotation.z = s * -0.1;
      b.rotation.y = s * 0.35;
      return b;
    });
    if (k.mouth === 0) {
      const m = part(head, ring(0.2, 0.03, PI), dark, 0, -0.24, 0.625, false);
      m.rotation.set(0.25, 0, PI);
    }
    if (k.mouth === 1) {
      const m = new T.Group();
      m.position.set(0, -0.24, 0.625);
      m.rotation.x = 0.26;
      head.add(m);
      part(
        m,
        geo('grin', () => {
          const s = new T.Shape();
          s.moveTo(-0.24, 0.03);
          s.quadraticCurveTo(0, 0.0, 0.24, 0.03);
          s.absarc(0, 0.03, 0.24, 0, PI, true);
          return new T.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false });
        }),
        dark,
        0,
        0,
        0,
        false,
      );
      part(
        m,
        geo('tooth', () => new T.BoxGeometry(0.36, 0.07, 0.02)),
        bright,
        0,
        -0.03,
        0.035,
        false,
      );
      part(m, egg(0.11, 0.055, 0.02), red, 0, -0.145, 0.03, false);
    }
    if (k.mouth === 2) {
      const m = part(
        head,
        geo(
          'crooked',
          () =>
            new T.TubeGeometry(
              new T.CatmullRomCurve3(
                [
                  [-0.15, -0.02, 0],
                  [0, -0.03, 0.02],
                  [0.13, 0.01, 0],
                  [0.2, 0.08, -0.04],
                ].map((p) => new T.Vector3(...p)),
              ),
              16,
              0.03,
              8,
            ),
        ),
        dark,
        0,
        -0.32,
        0.62,
        false,
      );
      m.rotation.x = 0.2;
    }
    if (k.mouth === 3) {
      part(head, egg(0.1, 0.125, 0.04), dark, 0, -0.34, 0.6, false);
      part(head, egg(0.06, 0.05, 0.02), red, 0, -0.39, 0.635, false);
    }
    // hairstyles
    const cap = () =>
        part(
          head,
          geo('capHat', () =>
            new T.SphereGeometry(1, 34, 24, 0, 2 * PI, 0, PI * 0.56).scale(0.79, 0.8, 0.75).rotateX(-0.74),
          ),
          hairColor,
          0,
          0.05,
          -0.03,
        ),
      fr = k.extra === 4 && [1, 4, 5, 6].includes(k.hairstyle) ? 9 : k.hairstyle; // under the hat everything lies flat
    if (fr < 5 || fr === 6 || fr === 9) cap();
    if (fr === 0)
      [
        [-0.42, 0.5, 0.44, 0.24],
        [-0.16, 0.58, 0.52, 0.26],
        [0.14, 0.58, 0.52, 0.25],
        [0.42, 0.48, 0.44, 0.22],
      ].forEach(([x, y, z, r]) => {
        part(head, egg(r, 0.15, 0.17), hairColor, x, y, z).rotation.z = -0.25;
      });
    if (fr === 1)
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4,
          h = 0.42 + (i % 5) * 0.115,
          r = Math.sqrt(max(0.05, 1 - (h - 0.1) ** 2)) * 0.72;
        part(head, egg(0.26, 0.25, 0.26), hairColor, cos(a) * r, h + 0.06, sin(a) * r * 0.85 - 0.06);
      }
    if (fr === 2) {
      part(head, egg(0.82, 1.02, 0.42), hairColor, 0, -0.38, -0.42);
      for (const s of [-1, 1]) part(head, egg(0.17, 0.72, 0.24), hairColor, s * 0.75, -0.3, 0.02);
      part(head, egg(0.5, 0.15, 0.17), hairColor, -0.2, 0.55, 0.5).rotation.z = 0.28;
      part(head, egg(0.3, 0.13, 0.15), hairColor, 0.42, 0.47, 0.46).rotation.z = -0.55;
    }
    if (fr === 3)
      for (const s of [-1, 1]) {
        part(head, egg(0.1, 0.1, 0.1), two, s * 0.82, 0.08, -0.15);
        part(head, egg(0.22, 0.42, 0.22), hairColor, s * 0.98, -0.28, -0.15).rotation.z = s * 0.25;
      }
    if (fr === 3) part(head, egg(0.56, 0.14, 0.16), hairColor, 0, 0.56, 0.5);
    if (fr === 4) {
      part(head, egg(0.34, 0.31, 0.34), hairColor, 0, 0.98, -0.12);
      part(head, egg(0.55, 0.13, 0.15), hairColor, -0.06, 0.57, 0.49).rotation.z = 0.12;
    }
    if (fr === 5) {
      part(head, egg(1.08, 0.98, 0.86), hairColor, 0, 0.36, -0.36);
      [
        [-0.5, 0.62, 0.36],
        [0, 0.74, 0.42],
        [0.5, 0.62, 0.36],
      ].forEach((p) => part(head, egg(0.36, 0.26, 0.22), hairColor, ...p));
    }
    if (fr === 6)
      for (let i = 0; i < 6; i++) {
        const a = -0.62 + i * 0.36,
          e = part(
            head,
            geo('spike', () => new T.ConeGeometry(0.17, 0.62, 14)),
            hairColor,
            0,
            0.92 * cos(a) + 0.02,
            -0.86 * sin(a) + 0.02,
          );
        e.rotation.x = -a;
      }
    // extras
    const x = k.extra,
      gold = mat('#ffcf3a');
    if (x === 1 || x === 2) {
      for (const s of [-1, 1]) {
        if (x === 1) part(head, ring(0.2, 0.032), mat('#1f2747'), s * 0.275, 0.07, 0.69, false);
        else part(head, egg(0.235, 0.19, 0.06), mat('#1a1430'), s * 0.27, 0.07, 0.68);
        const b = part(
          head,
          geo('temples', () => new T.CapsuleGeometry(0.028, 0.5, 4, 8).rotateX(PI / 2)),
          mat('#1f2747'),
          s * 0.63,
          0.1,
          0.38,
          false,
        );
        b.rotation.y = s * -0.42;
      }
      part(
        head,
        geo('pier', () => new T.CapsuleGeometry(0.03, 0.1, 4, 8).rotateZ(PI / 2)),
        mat('#1f2747'),
        0,
        0.1,
        0.715,
        false,
      );
    }
    if (x === 3)
      part(
        head,
        geo('ribbon', () => new T.TorusGeometry(0.735, 0.085, 12, 44).scale(1.045, 0.985, 1.25).rotateX(PI / 2 - 0.16)),
        mat('#ff7a1a'),
        0,
        0.36,
        0,
      );
    if (x === 4) {
      part(
        head,
        geo('hat', () =>
          new T.SphereGeometry(1, 34, 20, 0, 2 * PI, 0, PI * 0.5).scale(0.93, 0.86, 0.92).rotateX(-0.16),
        ),
        sleeve,
        0,
        0.2,
        -0.03,
      );
      part(head, egg(0.52, 0.055, 0.42), sleeve, 0, 0.36, 0.9).rotation.x = 0.14;
      part(head, egg(0.09, 0.06, 0.09), two, 0, 1.05, -0.15);
    }
    if (x === 5) {
      const kr = part(
        head,
        geo('crownHat', () => new T.CylinderGeometry(0.5, 0.46, 0.24, 30, 1, true)),
        new T.MeshToonMaterial({ color: '#ffcf3a', gradientMap: tiers, side: T.DoubleSide }),
        0,
        0.86,
        -0.02,
      );
      kr.rotation.x = -0.08;
      for (let i = 0; i < 6; i++) {
        const a = (i * PI) / 3 + PI / 6;
        part(
          head,
          geo('spikeRow', () => new T.ConeGeometry(0.15, 0.3, 4)),
          gold,
          cos(a) * 0.48,
          1.1,
          sin(a) * 0.48 - 0.03,
        );
        part(
          head,
          egg(0.06, 0.06, 0.06),
          i % 2 ? mat('#e02d43') : mat('#3f7be0'),
          cos(a) * 0.5,
          0.86,
          sin(a) * 0.5 - 0.02,
          false,
        );
      }
    }
    if (x === 6) {
      part(head, egg(0.5, 0.3, 0.3), hairColor, 0, -0.5, 0.36);
      for (const s of [-1, 1]) {
        part(head, egg(0.17, 0.4, 0.3), hairColor, s * 0.6, -0.28, 0.18);
        part(head, egg(0.16, 0.06, 0.06), hairColor, s * 0.13, -0.19, 0.69, false).rotation.z = s * -0.2;
      }
    }
    if (x === 7) {
      const b = part(
        head,
        geo('temples2', () => new T.TorusGeometry(0.86, 0.06, 12, 36, PI)),
        mat('#1f2747'),
        0,
        0.06,
        -0.02,
      );
      b.scale.y = 1.08;
      for (const s of [-1, 1]) {
        part(head, egg(0.14, 0.26, 0.25), mat('#ff7a1a'), s * 0.86, -0.02, 0);
      }
    }
  }
  let t = 0,
    blink = 2,
    wavesHand = 0,
    hop = 9,
    open = 9,
    turn = 0,
    sx = 0,
    sy = 0,
    zx = 0,
    zy = 0;
  function picture(dt) {
    t += dt;
    blink -= dt;
    if (blink < 0) blink = 2 + Math.random() * 3;
    wavesHand = max(0, wavesHand - dt);
    hop += dt;
    open += dt;
    const b = eyeKind === 2 ? 1 : blink < 0.12 ? 0.1 : 1;
    for (const a of eyeStyle) a.scale.y = b;
    // Entrance: jumps in, turns, lands and bounces a little
    const f = min(1, open / 0.62),
      high = open < 0.62 ? (1 - f) * -4.6 + sin(f * PI) * 1.9 : 0,
      towards = open > 0.62 ? exp(-(open - 0.62) * 6) * cos((open - 0.62) * 17) : 0,
      h = hop < 0.42 ? sin((hop / 0.42) * PI) * 0.26 : 0,
      hn = hop > 0.42 && hop < 1.2 ? exp(-(hop - 0.42) * 8) * cos((hop - 0.42) * 20) * 0.35 : 0,
      press = towards * 0.2 + hn * 0.2,
      breath = sin(t * 2) * 0.008;
    g.position.y = high + h;
    g.scale.set(1 + press * 0.6 - breath, 1 - press + breath, 1 + press * 0.6 - breath);
    body.rotation.y = (1 - f) * (1 - f) * -7 + sin(t * 0.7) * 0.07 + turn + sx * 0.35;
    sx += (zx - sx) * min(1, dt * 12);
    sy += (zy - sy) * min(1, dt * 12);
    head.rotation.set(
      sin(t * 0.9) * 0.03 - h * 0.3 - sy,
      sin(t * 0.55) * 0.13 * (1 - min(1, abs(sx) * 3)) + sx,
      sin(t * 0.8) * 0.035,
    );
    const w = min(1, wavesHand * 4) * min(1, (2.1 - wavesHand) * 5),
      free = sin(t * 1.9) * 0.03,
      breeze = open < 0.62 ? 1 : 0;
    armR.rotation.z = (0.2 + free) * (1 - w) + (2.55 + sin(t * 11) * 0.28) * w + breeze * 1.3;
    armL.rotation.z = -0.2 - free - breeze * 1.3 - h * 2;
    armR.rotation.z += h * 2 * (1 - w);
    for (const [i, q] of brows.entries()) q.position.y = 0.33 + h * 0.15 + w * 0.03;
  }

  return {
    g,
    setAll: set,
    picture,
    /** Direction of the gaze in radians, x to the right, y up */ gazeAt: (x, y) => {
      zx = x;
      zy = y;
    },
    waveHand: () => {
      wavesHand = 2.1;
    },
    hop: () => {
      if (hop > 0.3) hop = 0;
    },
    jumpIn: () => {
      open = 0;
      wavesHand = 0;
    },
    get landed() {
      return open > 0.62;
    },
    freeSpot() {
      for (const x of Object.values(geos)) x.dispose();
      for (const x of [...Object.values(mats), ...isNew]) x.dispose();
    },
  };
}
/** Stage for the figure. leftSide: share of the picture it moves to the left (room for text). */
function stage(canvas, { leftSide = 0, height = 1 } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(26, 1, 0.1, 60);
  scene.add(new T.HemisphereLight(0xffffff, 0xa9b4dd, 1.75));
  const l = new T.DirectionalLight(0xfff0d8, 2.1);
  l.position.set(-3, 6, 7);
  scene.add(l);
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.85, 40),
    new T.MeshBasicMaterial({ color: 0x0b1438, transparent: true, opacity: 0.35 }),
  );
  shadow.rotation.x = -PI / 2;
  shadow.position.y = 0.005;
  scene.add(shadow);
  const f = figure();
  scene.add(f.g);
  const c = { y: GAZE.everything[0], d: GAZE.everything[1] },
    v = { y: 0, d: 0 };
  let target = 'everything';
  const alignRacket = () => {
    const b = c.d * Math.tan((13 * PI) / 180) * camera.aspect;
    camera.position.set(0, c.y + c.d * 0.05, c.d);
    camera.lookAt(0, c.y, 0);
    camera.translateX(b * leftSide * 2);
  };
  // Several figures next to each other on the floor, for the round. Layout: feet at 90.5 % of the height, 17 % of the width apart.
  const GH = 12.6,
    gk = new T.PerspectiveCamera(26, 1, 0.1, 60);
  gk.position.set(0, GH * 0.405, GH / 2 / Math.tan((13 * PI) / 180));
  let gs = null;
  const people = new Map();
  function group(list, seats) {
    if (!gs) {
      gs = new T.Scene();
      gs.add(new T.HemisphereLight(0xffffff, 0xa9b4dd, 1.75));
      const q = l.clone();
      gs.add(q);
    }
    for (const [id, p] of people)
      if (!list.some((s) => s.id === id)) {
        gs.remove(p.h);
        p.f.freeSpot();
        people.delete(id);
      }
    list.forEach((s, i) => {
      if (!s.config) return;
      let p = people.get(s.id);
      const k = JSON.stringify(s.config),
        slot = i - (seats - 1) / 2;
      if (!p) {
        p = {
          f: figure(),
          h: new T.Group(),
          floorOf: new T.Mesh(shadow.geometry, shadow.material),
          slot,
          t: Math.random() * 9,
          nextOnes: 1.4 + i * 0.5,
        };
        p.floorOf.rotation.x = -PI / 2;
        p.h.add(p.f.g, p.floorOf);
        gs.add(p.h);
        people.set(s.id, p);
        p.f.setAll(s.config);
        p.k = k;
        p.f.picture(Math.random() * 6);
        p.f.jumpIn();
      }
      if (p.k !== k) {
        p.f.setAll(s.config);
        p.k = k;
        p.f.hop();
      }
      p.target = slot;
      p.gone = s.gone;
    });
  }
  // They sway a little, now and then somebody waves or hops. Whoever lost the connection ducks.
  function imageGroup(dt) {
    if (!gs) return;
    gk.aspect = camera.aspect;
    gk.updateProjectionMatrix();
    for (const p of people.values()) {
      p.t += dt;
      p.slot += (p.target - p.slot) * min(1, dt * 7);
      p.minor = (p.minor ?? 1) + ((p.gone ? 0.72 : 1) - (p.minor ?? 1)) * min(1, dt * 6);
      if (!p.gone && (p.nextOnes -= dt) < 0) {
        p.nextOnes = 4 + Math.random() * 6;
        Math.random() < 0.6 ? p.f.waveHand() : p.f.hop();
      }
      p.h.position.x = p.slot * 0.17 * GH * gk.aspect + sin(p.t * 1.3) * 0.05;
      p.h.rotation.z = sin(p.t * 1.3) * -0.028;
      p.h.rotation.y = -p.slot * 0.13 + sin(p.t * 0.6) * 0.12;
      p.h.scale.setScalar(p.minor);
      p.f.picture(p.gone ? dt * 0.25 : dt);
      const y = p.f.g.position.y;
      p.floorOf.position.y = 0.005;
      p.floorOf.scale.setScalar(y < -0.5 ? 0.001 : max(0, 1 - max(0, y) * 0.5));
    }
    renderer.render(gs, gk);
  }
  return {
    f,
    camera,
    groupOf: group,
    imageGroup,
    people,
    onResize(w, h, ratio = 1) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    lookAround(b, immediately) {
      target = GAZE[b] ? b : 'everything';
      if (immediately) {
        c.y = GAZE[target][0];
        c.d = GAZE[target][1] * height;
        v.y = v.d = 0;
      }
    },
    placeAt(x) {
      leftSide = x;
    },
    picture(dt) {
      for (const [k, i] of [
        ['y', 0],
        ['d', 1],
      ]) {
        v[k] += ((GAZE[target][i] * (i ? height : 1) - c[k]) * 70 - v[k] * 15.5) * dt;
        c[k] += v[k] * dt;
      }
      alignRacket();
      f.picture(dt);
      const s = max(0, 1 - max(0, f.g.position.y) * 0.5);
      shadow.scale.setScalar(f.g.position.y < -0.5 ? 0.001 : s);
      renderer.render(scene, camera);
    },
    /** Small picture of the head as a data URL */
    portrait(n = 200) {
      const a = camera.aspect,
        w = canvas.width,
        h = canvas.height,
        r = renderer.getPixelRatio(),
        y = f.g.position.y,
        ry = f.g.scale.clone();
      renderer.setPixelRatio(1);
      renderer.setSize(n, n, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
      f.g.position.y = 0;
      f.g.scale.setScalar(1);
      shadow.visible = false;
      camera.position.set(0, 2.95, 5.1);
      camera.lookAt(0, 2.85, 0);
      renderer.render(scene, camera);
      const url = canvas.toDataURL('image/png');
      shadow.visible = true;
      f.g.position.y = y;
      f.g.scale.copy(ry);
      renderer.setPixelRatio(r);
      renderer.setSize(w / r, h / r, false);
      camera.aspect = a;
      camera.updateProjectionMatrix();
      return url;
    },
  };
}

export { PARTS, DEFAULTS, GAZE, random as randomOf, stage, figure };
