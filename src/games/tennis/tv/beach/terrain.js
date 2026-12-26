// Shape and colors of the sand.
import { clamp, lerp, random } from './shapes.js';

/* ---------- Terrain ----------
   The world slopes down slightly towards the outside, like on a small planet. Otherwise the horizon would be above the top edge and there would be no sky. */
export const WIDTH_REACH = 186;
const DROP = 10.5;
export const sinks = (x, z) => {
  const k = Math.max(0, Math.hypot(x, z) - 26) / (WIDTH_REACH - 26);
  return -DROP * k * k;
};
// Distance to the waterline, positive on land. Has to match the shore in the shader.
export const HAZE = 0xbfe6f2;

export function noiseImage() {
  // Red: clouds, green: fine grain, blue: net of light in shallow water. Seamless.
  const n = 256,
    c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d'),
    b = g.createImageData(n, n),
    d = b.data;
  const grid = (k) => {
    const a = Float32Array.from({ length: k * k }, random);
    return (x, y) => {
      const X = x * k,
        Y = y * k,
        i = Math.floor(X),
        j = Math.floor(Y);
      let u = X - i,
        v = Y - j;
      u = u * u * (3 - 2 * u);
      v = v * v * (3 - 2 * v);
      const q = (p, r) => a[(r % k) * k + (p % k)];
      return lerp(lerp(q(i, j), q(i + 1, j), u), lerp(q(i, j + 1), q(i + 1, j + 1), u), v);
    };
  };
  const A = [6, 12, 24, 48].map(grid),
    F = [64, 128].map(grid),
    Z = 9,
    cell = Array.from({ length: Z * Z }, () => [random(), random()]);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n,
        i = (y * n + x) * 4;
      let e = 9,
        f = 9;
      const cx = Math.floor(u * Z),
        cy = Math.floor(v * Z);
      for (let a = -1; a <= 1; a++)
        for (let q = -1; q <= 1; q++) {
          const [px, py] = cell[((cy + a + Z) % Z) * Z + ((cx + q + Z) % Z)],
            w = Math.hypot(cx + q + px - u * Z, cy + a + py - v * Z);
          if (w < e) {
            f = e;
            e = w;
          } else if (w < f) f = w;
        }
      d[i] = 255 * (A[0](u, v) * 0.5 + A[1](u, v) * 0.27 + A[2](u, v) * 0.15 + A[3](u, v) * 0.08);
      d[i + 1] = 255 * (F[0](u, v) * 0.5 + F[1](u, v) * 0.5);
      d[i + 2] = 255 * clamp(1 - (f - e) * 2.4) ** 2;
      d[i + 3] = 255;
    }
  g.putImageData(b, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
