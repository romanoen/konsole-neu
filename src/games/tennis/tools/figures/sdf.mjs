// Modelling with distance functions: soft basic shapes that blend into each other like clay, and the mesh made from them.
export const { abs, min, max, sqrt, sin, cos, PI, hypot, atan2, floor, exp } = Math;
export const clampTo = (v, a, b) => (v < a ? a : v > b ? b : v),
  mixOf = (a, b, t) => a + (b - a) * t,
  gentle = (a, b, x) => {
    const t = clampTo((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
export const ballBody = (cx, cy, cz, r) => (x, y, z) => hypot(x - cx, y - cy, z - cz) - r;
export const ellipsoid = (cx, cy, cz, a, b, c) => (x, y, z) => {
  const X = (x - cx) / a,
    Y = (y - cy) / b,
    Z = (z - cz) / c,
    k = sqrt(X * X + Y * Y + Z * Z);
  if (k < 1e-6) return -min(a, b, c);
  const g = sqrt((X * X) / (a * a) + (Y * Y) / (b * b) + (Z * Z) / (c * c));
  return (k * (k - 1)) / g;
};
// Capsule from A to B with two radii
export const capPart = (ax, ay, az, bx, by, bz, r1, r2 = r1) => {
  const ux = bx - ax,
    uy = by - ay,
    uz = bz - az,
    l = ux * ux + uy * uy + uz * uz || 1e-9;
  return (x, y, z) => {
    const px = x - ax,
      py = y - ay,
      pz = z - az,
      h = clampTo((px * ux + py * uy + pz * uz) / l, 0, 1);
    return hypot(px - ux * h, py - uy * h, pz - uz * h) - (r1 + (r2 - r1) * h);
  };
};
export const crate =
  (cx, cy, cz, a, b, c, r = 0.01) =>
  (x, y, z) => {
    const X = abs(x - cx) - a + r,
      Y = abs(y - cy) - b + r,
      Z = abs(z - cz) - c + r;
    return hypot(max(X, 0), max(Y, 0), max(Z, 0)) + min(max(X, Y, Z), 0) - r;
  };
export const ring =
  (cx, cy, cz, R, r, sy = 1, thick = 1) =>
  (x, y, z) =>
    hypot(hypot(x - cx, (z - cz) / sy) - R, (y - cy) / thick) * min(1, thick) - r; // lies flat
export const alongside =
  (k, ...f) =>
  (x, y, z) => {
    let d = f[0](x, y, z);
    for (let i = 1; i < f.length; i++) {
      const e = f[i](x, y, z),
        h = max(k - abs(d - e), 0) / k;
      d = min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
export const gone =
  (k, a, ...f) =>
  (x, y, z) => {
    let d = a(x, y, z);
    for (const g of f) {
      const e = -g(x, y, z),
        h = max(k - abs(d - e), 0) / k;
      d = max(d, e) + h * h * k * 0.25;
    }
    return d;
  };
export const only = (k, a, b) => gone(k, a, (x, y, z) => -b(x, y, z));
export const mirror = (f) => (x, y, z) => f(abs(x), y, z);
export const moreOf = (f, d) => (x, y, z) => f(x, y, z) - (typeof d === 'function' ? d(x, y, z) : d);
export const turnBy = (f, cx, cy, cz, rx = 0, ry = 0, rz = 0) => {
  // f rotates around the point c
  const a = cos(-rx),
    b = sin(-rx),
    c = cos(-ry),
    d = sin(-ry),
    e = cos(-rz),
    g = sin(-rz);
  return (x, y, z) => {
    x -= cx;
    y -= cy;
    z -= cz;
    let t = x * e - y * g;
    y = x * g + y * e;
    x = t;
    t = x * c + z * d;
    z = -x * d + z * c;
    x = t;
    t = y * a - z * b;
    z = y * b + z * a;
    y = t;
    return f(x + cx, y + cy, z + cz);
  };
};
const h3 = (x, y, z) => {
  const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - floor(s);
};
export const noiseOf = (x, y, z) => {
  const i = floor(x),
    j = floor(y),
    k = floor(z);
  let u = x - i,
    v = y - j,
    w = z - k;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const m = (a, b, t) => a + (b - a) * t;
  return (
    m(
      m(m(h3(i, j, k), h3(i + 1, j, k), u), m(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v),
      m(m(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), m(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v),
      w,
    ) *
      2 -
    1
  );
};

export function normalOf(f, x, y, z, e = 0.0015) {
  const a = f(x + e, y - e, z - e),
    b = f(x - e, y - e, z + e),
    c = f(x - e, y + e, z - e),
    d = f(x + e, y + e, z + e);
  let nx = a - b - c + d,
    ny = -a - b + c + d,
    nz = -a + b - c + d;
  const l = hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

// Surface as a mesh (surface nets). lo, hi: box, h: resolution in meters
export function netTouch(f, lo, hi, h) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1),
    [nx, ny, nz] = n,
    F = new Float32Array(nx * ny * nz).fill(1),
    id = (i, j, k) => i + nx * (j + ny * k),
    S = 6,
    r = h * S * 0.9;
  for (let k = 0; k < nz; k += S)
    for (let j = 0; j < ny; j += S)
      for (let i = 0; i < nx; i += S) {
        const d = f(lo[0] + (i + S / 2) * h, lo[1] + (j + S / 2) * h, lo[2] + (k + S / 2) * h),
          distant = abs(d) > r * 1.9;
        for (let c = k; c < min(k + S, nz); c++)
          for (let b = j; b < min(j + S, ny); b++)
            for (let a = i; a < min(i + S, nx); a++)
              F[id(a, b, c)] = distant ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h);
      }
  const V = new Int32Array(nx * ny * nz).fill(-1),
    P = [],
    I = [];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let sx = 0,
          sy = 0,
          sz = 0,
          z = 0;
        const w = (a, b, c) => F[id(i + a, j + b, k + c)];
        const edge = (a, b, c, d, e, g) => {
          const p = w(a, b, c),
            q = w(d, e, g);
          if (p < 0 === q < 0) return;
          const t = p / (p - q);
          sx += a + (d - a) * t;
          sy += b + (e - b) * t;
          sz += c + (g - c) * t;
          z++;
        };
        for (let u = 0; u < 2; u++)
          for (let v = 0; v < 2; v++) {
            edge(0, u, v, 1, u, v);
            edge(u, 0, v, u, 1, v);
            edge(u, v, 0, u, v, 1);
          }
        if (!z) continue;
        V[id(i, j, k)] = P.length / 3;
        P.push(lo[0] + (i + sx / z) * h, lo[1] + (j + sy / z) * h, lo[2] + (k + sz / z) * h);
      }
  const four = (a, b, c, d, around) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (around) I.push(a, c, b, a, d, c);
    else I.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = F[id(i, j, k)] < 0;
        if (s !== F[id(i + 1, j, k)] < 0)
          four(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], !s);
        if (s !== F[id(i, j + 1, k)] < 0)
          four(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], !s);
        if (s !== F[id(i, j, k + 1)] < 0)
          four(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], !s);
      }
  // pull points exactly onto the surface
  for (let q = 0; q < 2; q++)
    for (let i = 0; i < P.length; i += 3) {
      const d = clampTo(f(P[i], P[i + 1], P[i + 2]), -h, h),
        m = normalOf(f, P[i], P[i + 1], P[i + 2]);
      P[i] -= m[0] * d * 0.9;
      P[i + 1] -= m[1] * d * 0.9;
      P[i + 2] -= m[2] * d * 0.9;
    }
  return { P: Float32Array.from(P), I: Uint32Array.from(I) };
}
