// Modelliert alle Koerperteile der Spielfiguren und legt sie als daten.js ab. Aufruf: node formen.mjs (braucht meshoptimizer).
// Grundstellung: aufrecht, Arme haengen, Blick nach -z. Masse in Metern, passend zu den Knochen in ../figur.js.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { kugel, elli, kap, kiste, ring, dazu, weg, nur, spiegel, mehr, dreh, rausch, normale, netz, klemm, misch, sanft, abs, min, max, sin, cos, PI, hypot, atan2, exp } from './sdf.mjs';
const { MeshoptSimplifier: MS } = await import(process.env.MESHOPT ? pathToFileURL(process.env.MESHOPT).href : 'meshoptimizer'); await MS.ready;

const teile = {}, nurTeil = process.argv[2];
// form: Abstandsfunktion, kasten: [lo, hi], h: Feinheit, ziel: Dreiecke, huelle: was Schatten wirft (Vorgabe: das Teil selbst)
function teil(name, form, lo, hi, h, ziel, huelle = form) { teile[name] = { form, lo, hi, h, ziel, huelle }; }

/* ---------- Koerper: drei Staturen ---------- */
const STATUR = { normal: { sx: 0.2, hx: 0.098, brust: 1, taille: 1, arm: 1, bein: 1 }, zart: { sx: 0.182, hx: 0.092, brust: 0.87, taille: 0.88, arm: 0.86, bein: 0.93 }, riese: { sx: 0.245, hx: 0.112, brust: 1.27, taille: 1.2, arm: 1.32, bein: 1.18 } };
for (const [n, s] of Object.entries(STATUR)) {
  const b = s.brust, t = s.taille, a = s.arm, l = s.bein, frau = n === 'zart';
  // Trikot: breite Schultern, schmale Taille, weicher Saum mit Falten
  const rumpfRoh = dazu(0.07, elli(0, 1.305, 0.004, 0.174 * b, 0.145, 0.114 * b), elli(0, 1.1, 0, 0.149 * t, 0.2, 0.106 * t), kap(-0.15 * b, 1.392, 0.004, 0.15 * b, 1.392, 0.004, 0.06), elli(0, 0.96, 0.004, 0.16 * t, 0.12, 0.12 * t), spiegel(kap(0.03, 1.475, 0.014, 0.135 * b, 1.425, 0.01, 0.052, 0.04)));
  const brust = frau ? spiegel(elli(0.055, 1.3, -0.072, 0.06, 0.05, 0.038)) : spiegel(dreh(elli(0.075 * b, 1.335, -0.072 * b, 0.085 * b, 0.058, 0.036), 0.075 * b, 1.335, -0.072 * b, 0, 0, 0.12));
  const rumpf = dazu(frau ? 0.05 : 0.035, rumpfRoh, brust, spiegel(elli(0.09 * b, 1.32, 0.066 * b, 0.08 * b, 0.09, 0.04)));
  const falten = (x, y, z) => { const w = atan2(x, -z), u = klemm((1.17 - y) / 0.2, 0, 1); return u * 0.0026 * (sin(w * 7 + y * 22) + 0.6 * sin(w * 13 - y * 31)) + 0.003 * sanft(1.24, 1.12, y) * sin(y * 95 + 2.2 * sin(w * 2)) * abs(sin(w)); };
  const trikot = nur(0.012, mehr(rumpf, (x, y, z) => 0.012 + falten(x, y, z) + 0.017 * sanft(1.08, 0.92, y)), (x, y) => max(0.892 - y, y - 1.492));
  const kragen = nur(0.006, ring(0, 1.49, 0.01, 0.07 * misch(1, b, 0.5), 0.0125, 0.92, 1.3), kugel(0, 1.48, 0, 0.3));
  teil('trikot-' + n, trikot, [-0.32, 0.86, -0.24], [0.32, 1.54, 0.24], 0.0062, 2600);
  teil('kragen-' + n, kragen, [-0.13, 1.43, -0.12], [0.13, 1.54, 0.14], 0.0045, 420, dazu(0.01, kragen, trikot));
  // Aermel ueber der runden Schulter
  const sx = s.sx, ar = a < 1 ? 0.94 : a, schulter = dazu(0.03, elli(sx - 0.012, 1.392, 0, 0.074 * ar, 0.078 * ar, 0.076 * ar), kap(sx, 1.36, 0, sx + 0.008, 1.22, 0, 0.066 * ar, 0.071 * ar));
  const aermel = nur(0.008, mehr(schulter, (x, y, z) => 0.003 * sin(y * 80 + x * 40) * sanft(1.35, 1.26, y)), (x, y) => 1.238 - y);
  teil('aermel-' + n, aermel, [sx - 0.14, 1.2, -0.14], [sx + 0.14, 1.5, 0.14], 0.006, 700);
  // Arm: Bizeps, Trizeps, kraeftiger Unterarm
  const arm = dazu(0.03, kap(sx, 1.38, 0, sx, 1.115, 0.002, 0.05 * a, 0.037 * misch(1, a, 0.7)), elli(sx, 1.235, -0.016, 0.043 * a, 0.075, 0.038 * a), elli(sx + 0.004, 1.245, 0.02, 0.041 * a, 0.075, 0.034 * a), kap(sx, 1.115, 0.002, sx, 0.84, 0, 0.037 * misch(1, a, 0.7), 0.027 * misch(1, a, 0.6)), elli(sx + 0.008, 1.045, -0.004, 0.044 * a, 0.075, 0.043 * a));
  teil('arm-' + n, nur(0.01, arm, (x, y) => 0.822 - y), [sx - 0.1, 0.79, -0.1], [sx + 0.1, 1.44, 0.1], 0.0065, 900);
  const wr = 0.033 * misch(1, a, 0.6);
  teil('band-' + n, nur(0.008, mehr(kap(sx, 0.82, 0, sx, 0.96, 0, wr, wr + 0.005), (x, y) => 0.0075 + 0.0012 * sin(y * 420)), (x, y) => abs(y - 0.89) - 0.029), [sx - 0.08, 0.84, -0.08], [sx + 0.08, 0.94, 0.08], 0.0048, 340);
  // Bein: Oberschenkel, Knie, Wade
  const hx = s.hx, bein = dazu(0.045, kap(hx, 0.92, 0, hx, 0.53, -0.004, 0.09 * l, 0.056 * l), elli(hx + 0.006, 0.74, -0.02, 0.078 * l, 0.15, 0.076 * l), elli(hx, 0.505, -0.014, 0.046 * l, 0.05, 0.047 * l), kap(hx, 0.5, 0, hx, 0.1, 0.004, 0.048 * l, 0.037 * l));
  const waden = dazu(0.03, bein, elli(hx + 0.014, 0.365, 0.024, 0.047 * l, 0.095, 0.05 * l), elli(hx - 0.016, 0.35, 0.022, 0.044 * l, 0.09, 0.048 * l));
  teil('bein-' + n, nur(0.012, waden, (x, y) => max(0.17 - y, y - 0.93)), [hx - 0.15, 0.13, -0.15], [hx + 0.15, 0.97, 0.15], 0.0085, 1100);
  const socke = nur(0.008, mehr(waden, (x, y) => 0.0085 + 0.0045 * sanft(0.225, 0.24, y) + 0.001 * sin(y * 520) * sanft(0.225, 0.24, y)), (x, y) => max(0.07 - y, y - 0.272));
  teil('socke-' + n, socke, [hx - 0.1, 0.04, -0.1], [hx + 0.1, 0.3, 0.12], 0.0055, 620);
  // Kurze Hose: Becken und zwei weite Beine
  if (!frau) {
    const hf = (x, y, z) => { const w = atan2(x - hx, -z); return 0.004 * sin(w * 5 + y * 26) * sanft(0.84, 0.7, y); };
    teil('hosenbein-' + n, nur(0.01, mehr(dazu(0.05, kap(hx + 0.004, 0.9, 0, hx + 0.014, 0.62, -0.004, 0.103 * l, 0.108 * l)), hf), (x, y) => max(0.655 - y, y - 0.965)), [hx - 0.17, 0.62, -0.17], [hx + 0.18, 1, 0.17], 0.0078, 900);
    teil('becken-' + n, nur(0.01, dazu(0.06, elli(0, 0.93, 0.004, 0.166 * t, 0.115, 0.122 * t), spiegel(elli(0.066, 0.875, 0.024, 0.085 * l, 0.085, 0.088 * l)), elli(0, 0.82, 0.004, 0.075, 0.06, 0.085)), (x, y) => y - 1.01), [-0.26, 0.74, -0.2], [0.26, 1.04, 0.21], 0.008, 760);
  } else {
    const rad = (y) => misch(0.155, 0.25, Math.pow(klemm((1.0 - y) / 0.29, 0, 1), 0.85)), rock = (x, y, z) => { const w = atan2(x, -z), u = klemm((0.98 - y) / 0.26, 0, 1), f = abs(((w * 9 / PI) % 2 + 2) % 2 - 1), r = hypot(x, z * 1.2); return (r - rad(y) * (1 + 0.115 * u * (f - 0.4))) * 0.72; };
    teil('rock', nur(0.006, weg(0.004, rock, (x, y, z) => max(rock(x, y, z) + 0.011, y - 0.95)), (x, y) => max(0.712 - y, y - 0.985)), [-0.31, 0.69, -0.27], [0.31, 1, 0.27], 0.0056, 3000, dazu(0.01, rock, spiegel(bein)));
    teil('shorty', nur(0.008, mehr(spiegel(bein), 0.007), (x, y) => max(0.69 - y, y - 0.86)), [-0.24, 0.66, -0.16], [0.24, 0.89, 0.16], 0.0095, 700);
  }
}
/* ---------- Schuh: dicke Sohle, Zunge, Fersenkappe ---------- */
{
  const x0 = 0.1, leisten = (x, z) => { const u = klemm((z + 0.2) / 0.29, 0, 1), m = 0.012 * sin(u * PI) * -1; return hypot((x - x0 - m) / misch(0.062, 0.052, sanft(0.35, 1, u)), 0) - 1; };
  const fuss2d = (x, z) => { const a = hypot(x - x0 - 0.004, (z + 0.13)) - 0.066, b = hypot(x - x0, z - 0.035) - 0.053, ux = -0.004, uz = 0.165, h = klemm(((x - x0 - 0.004) * ux + (z + 0.13) * uz) / (ux * ux + uz * uz), 0, 1); return min(a, b, hypot(x - x0 - 0.004 - ux * h, z + 0.13 - uz * h) - misch(0.066, 0.053, h) + 0.006 * sin(h * PI)); };
  const sohle = (x, y, z) => { const hoch = 0.012 * sanft(-0.12, -0.2, z), d = fuss2d(x, z) - 0.006 * sanft(0.06, 0, y), v = abs(y - 0.026 - hoch) - 0.03; return hypot(max(d + 0.012, 0), max(v + 0.012, 0)) + min(max(d + 0.012, v + 0.012), 0) - 0.012; };
  const ober = nur(0.012, dazu(0.035, elli(x0 + 0.003, 0.058, -0.115, 0.058, 0.052, 0.076), elli(x0, 0.07, -0.02, 0.05, 0.062, 0.085), kap(x0, 0.075, 0.03, x0, 0.13, 0.022, 0.048, 0.045)), (x, y, z) => max(0.03 - y, y - 0.147 - 0.03 * z));
  const loch = kap(x0, 0.13, 0.014, x0, 0.22, 0.014, 0.037, 0.04), zunge = dreh(kiste(x0, 0.128, -0.036, 0.024, 0.036, 0.0085, 0.008), x0, 0.128, -0.036, 0.5), schnuer = (x, y, z) => min(...[0, 1, 2, 3].map((i) => kap(x0 - 0.026, 0.1155 + i * 0.0105 - 0.004 * 0, -0.088 + i * 0.0165, x0 + 0.026, 0.1155 + i * 0.0105, -0.088 + i * 0.0165, 0.0052)(x, y, z)));
  const oberteil = dazu(0.004, dazu(0.006, weg(0.008, ober, loch), zunge), schnuer);
  teil('sohle', sohle, [0, -0.01, -0.23], [0.2, 0.08, 0.12], 0.005, 760, min2(sohle, oberteil)); teil('schuh', oberteil, [0.02, 0.02, -0.21], [0.18, 0.2, 0.1], 0.005, 1700, min2(sohle, oberteil));
}
function min2(a, b) { return (x, y, z) => min(a(x, y, z), b(x, y, z)); }
/* ---------- Haende ---------- */
{
  const w = 0.845, x0 = -0.2, f = [];      // freie Hand: locker geoeffnet, Handflaeche zum Koerper
  for (let i = 0; i < 4; i++) { const z = -0.034 + i * 0.0232, l = [0.058, 0.066, 0.062, 0.047][i], y = w - 0.09 - (i === 0 || i === 3 ? -0.006 : 0); f.push(kap(x0, y, z, x0 + 0.008, y - l * 0.55, z * 1.12, 0.0138, 0.0128), kap(x0 + 0.008, y - l * 0.55, z * 1.12, x0 + 0.024, y - l, z * 1.14, 0.0128, 0.0112)); }
  const hand = dazu(0.012, dazu(0.03, elli(x0, w - 0.055, 0.001, 0.025, 0.05, 0.046), kap(x0, w + 0.02, 0, x0, w - 0.03, 0, 0.026, 0.026)), ...f, dazu(0.01, kap(x0 + 0.004, w - 0.035, -0.036, x0 + 0.014, w - 0.07, -0.066, 0.0165, 0.0145), kap(x0 + 0.014, w - 0.07, -0.066, x0 + 0.02, w - 0.096, -0.07, 0.0145, 0.0118)));
  teil('hand', hand, [x0 - 0.06, w - 0.19, -0.11], [x0 + 0.07, w + 0.03, 0.08], 0.0046, 1300);
  const g = []; const bogen = (y, R, r, a0, a1, n = 5, dy = 0) => { for (let i = 0; i < n; i++) { const a = misch(a0, a1, i / n), b = misch(a0, a1, (i + 1) / n), p = (t, u) => [sin(t) * R, y + dy * u, -cos(t) * R]; g.push(kap(...p(a, i / n), ...p(b, (i + 1) / n), r, r * 0.97)); } };
  for (let i = 0; i < 4; i++) bogen(-0.042 + i * 0.0252, 0.03, 0.0142, 1.75, -1.75, 6);      // Finger um den Griff
  g.push(kap(0.024, 0.03, 0.018, 0.018, 0.058, -0.022, 0.0165, 0.0145), kap(0.018, 0.058, -0.022, -0.006, 0.066, -0.036, 0.0145, 0.012));
  const faust = dazu(0.007, dazu(0.03, elli(0.03, -0.004, 0.014, 0.026, 0.053, 0.036), elli(0.012, -0.006, 0.034, 0.03, 0.05, 0.022)), ...g);
  teil('faust', faust, [-0.07, -0.09, -0.07], [0.085, 0.1, 0.08], 0.0046, 1500);
}
/* ---------- Kopf ---------- */
const C = [0, 1.74, 0.012], RX = 0.172, RY = 0.182, RZ = 0.178, schaedel = elli(...C, RX, RY, RZ);
const kopf = (kiefer, hart) => { const f = dazu(0.075, schaedel, elli(0, 1.65, -0.034, 0.122 * kiefer, 0.092, 0.115), elli(0, 1.583 - (hart ? 0.006 : 0), -0.086, 0.048 * kiefer, 0.026, 0.036));
  const w = dazu(0.045, f, spiegel(elli(0.092, 1.662, -0.094, 0.052, 0.044, 0.044)));
  const augen = weg(0.05, w, spiegel(elli(0.07, 1.712, -0.198, 0.036, 0.034, 0.02))), n = dazu(0.02, augen, elli(0, 1.668, -0.183, 0.021 * (hart ? 1.25 : 1), 0.02, 0.026), kap(0, 1.715, -0.168, 0, 1.68, -0.182, 0.009, 0.012));
  const ohr = spiegel(weg(0.008, elli(0.178, 1.692, 0.016, 0.02, 0.044, 0.031), elli(0.198, 1.698, 0.008, 0.012, 0.026, 0.017)));
  return dazu(0.014, n, ohr); };
