// Models all body parts of the figures and writes them to tv/figures/mesh-data.js. Usage: node build-meshes.mjs (needs meshoptimizer).
// Rest pose: upright, arms hanging, looking towards -z. Measures in meters, matching the bones in tv/figure.js.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import {
  ballBody,
  ellipsoid,
  capPart,
  crate,
  ring,
  alongside,
  gone,
  only,
  mirror,
  moreOf,
  turnBy,
  noiseOf,
  normalOf,
  netTouch,
  clampTo,
  mixOf,
  gentle,
  abs,
  min,
  max,
  sin,
  cos,
  PI,
  hypot,
  atan2,
  exp,
} from './sdf.mjs';
const { MeshoptSimplifier: MS } = await import(
  process.env.MESHOPT ? pathToFileURL(process.env.MESHOPT).href : 'meshoptimizer'
);
await MS.ready;

const parts = {},
  onlyPart = process.argv[2];
// form: distance function, box: [lo, hi], h: resolution, target: triangles, hull: what casts occlusion (default: the part itself)
function part(name, form, lo, hi, h, target, hull = form) {
  parts[name] = { form, lo, hi, h, target: target, hull };
}

/* ---------- Body: three builds ---------- */
const BUILD = {
  normal: { sx: 0.2, hx: 0.098, breast: 1, waist: 1, arm: 1, legPart: 1 },
  tender: { sx: 0.182, hx: 0.092, breast: 0.87, waist: 0.88, arm: 0.86, legPart: 0.93 },
  giant: { sx: 0.245, hx: 0.112, breast: 1.27, waist: 1.2, arm: 1.32, legPart: 1.18 },
};
for (const [n, s] of Object.entries(BUILD)) {
  const b = s.breast,
    t = s.waist,
    a = s.arm,
    l = s.legPart,
    woman = n === 'tender';
  // Jersey: broad shoulders, narrow waist, soft hem with folds
  const torsoRaw = alongside(
    0.07,
    ellipsoid(0, 1.305, 0.004, 0.174 * b, 0.145, 0.114 * b),
    ellipsoid(0, 1.1, 0, 0.149 * t, 0.2, 0.106 * t),
    capPart(-0.15 * b, 1.392, 0.004, 0.15 * b, 1.392, 0.004, 0.06),
    ellipsoid(0, 0.96, 0.004, 0.16 * t, 0.12, 0.12 * t),
    mirror(capPart(0.03, 1.475, 0.014, 0.135 * b, 1.425, 0.01, 0.052, 0.04)),
  );
  const breast = woman
    ? mirror(ellipsoid(0.055, 1.3, -0.072, 0.06, 0.05, 0.038))
    : mirror(
        turnBy(
          ellipsoid(0.075 * b, 1.335, -0.072 * b, 0.085 * b, 0.058, 0.036),
          0.075 * b,
          1.335,
          -0.072 * b,
          0,
          0,
          0.12,
        ),
      );
  const torso = alongside(
    woman ? 0.05 : 0.035,
    torsoRaw,
    breast,
    mirror(ellipsoid(0.09 * b, 1.32, 0.066 * b, 0.08 * b, 0.09, 0.04)),
  );
  const folds = (x, y, z) => {
    const w = atan2(x, -z),
      u = clampTo((1.17 - y) / 0.2, 0, 1);
    return (
      u * 0.0026 * (sin(w * 7 + y * 22) + 0.6 * sin(w * 13 - y * 31)) +
      0.003 * gentle(1.24, 1.12, y) * sin(y * 95 + 2.2 * sin(w * 2)) * abs(sin(w))
    );
  };
  const jersey = only(
    0.012,
    moreOf(torso, (x, y, z) => 0.012 + folds(x, y, z) + 0.017 * gentle(1.08, 0.92, y)),
    (x, y) => max(0.892 - y, y - 1.492),
  );
  const collar = only(
    0.006,
    ring(0, 1.49, 0.01, 0.07 * mixOf(1, b, 0.5), 0.0125, 0.92, 1.3),
    ballBody(0, 1.48, 0, 0.3),
  );
  part('jersey-' + n, jersey, [-0.32, 0.86, -0.24], [0.32, 1.54, 0.24], 0.0062, 2600);
  part('collar-' + n, collar, [-0.13, 1.43, -0.12], [0.13, 1.54, 0.14], 0.0045, 420, alongside(0.01, collar, jersey));
  // Sleeve over the round shoulder
  const sx = s.sx,
    ar = a < 1 ? 0.94 : a,
    shoulder = alongside(
      0.03,
      ellipsoid(sx - 0.012, 1.392, 0, 0.074 * ar, 0.078 * ar, 0.076 * ar),
      capPart(sx, 1.36, 0, sx + 0.008, 1.22, 0, 0.066 * ar, 0.071 * ar),
    );
  const sleeve = only(
    0.008,
    moreOf(shoulder, (x, y, z) => 0.003 * sin(y * 80 + x * 40) * gentle(1.35, 1.26, y)),
    (x, y) => 1.238 - y,
  );
  part('sleeve-' + n, sleeve, [sx - 0.14, 1.2, -0.14], [sx + 0.14, 1.5, 0.14], 0.006, 700);
  // Arm: biceps, triceps, strong forearm
  const arm = alongside(
    0.03,
    capPart(sx, 1.38, 0, sx, 1.115, 0.002, 0.05 * a, 0.037 * mixOf(1, a, 0.7)),
    ellipsoid(sx, 1.235, -0.016, 0.043 * a, 0.075, 0.038 * a),
    ellipsoid(sx + 0.004, 1.245, 0.02, 0.041 * a, 0.075, 0.034 * a),
    capPart(sx, 1.115, 0.002, sx, 0.84, 0, 0.037 * mixOf(1, a, 0.7), 0.027 * mixOf(1, a, 0.6)),
    ellipsoid(sx + 0.008, 1.045, -0.004, 0.044 * a, 0.075, 0.043 * a),
  );
  part(
    'arm-' + n,
    only(0.01, arm, (x, y) => 0.822 - y),
    [sx - 0.1, 0.79, -0.1],
    [sx + 0.1, 1.44, 0.1],
    0.0065,
    900,
  );
  const wr = 0.033 * mixOf(1, a, 0.6);
  part(
    'band-' + n,
    only(
      0.008,
      moreOf(capPart(sx, 0.82, 0, sx, 0.96, 0, wr, wr + 0.005), (x, y) => 0.0075 + 0.0012 * sin(y * 420)),
      (x, y) => abs(y - 0.89) - 0.029,
    ),
    [sx - 0.08, 0.84, -0.08],
    [sx + 0.08, 0.94, 0.08],
    0.0048,
    340,
  );
  // Leg: thigh, knee, calf
  const hx = s.hx,
    leg = alongside(
      0.045,
      capPart(hx, 0.92, 0, hx, 0.53, -0.004, 0.09 * l, 0.056 * l),
      ellipsoid(hx + 0.006, 0.74, -0.02, 0.078 * l, 0.15, 0.076 * l),
      ellipsoid(hx, 0.505, -0.014, 0.046 * l, 0.05, 0.047 * l),
      capPart(hx, 0.5, 0, hx, 0.1, 0.004, 0.048 * l, 0.037 * l),
    );
  const calves = alongside(
    0.03,
    leg,
    ellipsoid(hx + 0.014, 0.365, 0.024, 0.047 * l, 0.095, 0.05 * l),
    ellipsoid(hx - 0.016, 0.35, 0.022, 0.044 * l, 0.09, 0.048 * l),
  );
  part(
    'leg-' + n,
    only(0.012, calves, (x, y) => max(0.17 - y, y - 0.93)),
    [hx - 0.15, 0.13, -0.15],
    [hx + 0.15, 0.97, 0.15],
    0.0085,
    1100,
  );
  const sock = only(
    0.008,
    moreOf(calves, (x, y) => 0.0085 + 0.0045 * gentle(0.225, 0.24, y) + 0.001 * sin(y * 520) * gentle(0.225, 0.24, y)),
    (x, y) => max(0.07 - y, y - 0.272),
  );
  part('sock-' + n, sock, [hx - 0.1, 0.04, -0.1], [hx + 0.1, 0.3, 0.12], 0.0055, 620);
  // Shorts: pelvis and two wide legs
  if (!woman) {
    const hf = (x, y, z) => {
      const w = atan2(x - hx, -z);
      return 0.004 * sin(w * 5 + y * 26) * gentle(0.84, 0.7, y);
    };
    part(
      'trouser-' + n,
      only(
        0.01,
        moreOf(alongside(0.05, capPart(hx + 0.004, 0.9, 0, hx + 0.014, 0.62, -0.004, 0.103 * l, 0.108 * l)), hf),
        (x, y) => max(0.655 - y, y - 0.965),
      ),
      [hx - 0.17, 0.62, -0.17],
      [hx + 0.18, 1, 0.17],
      0.0078,
      900,
    );
    part(
      'hips-' + n,
      only(
        0.01,
        alongside(
          0.06,
          ellipsoid(0, 0.93, 0.004, 0.166 * t, 0.115, 0.122 * t),
          mirror(ellipsoid(0.066, 0.875, 0.024, 0.085 * l, 0.085, 0.088 * l)),
          ellipsoid(0, 0.82, 0.004, 0.075, 0.06, 0.085),
        ),
        (x, y) => y - 1.01,
      ),
      [-0.26, 0.74, -0.2],
      [0.26, 1.04, 0.21],
      0.008,
      760,
    );
  } else {
    const rad = (y) => mixOf(0.155, 0.25, Math.pow(clampTo((1.0 - y) / 0.29, 0, 1), 0.85)),
      rock = (x, y, z) => {
        const w = atan2(x, -z),
          u = clampTo((0.98 - y) / 0.26, 0, 1),
          f = abs((((((w * 9) / PI) % 2) + 2) % 2) - 1),
          r = hypot(x, z * 1.2);
        return (r - rad(y) * (1 + 0.115 * u * (f - 0.4))) * 0.72;
      };
    part(
      'rock',
      only(
        0.006,
        gone(0.004, rock, (x, y, z) => max(rock(x, y, z) + 0.011, y - 0.95)),
        (x, y) => max(0.712 - y, y - 0.985),
      ),
      [-0.31, 0.69, -0.27],
      [0.31, 1, 0.27],
      0.0056,
      3000,
      alongside(0.01, rock, mirror(leg)),
    );
    part(
      'shorty',
      only(0.008, moreOf(mirror(leg), 0.007), (x, y) => max(0.69 - y, y - 0.86)),
      [-0.24, 0.66, -0.16],
      [0.24, 0.89, 0.16],
      0.0095,
      700,
    );
  }
}
/* ---------- Shoe: thick sole, tongue, heel cap ---------- */
{
  const x0 = 0.1,
    ledges = (x, z) => {
      const u = clampTo((z + 0.2) / 0.29, 0, 1),
        m = 0.012 * sin(u * PI) * -1;
      return hypot((x - x0 - m) / mixOf(0.062, 0.052, gentle(0.35, 1, u)), 0) - 1;
    };
  const foot2d = (x, z) => {
    const a = hypot(x - x0 - 0.004, z + 0.13) - 0.066,
      b = hypot(x - x0, z - 0.035) - 0.053,
      ux = -0.004,
      uz = 0.165,
      h = clampTo(((x - x0 - 0.004) * ux + (z + 0.13) * uz) / (ux * ux + uz * uz), 0, 1);
    return min(a, b, hypot(x - x0 - 0.004 - ux * h, z + 0.13 - uz * h) - mixOf(0.066, 0.053, h) + 0.006 * sin(h * PI));
  };
  const sole = (x, y, z) => {
    const high = 0.012 * gentle(-0.12, -0.2, z),
      d = foot2d(x, z) - 0.006 * gentle(0.06, 0, y),
      v = abs(y - 0.026 - high) - 0.03;
    return hypot(max(d + 0.012, 0), max(v + 0.012, 0)) + min(max(d + 0.012, v + 0.012), 0) - 0.012;
  };
  const upperPart = only(
    0.012,
    alongside(
      0.035,
      ellipsoid(x0 + 0.003, 0.058, -0.115, 0.058, 0.052, 0.076),
      ellipsoid(x0, 0.07, -0.02, 0.05, 0.062, 0.085),
      capPart(x0, 0.075, 0.03, x0, 0.13, 0.022, 0.048, 0.045),
    ),
    (x, y, z) => max(0.03 - y, y - 0.147 - 0.03 * z),
  );
  const recall = capPart(x0, 0.13, 0.014, x0, 0.22, 0.014, 0.037, 0.04),
    tongue = turnBy(crate(x0, 0.128, -0.036, 0.024, 0.036, 0.0085, 0.008), x0, 0.128, -0.036, 0.5),
    lace = (x, y, z) =>
      min(
        ...[0, 1, 2, 3].map((i) =>
          capPart(
            x0 - 0.026,
            0.1155 + i * 0.0105 - 0.004 * 0,
            -0.088 + i * 0.0165,
            x0 + 0.026,
            0.1155 + i * 0.0105,
            -0.088 + i * 0.0165,
            0.0052,
          )(x, y, z),
        ),
      );
  const topWear = alongside(0.004, alongside(0.006, gone(0.008, upperPart, recall), tongue), lace);
  part('sole', sole, [0, -0.01, -0.23], [0.2, 0.08, 0.12], 0.005, 760, min2(sole, topWear));
  part('shoeOf', topWear, [0.02, 0.02, -0.21], [0.18, 0.2, 0.1], 0.005, 1700, min2(sole, topWear));
}
function min2(a, b) {
  return (x, y, z) => min(a(x, y, z), b(x, y, z));
}
/* ---------- Hands ---------- */
{
  const w = 0.845,
    x0 = -0.2,
    f = []; // free hand: loosely open, palm towards the body
  for (let i = 0; i < 4; i++) {
    const z = -0.034 + i * 0.0232,
      l = [0.058, 0.066, 0.062, 0.047][i],
      y = w - 0.09 - (i === 0 || i === 3 ? -0.006 : 0);
    f.push(
      capPart(x0, y, z, x0 + 0.008, y - l * 0.55, z * 1.12, 0.0138, 0.0128),
      capPart(x0 + 0.008, y - l * 0.55, z * 1.12, x0 + 0.024, y - l, z * 1.14, 0.0128, 0.0112),
    );
  }
  const hand = alongside(
    0.012,
    alongside(
      0.03,
      ellipsoid(x0, w - 0.055, 0.001, 0.025, 0.05, 0.046),
      capPart(x0, w + 0.02, 0, x0, w - 0.03, 0, 0.026, 0.026),
    ),
    ...f,
    alongside(
      0.01,
      capPart(x0 + 0.004, w - 0.035, -0.036, x0 + 0.014, w - 0.07, -0.066, 0.0165, 0.0145),
      capPart(x0 + 0.014, w - 0.07, -0.066, x0 + 0.02, w - 0.096, -0.07, 0.0145, 0.0118),
    ),
  );
  part('hand', hand, [x0 - 0.06, w - 0.19, -0.11], [x0 + 0.07, w + 0.03, 0.08], 0.0046, 1300);
  const g = [];
  const arc = (y, R, r, a0, a1, n = 5, dy = 0) => {
    for (let i = 0; i < n; i++) {
      const a = mixOf(a0, a1, i / n),
        b = mixOf(a0, a1, (i + 1) / n),
        p = (t, u) => [sin(t) * R, y + dy * u, -cos(t) * R];
      g.push(capPart(...p(a, i / n), ...p(b, (i + 1) / n), r, r * 0.97));
    }
  };
  for (let i = 0; i < 4; i++) arc(-0.042 + i * 0.0252, 0.03, 0.0142, 1.75, -1.75, 6); // fingers around the grip
  g.push(
    capPart(0.024, 0.03, 0.018, 0.018, 0.058, -0.022, 0.0165, 0.0145),
    capPart(0.018, 0.058, -0.022, -0.006, 0.066, -0.036, 0.0145, 0.012),
  );
  const fist = alongside(
    0.007,
    alongside(
      0.03,
      ellipsoid(0.03, -0.004, 0.014, 0.026, 0.053, 0.036),
      ellipsoid(0.012, -0.006, 0.034, 0.03, 0.05, 0.022),
    ),
    ...g,
  );
  part('fist', fist, [-0.07, -0.09, -0.07], [0.085, 0.1, 0.08], 0.0046, 1500);
}
/* ---------- Head ---------- */
const C = [0, 1.74, 0.012],
  RX = 0.172,
  RY = 0.182,
  RZ = 0.178,
  skull = ellipsoid(...C, RX, RY, RZ);
