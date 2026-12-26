// The fruit and the bomb: two halves each, the cut runs lengthwise through the stem.
import T from '@console/three';
import { PI, cos, exp, mat, max, picture, rand, random, randomOf, sin } from './picture.js';

/* ---------- Fruit: two halves, the cut runs lengthwise through the stem ---------- */
const dab = (g, w, h, n, f, r) => {
  g.fillStyle = f;
  for (let i = 0; i < n; i++) {
    g.beginPath();
    g.arc(random() * w, random() * h, r * (0.6 + random() * 0.8), 0, 7);
    g.fill();
  }
};
const egg = (g, w, h, x, y, rx, ry, f) => {
  g.fillStyle = f;
  g.beginPath();
  g.ellipse(w * x, h * y, w * rx, h * ry, 0, 0, 7);
  g.fill();
};
const carve = (g, w, h, n, r, f) => {
  for (let i = 0; i < n; i++) {
    g.save();
    g.translate(w / 2, h / 2);
    g.scale(w / 2, h / 2);
    g.rotate((i * 2 * PI) / n);
    g.beginPath();
    g.moveTo(0.07, 0);
    g.quadraticCurveTo(r * 0.75, ((-r * PI) / n) * 0.98, r, ((-r * PI) / n) * 0.62);
    g.quadraticCurveTo(r * 1.06, 0, r, ((r * PI) / n) * 0.62);
    g.quadraticCurveTo(r * 0.75, ((r * PI) / n) * 0.98, 0.07, 0);
    g.fillStyle = f;
    g.fill();
    g.restore();
  }
};
const cores = (g, w, h, n, r, f, a, b) => {
  g.fillStyle = f;
  for (let i = 0; i < n; i++) {
    g.save();
    g.translate(w / 2 + cos((i * 2 * PI) / n) * w * r, h / 2 + sin((i * 2 * PI) / n) * h * r);
    g.rotate((i * 2 * PI) / n);
    g.beginPath();
    g.ellipse(0, 0, w * a, h * b, 0, 0, 7);
    g.fill();
    g.restore();
  }
};
export const MODES = {
  melon: {
    r: 1.25,
    sy: 1.12,
    juice: '#ff4b5c',
    skinTone: (g, w, h) => {
      g.fillStyle = '#3fae49';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d7a37';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        const x = ((i + 0.5) * w) / 5;
        g.moveTo(x - 14, 0);
        for (let y = 0; y <= h; y += 16) g.lineTo(x - 17 + sin(y * 0.09 + i) * 8, y);
        for (let y = h; y >= 0; y -= 16) g.lineTo(x + 17 + sin(y * 0.11 + i * 2) * 8, y);
        g.fill();
      }
    },
    inner: (g, w, h) => {
      g.fillStyle = '#2f9a40';
      g.fillRect(0, 0, w, h);
      egg(g, w, h, 0.5, 0.5, 0.465, 0.47, '#e9f7c8');
      egg(g, w, h, 0.5, 0.5, 0.42, 0.43, '#ff4b5c');
      cores(g, w, h, 12, 0.28, '#3a1420', 0.026, 0.014);
      cores(g, w, h, 6, 0.14, '#3a1420', 0.026, 0.014);
    },
  },
  orange: {
    r: 0.92,
    juice: '#ff9a1f',
    stem: '#3f8f3a',
    skinTone: (g, w, h) => {
      g.fillStyle = '#ff9320';
      g.fillRect(0, 0, w, h);
      dab(g, w, h, 90, '#f07d0a', 2.4);
    },
    inner: (g, w, h) => {
      g.fillStyle = '#ff9320';
      g.fillRect(0, 0, w, h);
      egg(g, w, h, 0.5, 0.5, 0.46, 0.46, '#fff0cf');
      carve(g, w, h, 9, 0.83, '#ffab3d');
    },
  },
  apple: {
    r: 0.95,
    juice: '#fff0b8',
    stem: '#6a4326',
    sheet: true,
    form: (x, y, r) => [
      x,
      y > 0 ? y * 0.95 - 0.2 * r * exp(-((x / (0.3 * r)) ** 2)) : y * 0.92 + 0.08 * r * exp(-((x / (0.25 * r)) ** 2)),
    ],
    skinTone: (g, w, h) => {
      const v = g.createLinearGradient(0, 0, 0, h);
      v.addColorStop(0, '#ffb13d');
      v.addColorStop(0.25, '#ee3340');
      v.addColorStop(1, '#c81f35');
      g.fillStyle = v;
      g.fillRect(0, 0, w, h);
    },
    inner: (g, w, h) => {
      g.fillStyle = '#d9283a';
      g.fillRect(0, 0, w, h);
      egg(g, w, h, 0.5, 0.5, 0.465, 0.465, '#fff6d6');
      egg(g, w, h, 0.5, 0.5, 0.13, 0.17, '#f2e0a4');
      egg(g, w, h, 0.44, 0.5, 0.03, 0.055, '#5a3218');
      egg(g, w, h, 0.56, 0.5, 0.03, 0.055, '#5a3218');
    },
  },
  lemon: {
    r: 0.78,
    sy: 1.32,
    juice: '#ffe94a',
    form: (x, y, r) => [x * (1 - 0.18 * (y / (1.32 * r)) ** 2), y],
    skinTone: (g, w, h) => {
      g.fillStyle = '#ffe033';
      g.fillRect(0, 0, w, h);
      dab(g, w, h, 60, '#f2c914', 2.4);
    },
    inner: (g, w, h) => {
      g.fillStyle = '#ffe033';
      g.fillRect(0, 0, w, h);
      egg(g, w, h, 0.5, 0.5, 0.45, 0.46, '#fffbe0');
      carve(g, w, h, 8, 0.8, '#fff07a');
    },
  },
  kiwi: {
    r: 0.8,
    sy: 1.12,
    juice: '#8bd13f',
    skinTone: (g, w, h) => {
      g.fillStyle = '#9a6a35';
      g.fillRect(0, 0, w, h);
      dab(g, w, h, 160, '#7d5226', 1.7);
    },
    inner: (g, w, h) => {
      g.fillStyle = '#8a5c2c';
      g.fillRect(0, 0, w, h);
      egg(g, w, h, 0.5, 0.5, 0.46, 0.465, '#7cc93a');
      cores(g, w, h, 24, 0.33, '#b5e67a', 0.1, 0.008);
      egg(g, w, h, 0.5, 0.5, 0.15, 0.17, '#f3fbd2');
      cores(g, w, h, 20, 0.23, '#1d2a12', 0.02, 0.011);
    },
  },
  bulb: {
    r: 0.86,
    sy: 1.28,
    juice: '#e8f59a',
    stem: '#6a4326',
    form: (x, y, r) => [x * (1 - (0.3 * y) / (1.28 * r) - (y > 0 ? 0.12 * sin((y / (1.28 * r)) * PI) : 0)), y],
    skinTone: (g, w, h) => {
      const v = g.createLinearGradient(0, 0, w, h);
      v.addColorStop(0, '#d5e04b');
      v.addColorStop(1, '#9cc437');
      g.fillStyle = v;
      g.fillRect(0, 0, w, h);
      dab(g, w, h, 50, '#7da42a', 1.6);
    },
    inner: (g, w, h) => {
      g.fillStyle = '#a8c93c';
      g.fillRect(0, 0, w, h);
      egg(g, w, h, 0.5, 0.5, 0.48, 0.48, '#fffbe2');
      egg(g, w, h, 0.5, 0.64, 0.12, 0.12, '#f1e6b0');
      egg(g, w, h, 0.45, 0.64, 0.028, 0.045, '#5a3218');
      egg(g, w, h, 0.55, 0.64, 0.028, 0.045, '#5a3218');
    },
  },
  coconut: {
    r: 0.98,
    juice: '#ffffff',
    skinTone: (g, w, h) => {
      g.fillStyle = '#6e4526';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#8d5d35';
      g.lineWidth = 2.5;
      for (let i = 0; i < 90; i++) {
        const x = random() * w,
          y = random() * h;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + randomOf(-7, 7), y + randomOf(14, 30));
        g.stroke();
      }
    },
    inner: (g, w, h) => {
      g.fillStyle = '#5a361c';
      g.fillRect(0, 0, w, h);
      egg(g, w, h, 0.5, 0.5, 0.45, 0.45, '#ffffff');
      egg(g, w, h, 0.5, 0.5, 0.31, 0.31, '#d5e2ea');
      egg(g, w, h, 0.5, 0.53, 0.28, 0.27, '#e6f0f5');
    },
  },
};
for (const a of Object.values(MODES)) {
  const N = 26,
    sy = a.sy || 1,
    pr = Array.from({ length: N + 1 }, (_, i) => {
      const w = -PI / 2 + (PI * i) / N;
      let x = cos(w) * a.r,
        y = sin(w) * a.r * sy;
      if (a.form) [x, y] = a.form(x, y, a.r);
      return new T.Vector2(max(0, i === 0 || i === N ? 0 : x), y);
    });
  const skinTone = mat({ map: picture(256, 256, a.skinTone) }),
    inner = new T.MeshBasicMaterial({ map: picture(320, 320, a.inner) }),
    outline = new T.Shape([
      ...pr,
      ...pr
        .slice(1, -1)
        .reverse()
        .map((p) => new T.Vector2(-p.x, p.y)),
    ]);
  a.partsOf = [0, 1].map((s) => {
    const bowl = new T.LatheGeometry(pr, 22, s * PI, PI),
      cap = new T.ShapeGeometry(outline),
      p = cap.attributes.position,
      uv = cap.attributes.uv,
      box = new T.Box3().setFromBufferAttribute(p),
      g = box.getSize(new T.Vector3());
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - box.min.x) / g.x, (p.getY(i) - box.min.y) / g.y);
    cap.rotateY(s ? PI / 2 : -PI / 2);
    return { bowl, capHat: cap, skinTone, inner, above: pr[N].y };
  });
  if (a.stem) {
    a.stemMat = mat({ color: a.stem });
    a.stemGeo = new T.CylinderGeometry(0.05, 0.075, 0.34, 8);
    a.stemGeo.translate(0.03, a.partsOf[0].above + 0.12, 0);
  }
  if (a.sheet) {
    const b = new T.Shape();
    b.moveTo(0, 0);
    b.quadraticCurveTo(0.3, 0.32, 0.72, 0.16);
    b.quadraticCurveTo(0.36, -0.16, 0, 0);
    a.sheetGeo = new T.ShapeGeometry(b);
    a.sheetGeo.translate(0.05, a.partsOf[0].above + 0.16, 0);
    a.sheetMat = mat({ color: '#5cc044', side: T.DoubleSide });
  }
}
export function halfOf(a, s) {
  const t = a.partsOf[s],
    g = new T.Group();
  g.add(new T.Mesh(t.bowl, t.skinTone), new T.Mesh(t.bowl, rand), new T.Mesh(t.capHat, t.inner));
  if (!s && a.stemGeo) g.add(new T.Mesh(a.stemGeo, a.stemMat));
  if (!s && a.sheetGeo) g.add(new T.Mesh(a.sheetGeo, a.sheetMat));
  return g;
}
const bombGeo = new T.SphereGeometry(0.95, 32, 24),
  bombMat = mat({ color: '#2b3350' }),
  ringMat = mat({ color: '#ff3d4e' }),
  sparkMat = new T.MeshBasicMaterial({ color: '#ffd84a' });
export function bomb() {
  const g = new T.Group(),
    ring = new T.Mesh(new T.CylinderGeometry(0.965, 0.965, 0.3, 40, 1, true), ringMat),
    head = new T.Mesh(new T.CylinderGeometry(0.26, 0.3, 0.26, 16), bombMat),
    cord = new T.Mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(
          [
            [0, 1.05, 0],
            [0.05, 1.3, 0],
            [0.24, 1.46, 0],
          ].map((p) => new T.Vector3(...p)),
        ),
        12,
        0.06,
        8,
      ),
      mat({ color: '#e8d3a0' }),
    ),
    spark = new T.Mesh(new T.IcosahedronGeometry(0.19, 0), sparkMat);
  head.position.y = 0.98;
  spark.position.set(0.26, 1.5, 0);
  g.add(new T.Mesh(bombGeo, bombMat), new T.Mesh(bombGeo, rand), ring, head, cord, spark);
  g.userData.spark = spark;
  return g;
}