const kopfA = kopf(1, false), kopfB = kopf(1.16, true), hals = (r) => kap(0, 1.4, 0.014, 0, 1.62, 0.006, r * 1.12, r);
for (const [n, k] of [['kopf-weich', kopfA], ['kopf-kantig', kopfB]]) teil(n, k, [-0.24, 1.5, -0.26], [0.24, 1.96, 0.24], 0.0068, 3400);
teil('hals', hals(0.064), [-0.1, 1.4, -0.1], [0.1, 1.68, 0.12], 0.008, 300, dazu(0.01, hals(0.064), kopfA)); teil('hals-riese', hals(0.088), [-0.13, 1.4, -0.12], [0.13, 1.7, 0.14], 0.009, 320, dazu(0.01, hals(0.088), kopfB));

/* ---------- Haare: dicke geformte Straehnen auf einer Kappe ---------- */
const P = (az, el, d = 0) => [C[0] + sin(az) * cos(el) * (RX + d), C[1] + sin(el) * (RY + d), C[2] - cos(az) * cos(el) * (RZ + d)];
const winkel = (x, y, z) => { const X = (x - C[0]) / RX, Y = (y - C[1]) / RY, Z = (z - C[2]) / RZ; return [atan2(X, -Z), atan2(Y, hypot(X, Z))]; };
const kappe = (dick, ansatz) => { const s = mehr(schaedel, dick); return nur(0.02, s, (x, y, z) => { const [a, e] = winkel(x, y, z); return (ansatz(abs(a), a) - e) * 0.17; }); };
// Straehne entlang der Punkte [az, el, Abstand] mit Dicke r0 -> r1, am dicksten kurz nach dem Anfang
const straehne = (pts, r0, r1, n = 5) => { const q = [], f = (t) => { const s = t * (pts.length - 1), i = min(Math.floor(s), pts.length - 2), u = s - i, k = u * u * (3 - 2 * u) * 0.35 + u * 0.65; return P(...pts[i].map((v, j) => misch(v, pts[i + 1][j], k))); }, r = (t) => misch(r0, r1, t * t) * (0.8 + 0.2 * min(1, t * 4)); for (let i = 0; i < n; i++) q.push(kap(...f(i / n), ...f((i + 1) / n), r(i / n), r((i + 1) / n))); const c = f(0.5), R = hypot(...f(0).map((v, i) => v - f(1)[i])) * 0.75 + r0 + 0.02; const kern = dazu(0.012, ...q); return (x, y, z) => { const d = hypot(x - c[0], y - c[1], z - c[2]) - R; return d > 0.05 ? d : kern(x, y, z); }; };
let saat = 7; const z01 = () => (saat = (saat * 16807) % 2147483647) / 2147483647, zr = (a, b) => misch(a, b, z01());
const mannAnsatz = (a) => misch(0.6, -0.12, sanft(0.72, 1.12, a)) - 0.72 * sanft(1.5, 2.2, a) - 0.05 * sin(a * 9) * sanft(0.7, 0.2, a), frauAnsatz = (a) => misch(0.62, -0.08, sanft(0.6, 1.25, a)) - 0.75 * sanft(1.5, 2.2, a);
const haar = {};
{ // 0 kurz: nach oben geworfene Tolle, kurze Seiten
  saat = 11; const s = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) { const a = (i - (5 - r) / 2) * 0.3 + 0.05, e = 0.66 + r * 0.25, p = P(a, e, -0.004), k = 0.088 - 0.012 * r + zr(-0.012, 0.014), m = 1 - abs(a) * 0.35; s.push(dazu(0.02, kap(...p, p[0] * 1.03 + 0.006, p[1] + k * 0.62 * m, p[2] - 0.016 + r * 0.01, 0.041, 0.031), kap(p[0] * 1.03 + 0.006, p[1] + k * 0.62 * m, p[2] - 0.016 + r * 0.01, p[0] * 1.08 + 0.03 + zr(-0.01, 0.01), p[1] + k * 1.12 * m, p[2] + 0.012 + r * 0.012, 0.031, 0.005))); }
  for (let i = 0; i < 9; i++) { const a = PI - 1.45 + i * 0.3625; s.push(straehne([[a, 1.15, 0.008], [a + 0.08, 0.7, 0.024], [a + 0.18, 0.3, 0.03]], 0.04, 0.007)); s.push(straehne([[a + 0.15, 0.5, 0.004], [a + 0.18, 0.05, 0.012], [a + 0.22, -0.4, 0.012]], 0.034, 0.007)); }
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) s.push(straehne([[k * (1.0 + i * 0.2), 0.95, 0.006], [k * (1.08 + i * 0.2), 0.62, 0.016], [k * (1.16 + i * 0.2), 0.32, 0.012]], 0.032, 0.008));
  haar[0] = dazu(0.012, kappe(0.011, mannAnsatz), ...s); }
{ // 1 Locken: lauter Kugeln oben
  saat = 23; const s = []; for (let i = 0; i < 46; i++) { const e = zr(0.45, 1.5), a = i * 2.399, r = zr(0.034, 0.05); if (abs(((a + PI) % (2 * PI)) - PI) < 0.9 && e < 0.7) continue; s.push(kugel(...P(a, e, 0.022 + 0.03 * sin(e)), r)); } for (let i = 0; i < 7; i++) s.push(kugel(...P(-0.75 + i * 0.25, 0.8, 0.026), 0.037));
  haar[1] = dazu(0.01, kappe(0.013, mannAnsatz), (x, y, z) => { let d = 1; for (const f of s) { const e = f(x, y, z), h = max(0.01 - abs(d - e), 0) / 0.01; d = min(d, e) - h * h * 0.0025; } return d; }); }
{ // 2 lang: Seitenscheitel, faellt bis auf die Schultern
  saat = 5; const s = []; for (let i = 0; i < 6; i++) s.push(straehne([[-0.32 + i * 0.05, 1.25, 0.015], [0.05 + i * 0.13, 0.9, 0.034], [0.55 + i * 0.12, 0.5, 0.038], [1.0 + i * 0.08, 0.02, 0.03]], 0.038, 0.012)); for (let i = 0; i < 4; i++) s.push(straehne([[-0.38 - i * 0.05, 1.22, 0.015], [-0.62 - i * 0.12, 0.8, 0.03], [-0.95 - i * 0.1, 0.35, 0.032], [-1.15 - i * 0.05, -0.1, 0.028]], 0.036, 0.012));
  for (let i = 0; i < 15; i++) { const a = 1.18 + i * (2 * PI - 2.36) / 14, [x, , z] = P(a, 0, 0.012), l = 1.45 + 0.03 * sin(i * 2.4); const p = [[x * 0.9, 1.83, (z - C[2]) * 0.9 + C[2]], [x * 1.04, 1.7, (z - C[2]) * 1.06 + C[2]], [x * 1.02, 1.58, (z - C[2]) * 1.02 + C[2] + 0.004], [x * 0.93, l, (z - C[2]) * 0.96 + C[2] + 0.006]]; s.push(dazu(0.02, kap(...p[0], ...p[1], 0.03, 0.037), kap(...p[1], ...p[2], 0.037, 0.034), kap(...p[2], ...p[3], 0.034, 0.012))); }
  haar[2] = dazu(0.01, kappe(0.014, frauAnsatz), ...s); }