const head = (jaw, hard) => {
  const f = alongside(
    0.075,
    skull,
    ellipsoid(0, 1.65, -0.034, 0.122 * jaw, 0.092, 0.115),
    ellipsoid(0, 1.583 - (hard ? 0.006 : 0), -0.086, 0.048 * jaw, 0.026, 0.036),
  );
  const w = alongside(0.045, f, mirror(ellipsoid(0.092, 1.662, -0.094, 0.052, 0.044, 0.044)));
  const eyeStyle = gone(0.05, w, mirror(ellipsoid(0.07, 1.712, -0.198, 0.036, 0.034, 0.02))),
    n = alongside(
      0.02,
      eyeStyle,
      ellipsoid(0, 1.668, -0.183, 0.021 * (hard ? 1.25 : 1), 0.02, 0.026),
      capPart(0, 1.715, -0.168, 0, 1.68, -0.182, 0.009, 0.012),
    );
  const ear = mirror(
    gone(
      0.008,
      ellipsoid(0.178, 1.692, 0.016, 0.02, 0.044, 0.031),
      ellipsoid(0.198, 1.698, 0.008, 0.012, 0.026, 0.017),
    ),
  );
  return alongside(0.014, n, ear);
};
const headA = head(1, false),
  headB = head(1.16, true),
  throat = (r) => capPart(0, 1.4, 0.014, 0, 1.62, 0.006, r * 1.12, r);
for (const [n, k] of [
  ['head-soft', headA],
  ['head-angular', headB],
])
  part(n, k, [-0.24, 1.5, -0.26], [0.24, 1.96, 0.24], 0.0068, 3400);
part('throat', throat(0.064), [-0.1, 1.4, -0.1], [0.1, 1.68, 0.12], 0.008, 300, alongside(0.01, throat(0.064), headA));
part(
  'neck-giant',
  throat(0.088),
  [-0.13, 1.4, -0.12],
  [0.13, 1.7, 0.14],
  0.009,
  320,
  alongside(0.01, throat(0.088), headB),
);

/* ---------- Hair: thick shaped strands on a cap ---------- */
const P = (az, el, d = 0) => [
  C[0] + sin(az) * cos(el) * (RX + d),
  C[1] + sin(el) * (RY + d),
  C[2] - cos(az) * cos(el) * (RZ + d),
];
const angle = (x, y, z) => {
  const X = (x - C[0]) / RX,
    Y = (y - C[1]) / RY,
    Z = (z - C[2]) / RZ;
  return [atan2(X, -Z), atan2(Y, hypot(X, Z))];
};
const cap = (thick, hairline) => {
  const s = moreOf(skull, thick);
  return only(0.02, s, (x, y, z) => {
    const [a, e] = angle(x, y, z);
    return (hairline(abs(a), a) - e) * 0.17;
  });
};
// Strand along the points [az, el, distance] with thickness r0 -> r1, thickest shortly after the start
const strand = (pts, r0, r1, n = 5) => {
  const q = [],
    f = (t) => {
      const s = t * (pts.length - 1),
        i = min(Math.floor(s), pts.length - 2),
        u = s - i,
        k = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
      return P(...pts[i].map((v, j) => mixOf(v, pts[i + 1][j], k)));
    },
    r = (t) => mixOf(r0, r1, t * t) * (0.8 + 0.2 * min(1, t * 4));
  for (let i = 0; i < n; i++) q.push(capPart(...f(i / n), ...f((i + 1) / n), r(i / n), r((i + 1) / n)));
  const c = f(0.5),
    R = hypot(...f(0).map((v, i) => v - f(1)[i])) * 0.75 + r0 + 0.02;
  const core = alongside(0.012, ...q);
  return (x, y, z) => {
    const d = hypot(x - c[0], y - c[1], z - c[2]) - R;
    return d > 0.05 ? d : core(x, y, z);
  };
};
let seed = 7;
const z01 = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  zr = (a, b) => mixOf(a, b, z01());
const manHairline = (a) =>
    mixOf(0.6, -0.12, gentle(0.72, 1.12, a)) - 0.72 * gentle(1.5, 2.2, a) - 0.05 * sin(a * 9) * gentle(0.7, 0.2, a),
  womanHairline = (a) => mixOf(0.62, -0.08, gentle(0.6, 1.25, a)) - 0.75 * gentle(1.5, 2.2, a);