const gekaemmt = (ziel, ansatz, d = 0.017) => { const z = P(...ziel, 0); return mehr(kappe(d, ansatz), (x, y, w) => { const vx = x - z[0], vy = y - z[1], vz = w - z[2], n = normale(schaedel, ...z), t1 = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [n[2], 0, -n[0]], t2 = [n[1] * t1[2] - n[2] * t1[1], n[2] * t1[0] - n[0] * t1[2], n[0] * t1[1] - n[1] * t1[0]], a = atan2(vx * t1[0] + vy * t1[1] + vz * t1[2], vx * t2[0] + vy * t2[1] + vz * t2[2]); return 0.0042 * (abs(sin(a * 11)) - 0.4) * sanft(0, 0.09, hypot(vx, vy, vz)); }); };
const pony = (s) => { for (let i = 0; i < 6; i++) { const a = -0.62 + i * 0.25; s.push(straehne([[a * 0.5 + 0.1, 1.15, 0.014], [a * 0.8, 0.8, 0.032], [a + 0.04 * (i - 2.5), 0.47 + 0.05 * abs(i - 2.5) * 0.5, 0.026]], 0.036, 0.009)); } for (const k of [-1, 1]) s.push(straehne([[k * 0.9, 0.75, 0.014], [k * 1.12, 0.3, 0.02], [k * 1.13, -0.28, 0.012]], 0.022, 0.006)); return s; };
haar[3] = dazu(0.01, gekaemmt([1.75, 0.15], frauAnsatz), gekaemmt([-1.75, 0.15], frauAnsatz), ...pony([]), spiegel(dazu(0.02, kugel(0.196, 1.78, 0.05, 0.034), elli(0.262, 1.71, 0.058, 0.05, 0.062, 0.05), elli(0.284, 1.615, 0.062, 0.043, 0.07, 0.043), elli(0.278, 1.53, 0.064, 0.02, 0.045, 0.02))));
{ saat = 31; const b = P(PI, 1.05, 0.055), s = []; for (let i = 0; i < 7; i++) { const a = i * 0.9; s.push(kap(b[0] + cos(a) * 0.05, b[1] + 0.012 * sin(a * 2) - 0.02, b[2] + sin(a) * 0.05, b[0] + cos(a + 1.3) * 0.036, b[1] + 0.035, b[2] + sin(a + 1.3) * 0.036, 0.024, 0.018)); }      // 4 Dutt
  haar[4] = dazu(0.012, gekaemmt([PI, 1.05], frauAnsatz), ...pony([]), dazu(0.012, kugel(b[0], b[1], b[2], 0.058), ...s)); }
{ const wolke = (x, y, z) => { const n = rausch(x * 34, y * 34, z * 34) * 0.55 + rausch(x * 62 + 5, y * 62, z * 62) * 0.35; return n; };      // 5 Afro
  haar[5] = mehr(dazu(0.03, kappe(0.02, mannAnsatz), nur(0.05, elli(0, 1.81, 0.04, 0.255, 0.215, 0.232), (x, y, z) => { const [a, e] = winkel(x, y, z); return (misch(0.5, -0.22, sanft(0.75, 1.3, abs(a))) - e) * 0.17; })), (x, y, z) => 0.0095 * wolke(x, y, z)); }
{ saat = 3; const s = []; for (let i = 0; i < 11; i++) { const u = i / 10, e = misch(0.68, PI - 0.35, u), a = e > PI / 2 ? PI : 0, el = e > PI / 2 ? PI - e : e, h = 0.115 * sin(PI * misch(0.24, 0.9, u)) + 0.012; for (const k of [-1, 0, 1]) { const p = P(a, el, 0.004), q = P(a, el, h * (k ? 0.72 : 1)), n = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; s.push(kap(p[0] + k * 0.02, p[1], p[2], q[0] + k * 0.011, q[1] + 0.006, q[2] + 0.026 * u - 0.01, 0.024, 0.006)); } }      // 6 Irokese
  haar[6] = dazu(0.01, kappe(0.0075, mannAnsatz), ...s); }
{ // 8 Pferdeschwanz, der Zopf selbst haengt an eigenen Knochen
  haar[8] = dazu(0.01, gekaemmt([PI, 0.72], frauAnsatz), ...pony([]), kugel(...P(PI, 0.72, 0.012), 0.036)); }
{ // 9 wilde Stacheln fuer den Riesen: nach hinten gekaemmt
  saat = 17; const s = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { const a = (-1.05 + i * 0.35) * (1 + r * 0.12), e = 0.72 + r * 0.28; if (e > 1.6) continue; const p = P(a, min(e, 1.45), 0.008), k = 0.072 + 0.03 * z01(); s.push(kap(...p, p[0] * 1.12, p[1] + k * 0.55, p[2] + k * 1.25, 0.034, 0.006)); } for (let i = 0; i < 9; i++) { const p = P(PI - 1.3 + i * 0.325, 0.02 - 0.34 * (i % 2), 0.004); s.push(kap(...p, p[0] * 1.14, p[1] - 0.05, p[2] * 1.06 + 0.02, 0.036, 0.006)); }
  haar[9] = dazu(0.012, kappe(0.013, mannAnsatz), ...s); }