const hairColor = {};
{
  // 0 short: quiff thrown up, short sides
  seed = 11;
  const s = [];
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 6 - r; i++) {
      const a = (i - (5 - r) / 2) * 0.3 + 0.05,
        e = 0.66 + r * 0.25,
        p = P(a, e, -0.004),
        k = 0.088 - 0.012 * r + zr(-0.012, 0.014),
        m = 1 - abs(a) * 0.35;
      s.push(
        alongside(
          0.02,
          capPart(...p, p[0] * 1.03 + 0.006, p[1] + k * 0.62 * m, p[2] - 0.016 + r * 0.01, 0.041, 0.031),
          capPart(
            p[0] * 1.03 + 0.006,
            p[1] + k * 0.62 * m,
            p[2] - 0.016 + r * 0.01,
            p[0] * 1.08 + 0.03 + zr(-0.01, 0.01),
            p[1] + k * 1.12 * m,
            p[2] + 0.012 + r * 0.012,
            0.031,
            0.005,
          ),
        ),
      );
    }
  for (let i = 0; i < 9; i++) {
    const a = PI - 1.45 + i * 0.3625;
    s.push(
      strand(
        [
          [a, 1.15, 0.008],
          [a + 0.08, 0.7, 0.024],
          [a + 0.18, 0.3, 0.03],
        ],
        0.04,
        0.007,
      ),
    );
    s.push(
      strand(
        [
          [a + 0.15, 0.5, 0.004],
          [a + 0.18, 0.05, 0.012],
          [a + 0.22, -0.4, 0.012],
        ],
        0.034,
        0.007,
      ),
    );
  }
  for (const k of [-1, 1])
    for (let i = 0; i < 4; i++)
      s.push(
        strand(
          [
            [k * (1.0 + i * 0.2), 0.95, 0.006],
            [k * (1.08 + i * 0.2), 0.62, 0.016],
            [k * (1.16 + i * 0.2), 0.32, 0.012],
          ],
          0.032,
          0.008,
        ),
      );
  hairColor[0] = alongside(0.012, cap(0.011, manHairline), ...s);
}
{
  // 1 curls: lots of spheres on top
  seed = 23;
  const s = [];
  for (let i = 0; i < 46; i++) {
    const e = zr(0.45, 1.5),
      a = i * 2.399,
      r = zr(0.034, 0.05);
    if (abs(((a + PI) % (2 * PI)) - PI) < 0.9 && e < 0.7) continue;
    s.push(ballBody(...P(a, e, 0.022 + 0.03 * sin(e)), r));
  }
  for (let i = 0; i < 7; i++) s.push(ballBody(...P(-0.75 + i * 0.25, 0.8, 0.026), 0.037));
  hairColor[1] = alongside(0.01, cap(0.013, manHairline), (x, y, z) => {
    let d = 1;
    for (const f of s) {
      const e = f(x, y, z),
        h = max(0.01 - abs(d - e), 0) / 0.01;
      d = min(d, e) - h * h * 0.0025;
    }
    return d;
  });
}
{
  // 2 long: side parting, falls onto the shoulders
  seed = 5;
  const s = [];
  for (let i = 0; i < 6; i++)
    s.push(
      strand(
        [
          [-0.32 + i * 0.05, 1.25, 0.015],
          [0.05 + i * 0.13, 0.9, 0.034],
          [0.55 + i * 0.12, 0.5, 0.038],
          [1.0 + i * 0.08, 0.02, 0.03],
        ],
        0.038,
        0.012,
      ),
    );
  for (let i = 0; i < 4; i++)
    s.push(
      strand(
        [
          [-0.38 - i * 0.05, 1.22, 0.015],
          [-0.62 - i * 0.12, 0.8, 0.03],
          [-0.95 - i * 0.1, 0.35, 0.032],
          [-1.15 - i * 0.05, -0.1, 0.028],
        ],
        0.036,
        0.012,
      ),
    );
  for (let i = 0; i < 15; i++) {
    const a = 1.18 + (i * (2 * PI - 2.36)) / 14,
      [x, , z] = P(a, 0, 0.012),
      l = 1.45 + 0.03 * sin(i * 2.4);
    const p = [
      [x * 0.9, 1.83, (z - C[2]) * 0.9 + C[2]],
      [x * 1.04, 1.7, (z - C[2]) * 1.06 + C[2]],
      [x * 1.02, 1.58, (z - C[2]) * 1.02 + C[2] + 0.004],
      [x * 0.93, l, (z - C[2]) * 0.96 + C[2] + 0.006],
    ];
    s.push(
      alongside(
        0.02,
        capPart(...p[0], ...p[1], 0.03, 0.037),
        capPart(...p[1], ...p[2], 0.037, 0.034),
        capPart(...p[2], ...p[3], 0.034, 0.012),
      ),
    );
  }
  hairColor[2] = alongside(0.01, cap(0.014, womanHairline), ...s);
}
const combed = (target, hairline, d = 0.017) => {
  const z = P(...target, 0);
  return moreOf(cap(d, hairline), (x, y, w) => {
    const vx = x - z[0],
      vy = y - z[1],
      vz = w - z[2],
      n = normalOf(skull, ...z),
      t1 = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [n[2], 0, -n[0]],
      t2 = [n[1] * t1[2] - n[2] * t1[1], n[2] * t1[0] - n[0] * t1[2], n[0] * t1[1] - n[1] * t1[0]],
      a = atan2(vx * t1[0] + vy * t1[1] + vz * t1[2], vx * t2[0] + vy * t2[1] + vz * t2[2]);
    return 0.0042 * (abs(sin(a * 11)) - 0.4) * gentle(0, 0.09, hypot(vx, vy, vz));
  });
};
const pony = (s) => {
  for (let i = 0; i < 6; i++) {
    const a = -0.62 + i * 0.25;
    s.push(
      strand(
        [
          [a * 0.5 + 0.1, 1.15, 0.014],
          [a * 0.8, 0.8, 0.032],
          [a + 0.04 * (i - 2.5), 0.47 + 0.05 * abs(i - 2.5) * 0.5, 0.026],
        ],
        0.036,
        0.009,
      ),
    );
  }
  for (const k of [-1, 1])
    s.push(
      strand(
        [
          [k * 0.9, 0.75, 0.014],
          [k * 1.12, 0.3, 0.02],
          [k * 1.13, -0.28, 0.012],
        ],
        0.022,
        0.006,
      ),
    );
  return s;
};
hairColor[3] = alongside(
  0.01,
  combed([1.75, 0.15], womanHairline),
  combed([-1.75, 0.15], womanHairline),
  ...pony([]),
  mirror(
    alongside(
      0.02,
      ballBody(0.196, 1.78, 0.05, 0.034),
      ellipsoid(0.262, 1.71, 0.058, 0.05, 0.062, 0.05),
      ellipsoid(0.284, 1.615, 0.062, 0.043, 0.07, 0.043),
      ellipsoid(0.278, 1.53, 0.064, 0.02, 0.045, 0.02),
    ),
  ),
);
{
  seed = 31;
  const b = P(PI, 1.05, 0.055),
    s = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    s.push(
      capPart(
        b[0] + cos(a) * 0.05,
        b[1] + 0.012 * sin(a * 2) - 0.02,
        b[2] + sin(a) * 0.05,
        b[0] + cos(a + 1.3) * 0.036,
        b[1] + 0.035,
        b[2] + sin(a + 1.3) * 0.036,
        0.024,
        0.018,
      ),
    );
  } // 4 bun
  hairColor[4] = alongside(
    0.012,
    combed([PI, 1.05], womanHairline),
    ...pony([]),
    alongside(0.012, ballBody(b[0], b[1], b[2], 0.058), ...s),
  );
}
{
  const cloud = (x, y, z) => {
    const n = noiseOf(x * 34, y * 34, z * 34) * 0.55 + noiseOf(x * 62 + 5, y * 62, z * 62) * 0.35;
    return n;
  }; // 5 afro
  hairColor[5] = moreOf(
    alongside(
      0.03,
      cap(0.02, manHairline),
      only(0.05, ellipsoid(0, 1.81, 0.04, 0.255, 0.215, 0.232), (x, y, z) => {
        const [a, e] = angle(x, y, z);
        return (mixOf(0.5, -0.22, gentle(0.75, 1.3, abs(a))) - e) * 0.17;
      }),
    ),
    (x, y, z) => 0.0095 * cloud(x, y, z),
  );
}
{
  seed = 3;
  const s = [];
  for (let i = 0; i < 11; i++) {
    const u = i / 10,
      e = mixOf(0.68, PI - 0.35, u),
      a = e > PI / 2 ? PI : 0,
      el = e > PI / 2 ? PI - e : e,
      h = 0.115 * sin(PI * mixOf(0.24, 0.9, u)) + 0.012;
    for (const k of [-1, 0, 1]) {
      const p = P(a, el, 0.004),
        q = P(a, el, h * (k ? 0.72 : 1)),
        n = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      s.push(
        capPart(p[0] + k * 0.02, p[1], p[2], q[0] + k * 0.011, q[1] + 0.006, q[2] + 0.026 * u - 0.01, 0.024, 0.006),
      );
    }
  } // 6 mohawk
  hairColor[6] = alongside(0.01, cap(0.0075, manHairline), ...s);
}
{
  // 8 ponytail, the braid itself hangs on bones of its own
  hairColor[8] = alongside(
    0.01,
    combed([PI, 0.72], womanHairline),
    ...pony([]),
    ballBody(...P(PI, 0.72, 0.012), 0.036),
  );
}
{
  // 9 wild spikes for the giant: combed back
  seed = 17;
  const s = [];
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 7; i++) {
      const a = (-1.05 + i * 0.35) * (1 + r * 0.12),
        e = 0.72 + r * 0.28;
      if (e > 1.6) continue;
      const p = P(a, min(e, 1.45), 0.008),
        k = 0.072 + 0.03 * z01();
      s.push(capPart(...p, p[0] * 1.12, p[1] + k * 0.55, p[2] + k * 1.25, 0.034, 0.006));
    }
  for (let i = 0; i < 9; i++) {
    const p = P(PI - 1.3 + i * 0.325, 0.02 - 0.34 * (i % 2), 0.004);
    s.push(capPart(...p, p[0] * 1.14, p[1] - 0.05, p[2] * 1.06 + 0.02, 0.036, 0.006));
  }
  hairColor[9] = alongside(0.012, cap(0.013, manHairline), ...s);
}
hairColor.shallow = cap(0.011, manHairline);
for (const [k, f] of Object.entries(hairColor))
  part(
    'hair-' + k,
    f,
    k === '3' ? [-0.36, 1.46, -0.25] : [-0.3, 1.4, -0.27],
    [k === '3' ? 0.36 : 0.3, 2.12, 0.33],
    k === '5' || k === '1' ? 0.0068 : 0.0062,
    { 5: 3200, 1: 4200, shallow: 700, 6: 2400 }[k] || 3600,
    alongside(0.005, f, headA),
  );
{
  // braid along the bones t1 to t3
  const z0 = 0.19,
    y0 = 1.86,
    st = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3,
      x = cos(a),
      z = sin(a);
    st.push(
      alongside(
        0.02,
        capPart(0, y0, z0, x * 0.026, y0 - 0.1, z0 + z * 0.026, 0.02, 0.031),
        capPart(x * 0.026, y0 - 0.1, z0 + z * 0.026, x * 0.024, y0 - 0.27, z0 + z * 0.024, 0.031, 0.026),
        capPart(x * 0.024, y0 - 0.27, z0 + z * 0.024, x * 0.006, y0 - 0.44, z0 + z * 0.006, 0.026, 0.004),
      ),
    );
  }
  part('braid', alongside(0.008, ...st), [-0.1, y0 - 0.48, z0 - 0.1], [0.1, y0 + 0.04, z0 + 0.1], 0.0066, 1300);
  part(
    'hairTie',
    turnBy(ring(0, y0 + 0.004, z0 - 0.004, 0.03, 0.0155), 0, y0, z0, 0.75),
    [-0.07, y0 - 0.05, z0 - 0.08],
    [0.07, y0 + 0.06, z0 + 0.07],
    0.006,
    260,
  );
}
/* ---------- Headwear ---------- */
{
  const tipping = (x, y, z) => y - 1.838 + (z - C[2]) * 0.17;
  for (const k of ['0', '2', '3', '4', '6', '7', '8', '9', '1', '5']) {
    const u =
      k === '7'
        ? moreOf(skull, 0.012)
        : k === '1' || k === '5'
          ? moreOf(skull, 0.034)
          : alongside(0.05, moreOf(skull, 0.024), only(0.03, moreOf(hairColor[k], 0.004), moreOf(skull, 0.036)));
    part(
      'headband-' + k,
      only(
        0.01,
        moreOf(u, (x, y, z) => 0.003 + 0.0035 * cos(clampTo(tipping(x, y, z) / 0.025, -1, 1) * 1.5)),
        (x, y, z) => abs(tipping(x, y, z)) - 0.025,
      ),
      [-0.26, 1.75, -0.27],
      [0.26, 1.93, 0.28],
      0.0058,
      900,
    );
  }
}
const hat = alongside(
  0.012,
  only(0.012, ellipsoid(0, 1.775, 0.02, 0.204, 0.195, 0.214), (x, y, z) => 1.808 - (z - 0.012) * 0.16 - y),
  turnBy(
    only(0.008, ellipsoid(0, 1.815, -0.2, 0.142, 0.032, 0.17), (x, y, z) => max(-(y - 1.822), z + 0.12)),
    0,
    1.82,
    -0.15,
    -0.14,
  ),
  ballBody(0, 1.972, 0.02, 0.013),
);
part('hat', hat, [-0.25, 1.75, -0.42], [0.25, 2.02, 0.27], 0.0066, 1700, alongside(0.01, hat, headA));
const parasol = turnBy(
    only(0.008, ellipsoid(0, 1.822, -0.19, 0.15, 0.036, 0.185), (x, y, z) => max(-(y - 1.828), z + 0.115)),
    0,
    1.82,
    -0.15,
    -0.2,
  ),
  visor = alongside(
    0.01,
    only(0.01, moreOf(skull, 0.028), (x, y, z) => abs(y - 1.835 + (z - C[2]) * 0.12) - 0.024),
    parasol,
  );
part('visor', visor, [-0.25, 1.76, -0.42], [0.25, 1.95, 0.25], 0.0062, 1500, alongside(0.01, visor, headA));
{
  const zig = (x, y, z) => {
    const a = atan2(x, z - 0.01),
      r = hypot(x, z - 0.01),
      t = 1.985 + 0.034 * (1 - abs((((((a * 7) / PI) % 2) + 2) % 2) - 1) * 2),
      R = 0.135 + (y - 1.9) * 0.16;
    return max(abs(r - R) - 0.0085, y - t, 1.892 - y) * 0.75;
  };
  part(
    'crownHat',
    alongside(0.006, moreOf(zig, 0.003), ring(0, 1.897, 0.01, 0.136, 0.01)),
    [-0.19, 1.87, -0.18],
    [0.19, 2.05, 0.2],
    0.0056,
    1500,
  );
}
{
  const chin = moreOf(headB, 0.016),
    beard = only(
      0.012,
      moreOf(chin, (x, y, z) => 0.016 * gentle(1.64, 1.56, y) + 0.004 * sin(x * 150 + 20 * y) * sin(y * 70)),
      (x, y, z) => {
        const a = abs(atan2(x, -(z - C[2]))),
          o = mixOf(1.632, 1.76, gentle(0.5, 1.25, a));
        return max(y - o, (a - 1.55) * 0.15, z - 0.03);
      },
    ),
    mouth = ellipsoid(0, 1.612, -0.2, 0.05, 0.02, 0.09),
    moustache = mirror(
      alongside(
        0.01,
        capPart(0.008, 1.645, -0.176, 0.045, 1.638, -0.166, 0.013, 0.011),
        capPart(0.045, 1.638, -0.166, 0.075, 1.622, -0.148, 0.011, 0.005),
      ),
    );
  const b = alongside(0.008, gone(0.012, beard, mouth), moustache);
  part('beard', b, [-0.24, 1.48, -0.27], [0.24, 1.8, 0.08], 0.0062, 2200, alongside(0.005, b, headB));
}
{
  const glass = 0.052,
    rand = (x, y, z) => {
      const X = abs(x) - 0.072,
        r = hypot(X, (y - 1.712) * 1.02);
      return hypot(r - glass, z + 0.193 - X * X * 3 - 0.18 * max(X, 0)) - 0.0068;
    },
    pier = capPart(-0.022, 1.722, -0.196, 0.022, 1.722, -0.196, 0.006),
    bowFront = mirror(capPart(0.124, 1.724, -0.178, 0.186, 1.722, 0.01, 0.0058));
  part('spectacles', alongside(0.004, rand, pier, bowFront), [-0.21, 1.64, -0.23], [0.21, 1.79, 0.05], 0.0045, 1500);
  const sg = mirror((x, y, z) => {
    const X = x - 0.074,
      Y = y - 1.712,
      r = hypot(max(abs(X) - 0.03, 0), max(abs(Y + X * 0.12) - 0.016, 0)) - 0.024;
    return max(r, abs(z + 0.196 - X * X * 3.2 - 0.22 * max(X, 0)) - 0.006);
  });
  part('lenses', moreOf(sg, 0.003), [-0.16, 1.65, -0.23], [0.16, 1.78, -0.12], 0.005, 700);
  part(
    'temples',
    alongside(
      0.004,
      mirror(capPart(0.118, 1.73, -0.18, 0.186, 1.722, 0.01, 0.0065)),
      capPart(-0.026, 1.726, -0.2, 0.026, 1.726, -0.2, 0.0075),
    ),
    [-0.21, 1.69, -0.23],
    [0.21, 1.76, 0.05],
    0.0045,
    420,
  );
  const sport = (x, y, z) => {
    const a = atan2(x, -(z - 0.01)),
      r = hypot(x * 0.985, z - 0.01),
      o = 1.757 - 0.006 * a * a,
      u = 1.662 + 0.02 * exp(-(a * a) / 0.018) + 0.022 * a * a;
    return max(abs(r - 0.206) - 0.0045, y - o, u - y, abs(a) - 0.98);
  };
  part('sportGlasses', moreOf(sport, 0.0035), [-0.22, 1.64, -0.24], [0.22, 1.79, -0.05], 0.0052, 900);
  part(
    'sportTemples',
    alongside(0.004, mirror(capPart(0.168, 1.742, -0.108, 0.187, 1.73, 0.02, 0.0075, 0.006))),
    [-0.21, 1.7, -0.13],
    [0.21, 1.77, 0.05],
    0.0048,
    260,
  );
}
{
  const bg = only(
    0.006,
    (x, y, z) => hypot(hypot(x, y - 1.735) - 0.222, (z - 0.02) * 0.6) - 0.011,
    (x, y) => 1.72 - y,
  );
  part('headphoneBand', bg, [-0.25, 1.68, -0.05], [0.25, 1.99, 0.09], 0.006, 800);
  part(
    'headphones',
    mirror(
      alongside(
        0.012,
        turnBy(ring(0, 0, 0, 0.034, 0.018), 0, 0, 0, 0, 0, PI / 2) &&
          ((x, y, z) => hypot(hypot(y - 1.695, z - 0.018) - 0.032, x - 0.198) - 0.018),
        ellipsoid(0.214, 1.695, 0.018, 0.022, 0.046, 0.042),
      ),
    ),
    [-0.25, 1.62, -0.06],
    [0.25, 1.77, 0.09],
    0.006,
    900,
  );
}