haar.flach = kappe(0.011, mannAnsatz);
for (const [k, f] of Object.entries(haar)) teil('haar-' + k, f, k === '3' ? [-0.36, 1.46, -0.25] : [-0.3, 1.4, -0.27], [k === '3' ? 0.36 : 0.3, 2.12, 0.33], k === '5' || k === '1' ? 0.0068 : 0.0062, { 5: 3200, 1: 4200, flach: 700, 6: 2400 }[k] || 3600, dazu(0.005, f, kopfA));
{ // Zopf entlang der Knochen t1 bis t3
  const z0 = 0.19, y0 = 1.86, st = []; for (let i = 0; i < 6; i++) { const a = i * PI / 3, x = cos(a), z = sin(a); st.push(dazu(0.02, kap(0, y0, z0, x * 0.026, y0 - 0.1, z0 + z * 0.026, 0.02, 0.031), kap(x * 0.026, y0 - 0.1, z0 + z * 0.026, x * 0.024, y0 - 0.27, z0 + z * 0.024, 0.031, 0.026), kap(x * 0.024, y0 - 0.27, z0 + z * 0.024, x * 0.006, y0 - 0.44, z0 + z * 0.006, 0.026, 0.004))); }
  teil('zopf', dazu(0.008, ...st), [-0.1, y0 - 0.48, z0 - 0.1], [0.1, y0 + 0.04, z0 + 0.1], 0.0066, 1300); teil('zopfband', dreh(ring(0, y0 + 0.004, z0 - 0.004, 0.03, 0.0155), 0, y0, z0, 0.75), [-0.07, y0 - 0.05, z0 - 0.08], [0.07, y0 + 0.06, z0 + 0.07], 0.006, 260);
}
/* ---------- Kopfsachen ---------- */
{ const kipp = (x, y, z) => y - 1.838 + (z - C[2]) * 0.17;
  for (const k of ['0', '2', '3', '4', '6', '7', '8', '9', '1', '5']) { const u = k === '7' ? mehr(schaedel, 0.012) : k === '1' || k === '5' ? mehr(schaedel, 0.034) : dazu(0.05, mehr(schaedel, 0.024), nur(0.03, mehr(haar[k], 0.004), mehr(schaedel, 0.036))); teil('stirnband-' + k, nur(0.01, mehr(u, (x, y, z) => 0.003 + 0.0035 * cos(klemm(kipp(x, y, z) / 0.025, -1, 1) * 1.5)), (x, y, z) => abs(kipp(x, y, z)) - 0.025), [-0.26, 1.75, -0.27], [0.26, 1.93, 0.28], 0.0058, 900); } }
const muetze = dazu(0.012, nur(0.012, elli(0, 1.775, 0.02, 0.204, 0.195, 0.214), (x, y, z) => 1.808 - (z - 0.012) * 0.16 - y), dreh(nur(0.008, elli(0, 1.815, -0.2, 0.142, 0.032, 0.17), (x, y, z) => max(-(y - 1.822), z + 0.12)), 0, 1.82, -0.15, -0.14), kugel(0, 1.972, 0.02, 0.013));
teil('muetze', muetze, [-0.25, 1.75, -0.42], [0.25, 2.02, 0.27], 0.0066, 1700, dazu(0.01, muetze, kopfA));
const schirm = dreh(nur(0.008, elli(0, 1.822, -0.19, 0.15, 0.036, 0.185), (x, y, z) => max(-(y - 1.828), z + 0.115)), 0, 1.82, -0.15, -0.2), visier = dazu(0.01, nur(0.01, mehr(schaedel, 0.028), (x, y, z) => abs(y - 1.835 + (z - C[2]) * 0.12) - 0.024), schirm);
teil('visier', visier, [-0.25, 1.76, -0.42], [0.25, 1.95, 0.25], 0.0062, 1500, dazu(0.01, visier, kopfA));
{ const zack = (x, y, z) => { const a = atan2(x, z - 0.01), r = hypot(x, (z - 0.01)), t = 1.985 + 0.034 * (1 - abs(((a * 7 / PI) % 2 + 2) % 2 - 1) * 2), R = 0.135 + (y - 1.9) * 0.16; return max(abs(r - R) - 0.0085, y - t, 1.892 - y) * 0.75; }; teil('krone', dazu(0.006, mehr(zack, 0.003), ring(0, 1.897, 0.01, 0.136, 0.01)), [-0.19, 1.87, -0.18], [0.19, 2.05, 0.2], 0.0056, 1500); }
{ const kinn = mehr(kopfB, 0.016), bart = nur(0.012, mehr(kinn, (x, y, z) => 0.016 * sanft(1.64, 1.56, y) + 0.004 * sin(x * 150 + 20 * y) * sin(y * 70)), (x, y, z) => { const a = abs(atan2(x, -(z - C[2]))), o = misch(1.632, 1.76, sanft(0.5, 1.25, a)); return max(y - o, (a - 1.55) * 0.15, z - 0.03); }), mund = elli(0, 1.612, -0.2, 0.05, 0.02, 0.09), schnauz = spiegel(dazu(0.01, kap(0.008, 1.645, -0.176, 0.045, 1.638, -0.166, 0.013, 0.011), kap(0.045, 1.638, -0.166, 0.075, 1.622, -0.148, 0.011, 0.005)));
  const b = dazu(0.008, weg(0.012, bart, mund), schnauz); teil('bart', b, [-0.24, 1.48, -0.27], [0.24, 1.8, 0.08], 0.0062, 2200, dazu(0.005, b, kopfB)); }
{ const glas = 0.052, rand = (x, y, z) => { const X = abs(x) - 0.072, r = hypot(X, (y - 1.712) * 1.02); return hypot(r - glas, z + 0.193 - X * X * 3 - 0.18 * max(X, 0)) - 0.0068; }, steg = kap(-0.022, 1.722, -0.196, 0.022, 1.722, -0.196, 0.006), bug = spiegel(kap(0.124, 1.724, -0.178, 0.186, 1.722, 0.01, 0.0058));
  teil('brille', dazu(0.004, rand, steg, bug), [-0.21, 1.64, -0.23], [0.21, 1.79, 0.05], 0.0045, 1500);
  const sg = spiegel((x, y, z) => { const X = x - 0.074, Y = y - 1.712, r = hypot(max(abs(X) - 0.03, 0), max(abs(Y + X * 0.12) - 0.016, 0)) - 0.024; return max(r, abs(z + 0.196 - X * X * 3.2 - 0.22 * max(X, 0)) - 0.006); }); teil('glaeser', mehr(sg, 0.003), [-0.16, 1.65, -0.23], [0.16, 1.78, -0.12], 0.005, 700); teil('buegel', dazu(0.004, spiegel(kap(0.118, 1.73, -0.18, 0.186, 1.722, 0.01, 0.0065)), kap(-0.026, 1.726, -0.2, 0.026, 1.726, -0.2, 0.0075)), [-0.21, 1.69, -0.23], [0.21, 1.76, 0.05], 0.0045, 420);
  const sport = (x, y, z) => { const a = atan2(x, -(z - 0.01)), r = hypot(x * 0.985, z - 0.01), o = 1.757 - 0.006 * a * a, u = 1.662 + 0.02 * exp(-(a * a) / 0.018) + 0.022 * a * a; return max(abs(r - 0.206) - 0.0045, y - o, u - y, abs(a) - 0.98); }; teil('sportbrille', mehr(sport, 0.0035), [-0.22, 1.64, -0.24], [0.22, 1.79, -0.05], 0.0052, 900); teil('sportbuegel', dazu(0.004, spiegel(kap(0.168, 1.742, -0.108, 0.187, 1.73, 0.02, 0.0075, 0.006))), [-0.21, 1.7, -0.13], [0.21, 1.77, 0.05], 0.0048, 260); }
{ const bg = nur(0.006, (x, y, z) => hypot(hypot(x, y - 1.735) - 0.222, (z - 0.02) * 0.6) - 0.011, (x, y) => 1.72 - y); teil('hoererbuegel', bg, [-0.25, 1.68, -0.05], [0.25, 1.99, 0.09], 0.006, 800); teil('hoerer', spiegel(dazu(0.012, dreh(ring(0, 0, 0, 0.034, 0.018), 0, 0, 0, 0, 0, PI / 2) && ((x, y, z) => hypot(hypot(y - 1.695, z - 0.018) - 0.032, (x - 0.198)) - 0.018), elli(0.214, 1.695, 0.018, 0.022, 0.046, 0.042))), [-0.25, 1.62, -0.06], [0.25, 1.77, 0.09], 0.006, 900); }