/* ---------- Compute, simplify, store ----------
   Runs on several cores. With a prefix as argument (node build-meshes.mjs hair-0) only those parts are recomputed. */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
// Every part exists twice: fine and (with ~ after the name) coarse for shadows, reflections and the people around the court
function compute(name, coarse) {
  const t = parts[name],
    rawData = (t.rawData ||= netTouch(t.form, t.lo, t.hi, t.h)),
    goal = Math.round(t.target * (coarse ? 0.2 : 1));
  let I = rawData.I;
  if (I.length > goal * 3) I = MS.simplify(rawData.I, rawData.P, 3, goal * 3, coarse ? 0.08 : 0.02)[0];
  const isNew = new Map(),
    P = [],
    J = new Uint16Array(I.length);
  for (let i = 0; i < I.length; i++) {
    let k = isNew.get(I[i]);
    if (k === undefined) {
      k = P.length / 3;
      isNew.set(I[i], k);
      P.push(rawData.P[I[i] * 3], rawData.P[I[i] * 3 + 1], rawData.P[I[i] * 3 + 2]);
    }
    J[i] = k;
  }
  const n = P.length / 3,
    Q = new Int16Array(n * 3),
    N = new Int8Array(n * 3),
    A = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]],
      m = normalOf(t.form, ...p, 0.0025);
    let v = 0,
      g = 0;
    for (const [d, w] of [
      [0.008, 1],
      [0.02, 0.9],
      [0.045, 0.7],
      [0.09, 0.5],
    ]) {
      v += w * clampTo(t.hull(p[0] + m[0] * d, p[1] + m[1] * d, p[2] + m[2] * d) / d, 0, 1);
      g += w;
    }
    for (let k = 0; k < 3; k++) {
      Q[i * 3 + k] = Math.round(p[k] * 15000);
      N[i * 3 + k] = Math.round(m[k] * 127);
    }
    A[i] = Math.round((255 * v) / g);
  }
  const serve = (v) => v + ((4 - (v % 4)) % 4);
  return {
    name: name + (coarse ? '~' : ''),
    n,
    corners: J.length,
    samplesSeen: Buffer.concat(
      [Q, N, A, J].map((a) => {
        const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
        return Buffer.concat([b, Buffer.alloc(serve(b.length) - b.length)]);
      }),
    ),
  };
}
if (!isMainThread) {
  for (const n of workerData) {
    parentPort.postMessage(compute(n));
    parentPort.postMessage(compute(n, true));
    parts[n].rawData = null;
  }
} else {
  const target = new URL('../../tv/figures/mesh-data.js', import.meta.url),
    done = {},
    t0 = Date.now(),
    goal = Object.keys(parts).filter((n) => !onlyPart || onlyPart.split(',').some((q) => n.startsWith(q)));
  if (onlyPart) {
    const alt = await import(target.href),
      b = Buffer.from(alt.DATA, 'base64'),
      places = Object.values(alt.PARTS)
        .map((t) => t[0])
        .concat(b.length);
    Object.entries(alt.PARTS).forEach(([n, [o, p, e]], i) => {
      done[n] = { n: p, corners: e, samplesSeen: b.subarray(o, places[i + 1]) };
    });
  }
  const cores = Math.min(6, os.cpus().length, goal.length);
  await Promise.all(
    [...Array(cores)].map(
      (_, k) =>
        new Promise((good, bad) => {
          const w = new Worker(new URL(import.meta.url), {
            argv: process.argv.slice(2),
            workerData: goal.filter((_, i) => i % cores === k),
          });
          w.on('message', (m) => {
            done[m.name] = { ...m, samplesSeen: Buffer.from(m.samplesSeen) };
          });
          w.on('error', bad);
          w.on('exit', good);
        }),
    ),
  );
  const out = {},
    buffers = [];
  let venue = 0,
    sum = 0;
  for (const n of Object.keys(parts).flatMap((q) => [q, q + '~'])) {
    const f = done[n];
    if (!f) continue;
    out[n] = [venue, f.n, f.corners];
    buffers.push(f.samplesSeen);
    venue += f.samplesSeen.length;
    sum += f.corners / 3;
  }
  fs.writeFileSync(
    target,
    `// Erzeugt withOthers formen.mjs, nicht fromId Hand aendern. Je Teil: Ort, Punkte, Ecken\nexport const PARTS = ${JSON.stringify(out)};\nexport const DATA = '${Buffer.concat(buffers).toString('base64')}';\n`,
  );
  console.log(
    goal.length,
    'Teile neu,',
    Object.keys(out).length,
    'gesamt,',
    sum,
    'Dreiecke,',
    Math.round(venue / 1024),
    'KB,',
    Date.now() - t0,
    'ms',
  );
}