/* ---------- Ausrechnen, vereinfachen, ablegen ----------
   Laeuft auf mehreren Kernen. Mit einem Anfang als Argument (node formen.mjs haar-0) wird nur das neu gerechnet. */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import os from 'node:os';
// Jedes Teil gibt es zweimal: fein und (mit ~ am Namen) grob fuer Schatten, Spiegelungen und die Leute am Platz
function rechne(name, grob) {
  const t = teile[name], roh = t.roh ||= netz(t.form, t.lo, t.hi, t.h), soll = Math.round(t.ziel * (grob ? 0.2 : 1)); let I = roh.I;
  if (I.length > soll * 3) I = MS.simplify(roh.I, roh.P, 3, soll * 3, grob ? 0.08 : 0.02)[0];
  const neu = new Map(), P = [], J = new Uint16Array(I.length); for (let i = 0; i < I.length; i++) { let k = neu.get(I[i]); if (k === undefined) { k = P.length / 3; neu.set(I[i], k); P.push(roh.P[I[i] * 3], roh.P[I[i] * 3 + 1], roh.P[I[i] * 3 + 2]); } J[i] = k; }
  const n = P.length / 3, Q = new Int16Array(n * 3), N = new Int8Array(n * 3), A = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], m = normale(t.form, ...p, 0.0025); let v = 0, g = 0; for (const [d, w] of [[0.008, 1], [0.02, 0.9], [0.045, 0.7], [0.09, 0.5]]) { v += w * klemm(t.huelle(p[0] + m[0] * d, p[1] + m[1] * d, p[2] + m[2] * d) / d, 0, 1); g += w; }
    for (let k = 0; k < 3; k++) { Q[i * 3 + k] = Math.round(p[k] * 15000); N[i * 3 + k] = Math.round(m[k] * 127); } A[i] = Math.round(255 * v / g); }
  const auf = (v) => v + (4 - v % 4) % 4; return { name: name + (grob ? '~' : ''), n, ecken: J.length, daten: Buffer.concat([Q, N, A, J].map((a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); return Buffer.concat([b, Buffer.alloc(auf(b.length) - b.length)]); })) };
}
if (!isMainThread) { for (const n of workerData) { parentPort.postMessage(rechne(n)); parentPort.postMessage(rechne(n, true)); teile[n].roh = null; } }
else {
  const ziel = new URL('./daten.js', import.meta.url), fertig = {}, t0 = Date.now(), soll = Object.keys(teile).filter((n) => !nurTeil || nurTeil.split(',').some((q) => n.startsWith(q)));
  if (nurTeil) { const alt = await import(ziel.href), b = Buffer.from(alt.DATEN, 'base64'), orte = Object.values(alt.TEILE).map((t) => t[0]).concat(b.length); Object.entries(alt.TEILE).forEach(([n, [o, p, e]], i) => { fertig[n] = { n: p, ecken: e, daten: b.subarray(o, orte[i + 1]) }; }); }
  const kerne = Math.min(6, os.cpus().length, soll.length); await Promise.all([...Array(kerne)].map((_, k) => new Promise((gut, schlecht) => { const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: soll.filter((_, i) => i % kerne === k) }); w.on('message', (m) => { fertig[m.name] = { ...m, daten: Buffer.from(m.daten) }; }); w.on('error', schlecht); w.on('exit', gut); })));
  const aus = {}, puffer = []; let ort = 0, summe = 0; for (const n of Object.keys(teile).flatMap((q) => [q, q + '~'])) { const f = fertig[n]; if (!f) continue; aus[n] = [ort, f.n, f.ecken]; puffer.push(f.daten); ort += f.daten.length; summe += f.ecken / 3; }
  fs.writeFileSync(ziel, `// Erzeugt mit formen.mjs, nicht von Hand aendern. Je Teil: Ort, Punkte, Ecken\nexport const TEILE = ${JSON.stringify(aus)};\nexport const DATEN = '${Buffer.concat(puffer).toString('base64')}';\n`);
  console.log(soll.length, 'Teile neu,', Object.keys(aus).length, 'gesamt,', summe, 'Dreiecke,', Math.round(ort / 1024), 'KB,', Date.now() - t0, 'ms');
}
