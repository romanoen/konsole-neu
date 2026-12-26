// Die Spielfiguren: modellierte Teile, zu einem weich verformten Modell pro Figur verschmolzen.
// Ein Zeichenaufruf fuer die Figur, je einer fuer Kontur und Schattenriss.
const THREE = window.THREE;
import { TEILE, DATEN } from './figuren/daten.js';
import { MITTEL, ECKEN } from './figuren/mittel.js';
import { ID, figurenMaterial } from './figuren/material.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Schatten faellt nach links vorne: pro Meter Hoehe so viele Meter zur Seite
export const SUN = { x: -0.36, z: 0.3 };      // Flutlicht steht hoch, die Schatten sind kurz

/* ---------- Knochen: Ursprung in Grundstellung (aufrecht, Arme haengen) ---------- */
const B = { pelvis: 0, chest: 1, head: 2, thighL: 3, thighR: 4, shinL: 5, shinR: 6, footL: 7, footR: 8, upL: 9, upR: 10, foreL: 11, foreR: 12, handL: 13, racket: 14, t1: 15, t2: 16, t3: 17 };
const HIP = 0.95, KNEE = 0.5, ANKLE = 0.085, SH = 1.4, ELB = 1.115, WRI = 0.845, NECK = 1.485, ZOPF = V(0, 1.86, 0.19);
// Staturen: Schulter- und Hueftbreite, Groesse von Haenden und Schuhen
const STATUR = { normal: { sx: 0.2, hx: 0.098, hand: 1.04, fuss: 1 }, zart: { sx: 0.182, hx: 0.092, hand: 0.94, fuss: 0.93 }, riese: { sx: 0.245, hx: 0.112, hand: 1.2, fuss: 1.13 } };
const grund = ({ sx, hx }) => ({
  pelvis: [0, HIP, 0], chest: [0, 1.12, 0], head: [0, NECK, 0], thighL: [-hx, HIP, 0], thighR: [hx, HIP, 0], shinL: [-hx, KNEE, 0], shinR: [hx, KNEE, 0],
  footL: [-hx, ANKLE, 0], footR: [hx, ANKLE, 0], upL: [-sx, SH, 0], upR: [sx, SH, 0], foreL: [-sx, ELB, 0], foreR: [sx, ELB, 0], handL: [-sx, WRI, 0], racket: [0, 0, 0],
  t1: [0, ZOPF.y, ZOPF.z], t2: [0, ZOPF.y - 0.12, ZOPF.z], t3: [0, ZOPF.y - 0.24, ZOPF.z] });
const THIGH = HIP - KNEE, SHIN = KNEE - ANKLE, UPARM = SH - ELB, FORE = ELB - WRI;
export const HEAD_AT = 0.6;     // Abstand Griff bis Mitte der Schlagflaeche

/* ---------- Koerper aus fertigen Teilen zusammensetzen ----------
   Die Teile sind mit figuren/formen.mjs modelliert. Jedes bekommt hier Gewichte fuer die Knochen, Farbe und Art der Oberflaeche. */
let mroh; const ecken2 = () => mroh ||= new Uint16Array(Uint8Array.from(atob(ECKEN), (c) => c.charCodeAt(0)).buffer);
let roh; const datei = () => roh ||= Uint8Array.from(atob(DATEN), (c) => c.charCodeAt(0)).buffer;
class Koerper {
  constructor(grob) { this.grob = grob ? '~' : ''; this.pos = []; this.nor = []; this.col = []; this.form = []; this.art = []; this.si = []; this.sw = []; this.idx = []; this.idx2 = []; }      // idx2: dieselben Punkte mit weniger Dreiecken, siehe figuren/mittel.mjs
  punkt(p, n, c, f, id, ao, w) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r, c.g, c.b); this.form.push(f.x, f.y, f.z); this.art.push(id, ao);
    const e = Object.entries(w).filter((x) => x[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = e.reduce((s, x) => s + x[1], 0);
    for (let i = 0; i < 4; i++) { this.si.push(e[i] ? B[e[i][0]] : 0); this.sw.push(e[i] ? e[i][1] / sum : 0); }
  }
  // Fertiges Teil. seite -1 spiegelt nach links, x schiebt zur Seite, mass vergroessert um den Punkt um.
  teil(name, id, farbe, gewicht, { seite = 1, x = 0, mass = 1, um = [0, 0, 0] } = {}) {
    const [ort, n, ecken] = TEILE[name + this.grob], b = datei(), auf = (v) => v + (4 - v % 4) % 4, o1 = auf(ort + n * 6), o2 = auf(o1 + n * 3), o3 = auf(o2 + n), P = new Int16Array(b, ort, n * 3), N = new Int8Array(b, o1, n * 3), A = new Uint8Array(b, o2, n), J = new Uint16Array(b, o3, ecken);
    const base = this.pos.length / 3, c = new THREE.Color(farbe ?? 0xffffff), p = V(), m = V(), f = V();
    for (let i = 0; i < n; i++) { f.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).divideScalar(15000); m.set(N[i * 3] * seite, N[i * 3 + 1], N[i * 3 + 2]).normalize(); p.set(((f.x - um[0]) * mass + um[0] + x) * seite, (f.y - um[1]) * mass + um[1], (f.z - um[2]) * mass + um[2]); this.punkt(p, m, c, f, id, A[i] / 255, typeof gewicht === 'function' ? gewicht(p) : { [gewicht]: 1 }); }
    for (let i = 0; i < ecken; i += 3) this.idx.push(J[i] + base, J[i + (seite < 0 ? 2 : 1)] + base, J[i + (seite < 0 ? 1 : 2)] + base);
    const [ab, zahl] = this.grob ? [0, 0] : MITTEL[name], M = zahl && ecken2(); for (let i = ab; i < ab + zahl; i += 3) this.idx2.push(M[i] + base, M[i + (seite < 0 ? 2 : 1)] + base, M[i + (seite < 0 ? 1 : 2)] + base);
  }
  geo(g, c, w, m, id = ID.rahmen) {      // fertige three.js-Form uebernehmen
    const p = g.attributes.position, n = g.attributes.normal, base = this.pos.length / 3, n3 = new THREE.Matrix3().getNormalMatrix(m), col = new THREE.Color(c);
    for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i).applyMatrix4(m); this.punkt(v, V().fromBufferAttribute(n, i).applyMatrix3(n3).normalize(), col, v, id, 1, { [w]: 1 }); }
    for (let i = 0; i < g.index.count; i++) { this.idx.push(g.index.getX(i) + base); this.idx2.push(g.index.getX(i) + base); }
  }
  fertig() {
    const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    f('position', this.pos, 3); f('normal', this.nor, 3); f('color', this.col, 3); f('form', this.form, 3); f('art', this.art, 2); f('skinWeight', this.sw, 4);
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.si, 4)); g.setIndex(this.idx);
    if (!this.grob) { const m = g.mittel = new THREE.BufferGeometry(); for (const n in g.attributes) m.setAttribute(n, g.attributes[n]); m.setIndex(this.idx2); }
    return g;
  }
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
const HC = V(0, 1.74, 0.012);       // Kopfmitte

// grob: wenige Ecken, ohne Schlaeger, falls o.ohne
function buildBody(o, grob = false) {
  const b = new Koerper(grob), st = o.statur, M = STATUR[st], S = o.skin, dunkel = 0x161a24;
  const two = (a, c, y0, y1, y) => { const k = smooth(y0, y1, y); return { [a]: 1 - k, [c]: k }; };
  for (const seite of [-1, 1]) {
    const s = seite < 0 ? 'L' : 'R', an = { seite };
    const bein = (v) => v.y > HIP - 0.12 ? { pelvis: smooth(HIP - 0.12, HIP + 0.03, v.y) * 0.9, ['thigh' + s]: 1 } : two('shin' + s, 'thigh' + s, KNEE - 0.085, KNEE + 0.085, v.y);
    const arm = (v) => v.y > SH - 0.06 ? { chest: smooth(SH - 0.05, SH + 0.07, v.y) * 0.9, ['up' + s]: 1 } : two('fore' + s, 'up' + s, ELB - 0.055, ELB + 0.055, v.y);
    b.teil('bein-' + st, ID.haut, S, bein, an); b.teil('socke-' + st, ID.socke, 0xffffff, 'shin' + s, an);
    const schuh = { seite, x: M.hx - 0.1, mass: M.fuss, um: [0.1, 0, 0] }; b.teil('schuh', ID.schuh, o.shoe, 'foot' + s, schuh); b.teil('sohle', ID.sohle, 0xffffff, 'foot' + s, schuh);
    b.teil('arm-' + st, ID.haut, S, arm, an); b.teil('aermel-' + st, ID.aermel, o.shirt, arm, an); b.teil('band-' + st, ID.stoff, o.band, 'fore' + s, an);
    if (st !== 'zart') b.teil('hosenbein-' + st, ID.hose, o.bottom, bein, an);
  }
  const rumpf = (v) => two('pelvis', 'chest', 1.0, 1.2, v.y);
  b.teil('trikot-' + st, ID.trikot, o.shirt, rumpf); b.teil('kragen-' + st, ID.kragen, o.zwei, 'chest');
  if (st === 'zart') b.teil('shorty', ID.stoff, o.bottom, (v) => ({ pelvis: smooth(HIP - 0.14, HIP + 0.03, v.y) * 0.9, [v.x < 0 ? 'thighL' : 'thighR']: 1 }));
  if (st === 'zart') b.teil('rock', ID.rock, o.bottom, (v) => { const k = 1 - smooth(0.74, 0.95, v.y), q = clamp(v.x / 0.12, -1, 1); return { pelvis: 1 - 0.72 * k, thighL: 0.72 * k * (0.5 - q * 0.5), thighR: 0.72 * k * (0.5 + q * 0.5) }; });
  else b.teil('becken-' + st, ID.hose, o.bottom, 'pelvis');
  b.teil(st === 'riese' ? 'hals-riese' : 'hals', ID.haut, S, (v) => two('chest', 'head', 1.45, 1.57, v.y)); b.teil(o.kantig ? 'kopf-kantig' : 'kopf-weich', ID.kopf, S, 'head');
  // Haare und was auf dem Kopf sitzt
  const x = o.extra, f = x === 'muetze' && o.frisur !== 7 ? 'flach' : o.frisur;      // unter der Muetze liegt alles flach an
  if (f !== 7) b.teil('haar-' + f, ID.haar, o.hair, f === 2 || f === 3 ? (v) => { const k = 0.65 * smooth(1.6, 1.46, v.y); return { head: 1 - k, chest: k }; } : 'head');
  if (o.frisur === 8) { const y = ZOPF.y; b.teil('zopf', ID.haar, o.hair, (v) => (v.y > y - 0.1 ? { t1: 1, t2: smooth(y - 0.05, y - 0.13, v.y) } : { t2: smooth(y - 0.27, y - 0.17, v.y), t3: smooth(y - 0.17, y - 0.29, v.y), t1: smooth(y - 0.17, y - 0.05, v.y) })); b.teil('zopfband', ID.stoff, o.accent, 'head'); }
  if (x === 'stirnband') b.teil('stirnband-' + o.frisur, ID.stoff, o.head, 'head');
  if (x === 'muetze') b.teil('muetze', ID.stoff, o.head, 'head'); if (x === 'visier') b.teil('visier', ID.stoff, o.head, 'head'); if (x === 'krone') b.teil('krone', ID.gold, 0xffc93a, 'head');
  if (x === 'brille') b.teil('brille', ID.kunststoff, dunkel, 'head'); if (x === 'sonnenbrille') { b.teil('glaeser', ID.glas, 0x10131c, 'head'); b.teil('buegel', ID.kunststoff, dunkel, 'head'); }
  if (o.sportbrille) { b.teil('sportbrille', ID.glas, 0x10131c, 'head'); b.teil('sportbuegel', ID.kunststoff, 0xf4f7fc, 'head'); }
  if (x === 'hoerer') { b.teil('hoererbuegel', ID.kunststoff, dunkel, 'head'); b.teil('hoerer', ID.kunststoff, o.accent, 'head'); }
  if (o.bart) b.teil('bart', ID.haar, o.hair, 'head');
  // Haende: links offen, rechts als Faust um den Griff
  b.teil('hand', ID.haut, S, 'handL', { x: 0.2 - M.sx, mass: M.hand, um: [-0.2, WRI, 0] });
  if (o.ohne) { b.teil('hand', ID.haut, S, 'racket', { seite: -1, x: 0.2 - M.sx, mass: M.hand, um: [-0.2, WRI, 0] }); return b.fertig(); }
  b.teil('faust', ID.haut, S, 'racket', { mass: M.hand });
  // Schlaeger: Rahmen in zwei Farben, Hals, Griffband
  const k1 = grob ? 5 : 10, k2 = grob ? 18 : 46, oval = at(0, HEAD_AT, 0, 0, 0, 0, 1, 1.24, 1.25);
  b.geo(new THREE.TorusGeometry(0.15, 0.0135, k1, k2), o.racket, 'racket', oval); if (!grob) b.geo(new THREE.TorusGeometry(0.1395, 0.0065, 6, 46), dunkel, 'racket', oval); if (!grob) for (const k of [0.55, 2.0]) b.geo(new THREE.TorusGeometry(0.15, 0.0146, 10, 10, 0.6), 0xffffff, 'racket', at(0, HEAD_AT, 0, 0, 0, k, 1, 1.24, 1.25));
  b.geo(new THREE.CylinderGeometry(0.0175, 0.0195, 0.23, 14), o.grip, 'racket', at(0, 0.03, 0), ID.griff); b.geo(new THREE.CylinderGeometry(0.0235, 0.0235, 0.016, 14), dunkel, 'racket', at(0, -0.09, 0)); b.geo(new THREE.CylinderGeometry(0.0125, 0.0155, 0.12, 12), dunkel, 'racket', at(0, 0.19, 0));
  for (const k of [-1, 1]) b.geo(new THREE.CylinderGeometry(0.0108, 0.0128, 0.215, 10), o.racket, 'racket', at(k * 0.041, 0.335, 0, 0, 0, -k * 0.38));
  return b.fertig();
}

/* ---------- Haltungen des Schlaegers ---------- */
const _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V();
function racketQ(dir, normal, out) {
  _c.copy(normal).addScaledVector(dir, -normal.dot(dir)).normalize();
  _m.makeBasis(_a.crossVectors(dir, _c), dir, _c); return out.setFromRotationMatrix(_m);
}
function stroke(theta, phi, side) {
  const t = theta * Math.PI / 180, f = phi * Math.PI / 180;
  return racketQ(V(side * Math.sin(t) * Math.cos(f), Math.sin(f), -Math.cos(t) * Math.cos(f)), V(-side * Math.cos(t), 0, -Math.sin(t)), new THREE.Quaternion());
}
function overhead(alpha) { const a = alpha * Math.PI / 180; return racketQ(V(0.12, Math.cos(a), -Math.sin(a)).normalize(), V(0, -Math.sin(a), -Math.cos(a)), new THREE.Quaternion()); }
// Die Bahn des Schlaegers rund um den Treffer (Zeit 0): hoch ausholen, fallen lassen, treffen, lang nach vorne, ueber die Schulter, zurueck
const BAHN = {}, folge = (L) => { for (let i = 1; i < L.length; i++) if (L[i][1].dot(L[i - 1][1]) < 0) L[i][1].set(-L[i][1].x, -L[i][1].y, -L[i][1].z, -L[i][1].w); return L; };
const BEREIT = stroke(-14, 26, 1);
for (const s of [1, -1]) BAHN[s] = folge([[-0.66, BEREIT.clone()], [-0.4, stroke(96, 52, s)], [-0.17, stroke(142, 6, s)], [0, stroke(82, 2, s)], [0.08, stroke(30, 12, s)], [0.2, stroke(-52, 40, s)], [0.36, stroke(-84, 54, s)], [0.52, stroke(-70, 50, s)], [0.86, BEREIT.clone()]]);
BAHN.high = folge([[-0.66, BEREIT.clone()], [-0.36, overhead(-40)], [-0.14, overhead(-88)], [0, overhead(8)], [0.1, overhead(80)], [0.24, overhead(142)], [0.4, overhead(150)], [0.8, BEREIT.clone()]]);
// Aufschlag: Schlaeger haengt vorne, pendelt neben dem Bein zurueck, steigt hinter den Kopf, faellt in den Ruecken und schnellt hoch zum Ball. Ausschwung zur linken Huefte.
const AUFQ = stroke(20, -20, 1);
BAHN.auf = folge([[-1.1, AUFQ.clone()], [-0.88, stroke(50, -52, 1)], [-0.64, stroke(118, -24, 1)], [-0.43, overhead(-24)], [-0.21, overhead(-122)], [-0.09, overhead(-78)], [0, overhead(8)], [0.08, overhead(66)], [0.18, overhead(122)], [0.32, stroke(-58, -52, 1)], [0.52, stroke(-62, -26, 1)], [0.9, BEREIT.clone()]]);
// Dazu die Hand, gemessen von der Schulter
const HAND = [[-1.1, 0.02, -0.32, -0.36], [-0.88, 0.16, -0.46, -0.12], [-0.64, 0.33, -0.3, 0.14], [-0.43, 0.35, 0.05, 0.15], [-0.21, 0.22, 0.22, 0.14], [-0.09, 0.16, 0.36, 0.02], [0, 0.06, 0.48, -0.16], [0.08, 0, 0.36, -0.34], [0.18, -0.14, 0, -0.46], [0.32, -0.34, -0.32, -0.24], [0.52, -0.28, -0.36, -0.28], [0.9, 0, -0.2, -0.42]];
function handweg(t, out) {
  const n = HAND.length - 1; t = clamp(t, HAND[0][0], HAND[n][0]); let i = 0; while (i < n - 1 && t > HAND[i + 1][0]) i++;
  const a = HAND[i], b = HAND[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u, vor = HAND[i - 1], nach = HAND[i + 2], w = (k) => (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * (vor ? (b[k] - vor[k]) / (b[0] - vor[0]) * h : 0) + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * (nach ? (nach[k] - a[k]) / (nach[0] - a[0]) * h : 0);
  return out.set(w(1), w(2), w(3));
}
// Weiche Kurve durch alle Haltungen, ohne Ecken im Tempo
function bahn(L, t, out) {
  if (t <= L[0][0]) return out.copy(L[0][1]); const n = L.length - 1; if (t >= L[n][0]) return out.copy(L[n][1]);
  let i = 0; while (t > L[i + 1][0]) i++;
  const [t0, a] = L[i], [t1, b] = L[i + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u, vor = L[i - 1], nach = L[i + 2];
  for (const k of ['x', 'y', 'z', 'w']) {
    const m0 = vor ? (b[k] - vor[1][k]) / (t1 - vor[0]) * h : 0, m1 = nach ? (nach[1][k] - a[k]) / (nach[0] - t0) * h : 0;
    out['_' + k] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1;
  }
  return out.normalize();
}
const HOCH = stroke(25, 82, 1), FAUST = stroke(35, 62, 1), HAENGT = stroke(30, -66, 1);

const ease = (x) => x * x * (3 - 2 * x);
const qI = new THREE.Quaternion(), qT = new THREE.Quaternion(), qY = new THREE.Quaternion(), qP = new THREE.Quaternion();
// Zwei Knochen von a nach b, Knick Richtung pole. Liefert Knick und Scharnierachse.
function bend(a, b, l1, l2, pole, mid, hinge, back) {
  _a.copy(b).sub(a); let d = _a.length(); _a.divideScalar(d || 1);
  if (d > (l1 + l2) * 0.996) { d = (l1 + l2) * 0.996; b.copy(a).addScaledVector(_a, d); }
  d = Math.max(d, 0.14);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize();
  if (back) hinge.crossVectors(_b, _a); else hinge.crossVectors(_a, _b);
  mid.copy(a).addScaledVector(_a, x).addScaledVector(_b, h);
}

let shadowRef = 1;

export class Athlete {
  constructor(scene, opts) {
    this.g = new THREE.Group(); this.g.rotation.y = opts.facing; scene.add(this.g);
    this.flip = opts.facing ? -1 : 1; this.tailOn = opts.frisur === 8; this.m = STATUR[opts.statur];
    this.gesicht = { blick: { value: new THREE.Vector4(0, 0, 0, 0) }, miene: { value: new THREE.Vector4(0, 0.5, 0, 0) } }; this.zwinkert = 1 + Math.random() * 3; this.ruhe = opts.ruhe || [0, 0.45, 0, 0];      // ruhe: Miene, wenn nichts los ist
    const BIND = grund(this.m), geo = buildBody(opts), names = Object.keys(B);
    this.bones = names.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
    const skel = new THREE.Skeleton(this.bones, names.map((n) => new THREE.Matrix4().makeTranslation(...BIND[n].map((v) => -v))));
    const klein = buildBody(opts, true), make = (mat, order = 0, geo2 = geo) => { const m = new THREE.SkinnedMesh(geo2, mat); m.bind(skel, new THREE.Matrix4()); m.bindMode = 'detached'; m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
    this.mesh = make(figurenMaterial(opts, this.gesicht));
    this.spiegel = make(this.mesh.material, -5, klein); this.spiegel.scale.y = -1; this.spiegel.layers.set(1);      // steht kopf unter dem glaenzenden Boden
    // Kontur: die Rueckseiten, ein Stueck nach aussen geschoben
    this.edge = { value: 0.01 };
    const ink = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
    ink.onBeforeCompile = (s) => {
      s.uniforms.edge = this.edge;
      s.vertexShader = 'uniform float edge;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal) * edge;');
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight * 0.13 + vec3(0.012, 0.010, 0.022);\n #include <opaque_fragment>');
    };
    ink.customProgramCacheKey = () => 'ink';
    this.ink = make(ink);
    // Schattenriss: dieselbe Figur, flach auf den Boden gedrueckt
    const sh = new THREE.MeshBasicMaterial({ color: 0x040c2c, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: shadowRef++, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    sh.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `vec4 wp = modelMatrix * vec4(transformed, 1.0);
        wp.xyz = vec3(wp.x + wp.y * ${SUN.x.toFixed(3)}, 0.018, wp.z + wp.y * ${SUN.z.toFixed(3)});
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    };
    sh.customProgramCacheKey = () => 'schatten';
    this.shadow = make(sh, 2, klein);
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2.6; for (let i = 0; i <= 13; i++) { const p = i * 10; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 128); g.moveTo(0, p); g.lineTo(128, p); g.stroke(); }
    const st = new THREE.CanvasTexture(c); st.anisotropy = 4;
    this.strings = new THREE.Mesh(new THREE.CircleGeometry(0.142, 28).applyMatrix4(at(0, HEAD_AT, 0, 0, 0, 0, 1, 1.24, 1)), new THREE.MeshBasicMaterial({ map: st, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    this.strings.matrixAutoUpdate = false; this.strings.frustumCulled = false; scene.add(this.strings);
    Object.assign(this, { side: 1, act: null, vx: 0, vz: 0, phase: 0, lean: 0, twist: 0, crouch: 0, next: null, last: -9, high: false, liveQ: null, liveK: 0, hol: 0, durch: 0, stand: 0, wirft: 0, folgt: 1, palm: V(), unterarm: V(0, 0, -1) });
    this.rq = BEREIT.clone(); this.fed = {}; this.gang = Math.random(); this.w = { dive: 0, leap: 0, satz: 0, sprung: 0, tief: 0, slide: 0, unten: 0 }; this.hand = V(0.3, 1.1, -0.3); this.tip = V(); this.root = V(); this.dir = V(0, 1, 0);
    this.tail = [0, 1, 2, 3].map(() => ({ p: V(0, 1.6, 0), o: V(0, 1.6, 0) }));
  }
  set(name, o, x, y, z) { const m = this.bones[B[name]].matrixWorld; m.makeBasis(x, y, z).setPosition(o); m.premultiply(this.g.matrixWorld); }
  setQ(name, o, q) { const m = this.bones[B[name]].matrixWorld; m.makeRotationFromQuaternion(q).setPosition(o); m.premultiply(this.g.matrixWorld); }
  limb(name, a, b, hinge) { const y = V().copy(a).sub(b).normalize(), z = V().crossVectors(hinge, y).normalize(); this.set(name, a, V().crossVectors(y, z), y, z); }

  // Feder: zieht einen Wert zum Ziel, mit Schwung. w: wie schnell, z unter 1: schwingt etwas ueber.
  zieh(name, ziel, w, z = 1, dt = this.dt) {
    const f = this.fed[name] ||= [ziel, 0]; for (let t = dt; t > 1e-5; t -= 0.01) { const h = Math.min(t, 0.01); f[1] += ((ziel - f[0]) * w * w - 2 * z * w * f[1]) * h; f[0] += f[1] * h; } return f[0];
  }
  animate(dt, { lean, run, kind, e, T, ball, near, laune = null, dient = null, zu = 1, flach = 0, flug = 0, gelandet = false, seitLand = 9, duckt = 0, liegt = 0, wach = false }) {
    this.dt = Math.min(dt, 0.05); const f = this.flip, weich = (k) => 1 - Math.exp(-dt * k), auf = kind === 'serve';
    // Aufschlag: Ausholstellung mit gebeugten Knien, durchstrecken, ausschwingen. e ist die Zeit bis zum Treffer.
    const stell = auf ? smooth(-0.95, -0.45, e) * (1 - smooth(-0.22, -0.02, e)) : 0, aus = auf ? smooth(-0.04, 0.12, e) * (1 - smooth(0.32, 0.62, e)) : 0;
    const jub = laune?.art === 'jubel' ? laune.k : 0, frust = laune?.art === 'frust' ? laune.k : 0, pump = jub ? Math.max(0, Math.sin(laune.t * 9)) : 0;
    // Seitlich an der Linie: linke Schulter zum Netz. trifft: ganz gestreckt am Ball
    this.stand = lerp(this.stand, dient || (auf && e < -0.12) ? 1 : 0, weich(dient ? 7 : 12)); this.wirft = lerp(this.wirft, auf ? 1 - smooth(0.5, 0.75, e) : 0, weich(auf ? 14 : 9));
    const stand = this.stand, wirft = this.wirft, trifft = auf ? Math.exp(-((e / 0.1) ** 2)) : 0;
    this.g.updateMatrixWorld();
    // Jede Haltung blendet weich aus, auch wenn schon die naechste kommt. So gibt es keine Spruenge zwischen den Posen.
    const w = this.w; for (const k of ['dive', 'leap', 'satz', 'sprung', 'tief', 'slide']) { const ziel = kind === k ? e : 0; w[k] = ziel > w[k] ? lerp(w[k], ziel, weich(38)) : lerp(w[k], ziel, weich(13)); if (w[k] < 0.002) w[k] = 0; }
    if (kind && !auf) { this.zuS = zu; this.flachS = flach; } w.unten = lerp(w.unten, gelandet || !kind ? 1 : 0, weich(gelandet || !kind ? 20 : 60));
    const { dive, leap, satz, sprung, tief, slide } = w, unten = w.unten, luft = 1 - unten, zl = (this.zuS || 1) * f, fl = this.flachS || 0, pose = Math.max(dive, leap, satz, sprung, tief, slide, stell, aus);

    /* Laufen: Der Schritt kommt aus dem echten Tempo. Der stehende Fuss bleibt am Boden, der andere schwingt durch. */
    const vx = f * (this.gx ?? this.vx), vz = f * (this.gz ?? this.vz), speed = Math.hypot(vx, vz), mx = vx / (speed || 1), mz = vz / (speed || 1);
    const geht = smooth(0.15, 0.7, speed) * (1 - Math.max(jub, frust) * 0.8), renn = smooth(2, 4.8, speed) * geht, quer = Math.abs(mx) * (1 - renn) * geht;
    // Zur Seite geht es langsam in kurzen, schnellen Schritten, bei denen sich die Beine nicht kreuzen
    const steht = lerp(0.62, 0.36, renn), lang = lerp(lerp(0.95, 2.7, smooth(1, 8.5, speed)), 0.46 / steht, quer), takte = clamp(speed / lang, 1.5, 4.4), weit = Math.min(speed * steht / takte, 0.92);
    this.gang = (this.gang + dt * takte * (geht > 0.02 ? 1 : 0)) % 1; const g2 = this.gang * 2 * Math.PI, schritt = Math.sin(g2) * geht;
    // Er legt sich in die Kurve: gegen die Beschleunigung, nicht nur gegen das Tempo
    const ax = this.dt ? (vx - (this.vxA ?? vx)) / this.dt : 0, az = this.dt ? (vz - (this.vzA ?? vz)) / this.dt : 0; if (this.dt) { this.vxA = vx; this.vzA = vz; }
    const kx = this.zieh('ax', clamp(ax, -45, 45), 16), kz = this.zieh('az', clamp(az, -45, 45), 16);
    this.lean = this.zieh('lean', lean * f - clamp(kx * 0.0085, -0.26, 0.26) * (1 - pose), 17, 0.72);

    // Bereit: federt auf den Fussballen und wippt von einem Bein aufs andere
    const wippt = this.zieh('wippt', wach && !kind ? (1 - geht) * (1 - this.hol) * (1 - stand) : 0, 11), takt = T * 5.6 + f, wipp = (0.5 - 0.5 * Math.cos(takt * 2)) * wippt, wiege = Math.sin(takt) * wippt, federt = Math.exp(-seitLand / 0.1) * (seitLand >= 0 ? 1 : 0);
    // Knie wie Federn: gehen bei der Landung in die Tiefe und schwingen leicht nach. Vor dem Absprung duckt er sich.
    const soll = 0.09 + 0.05 * geht + 0.05 * renn + 0.08 * quer + 0.19 * stell + 0.05 * stand + (dient?.druck || 0) * 0.09 - 0.05 * trifft + 0.15 * this.hol + 0.12 * wippt + 0.3 * federt + 0.2 * duckt + 0.13 * slide + satz * lerp(0.02 + 0.3 * fl, 0.3, unten) - 0.04 * sprung * luft + 0.36 * tief + (laune?.gross ? 0 : 0.08 * jub * pump);
    for (let t = dt; t > 1e-5; t -= 0.012) { const h = Math.min(t, 0.012); this.feder = (this.feder || 0) + ((soll - this.crouch) * 420 - (this.feder || 0) * 28) * h; this.crouch = clamp(this.crouch + this.feder * h, -0.1, 0.52); }
    const neig = this.zieh('neig', -0.18 - 0.06 * renn + 0.3 * renn * mz + clamp(kz * 0.008, -0.2, 0.2) * (1 - pose) - 0.17 * wippt - 0.22 * tief - (0.12 + 0.2 * fl) * satz + 0.12 * sprung * luft - 0.1 * leap + 0.26 * stell - (0.05 + 0.2 * (dient?.druck || 0)) * stand * (1 - stell) - 0.34 * aus + 0.07 * this.hol - 0.15 * this.durch - 0.1 * duckt - 0.24 * frust, 19, 0.75);
    const q = qP.setFromEuler(new THREE.Euler(neig, 0, this.lean));

    /* Schlaeger: feste Bahn um den Treffer, die Hand am Handy lenkt mit */
    const B1 = auf ? BAHN.auf : this.high ? BAHN.high : BAHN[this.side > 0 ? 1 : -1], tau = this.next !== null ? T - this.next : T - this.last;
    bahn(B1, this.next !== null ? Math.min(tau, 0) : Math.max(tau, 0), qT);
    // Beim Ausholen dreht sich der ganze Koerper mit ein, im Treffer schnellt er wieder auf: erst Huefte, dann Schultern, dann der Arm
    const holt = this.next !== null && !this.high ? smooth(-0.62, -0.26, tau) * (1 - smooth(-0.13, 0, tau)) : 0, zieht = this.next === null && !this.high ? (1 - smooth(0.3, 0.62, tau)) : 0;
    this.hol = lerp(this.hol, holt, weich(24)); this.durch = lerp(this.durch, zieht, weich(zieht > this.durch ? 24 : 12));
    if (stand && !auf) qT.slerp(AUFQ, stand);
    // Beim Aufschlag fuehrt die Figur den Schwung schoen aus, die Hand am Handy lenkt nur noch leicht mit
    this.folgt = lerp(this.folgt, auf ? 0.12 : 1, weich(auf ? 16 : 6)); if (this.liveQ) qT.slerp(this.liveQ, this.liveK * this.folgt);
    if (jub) qT.slerp(laune.gross ? HOCH : FAUST, jub * 0.95); if (frust) qT.slerp(HAENGT, frust * 0.95);
    this.rq.slerp(qT, this.liveQ ? 1 : weich(Math.abs(tau) < 0.3 ? 70 : 18));
    const dir = this.dir.copy(UP).applyQuaternion(this.rq);

    const az2 = Math.atan2(dir.x, -dir.z) * Math.hypot(dir.x, dir.z), seite = this.high ? 0 : this.side;
    const dreh = -clamp(az2, -1.6, 1.6) * (0.4 + 0.3 * this.hol + 0.2 * this.durch) - 0.62 * Math.max(stand, stell) + 0.55 * aus - 0.28 * this.hol * seite;
    // Die Huefte ist einen Tick frueher dran als die Schultern
    const frueh = this.next !== null && tau > -0.16 ? smooth(-0.16, -0.04, tau) : 0, huefte = this.zieh('huefte', dreh * (0.5 - 0.7 * frueh) + 0.25 * this.durch * seite, 24, 0.7); this.twist = this.zieh('twist', dreh, 21, 0.66);
    // Beim Sprint zeigt die Huefte in Laufrichtung, der Oberkoerper dreht nur halb mit. Rueckwaerts bleibt er zum Netz.
    const lauf = this.lauf = this.zieh('lauf', -mx * renn * (mz > 0.3 ? 0.85 : 1.25) * (1 - Math.max(dive, satz, leap, sprung, stell, aus)), 13, 0.85);
    const hebt = 0.055 * renn * Math.cos(2 * g2 + 0.6) + 0.02 * (geht - renn) * Math.cos(2 * g2);
    const hy = HIP - this.crouch + 0.045 * this.durch + hebt + 0.065 * wipp + 0.012 * Math.sin(T * 2.6 + f) * (1 - geht);
    const P = (x, y, z) => V(x, y, z).applyQuaternion(q);
    // Gewicht: beim Ausholen aufs hintere Bein, im Schlag nach vorne
    const gx = 0.09 * wiege + 0.07 * this.hol * seite * (1 - geht) - 0.05 * this.durch * seite * (1 - geht), gz = (0.06 * this.hol - 0.1 * this.durch) * (1 - geht) + 0.07 * stand * (1 - stell) - 0.13 * stell - 0.1 * trifft;
    const roll = 0.07 * renn * Math.cos(g2) + 0.06 * wiege, hipQ = q.clone().multiply(qY.setFromAxisAngle(UP, huefte + lauf + 0.2 * renn * schritt)).multiply(qY.setFromAxisAngle(Z, roll));
    const chestQ = q.clone().multiply(qY.setFromAxisAngle(UP, this.twist + lauf * 0.5 - 0.3 * renn * schritt)).multiply(qY.setFromAxisAngle(Z, -0.3 * stell + 0.26 * trifft + 0.16 * aus - roll * 0.9 + 0.1 * (this.hol - this.durch * 0.6) * seite)).multiply(qY.setFromAxisAngle(X, 0.05 * renn * Math.cos(2 * g2) - 0.04 * wipp));
    const hip = P(gx, hy, gz), waist = P(gx * 0.8, hy + 0.17, gz * 0.9), C = (x, y, z = 0) => V(x, y - 1.12, z).applyQuaternion(chestQ).add(waist);
    this.setQ('pelvis', hip, hipQ); this.setQ('chest', waist, chestQ);
    // Kopf schaut zum Ball
    const neck = C(0, NECK), look = _c.copy(ball).sub(this.g.position); look.x *= f; look.z *= f; look.sub(neck);
    const yaw = this.zieh('blick', clamp(Math.atan2(-look.x, -look.z), -1.05, 1.05), 17, 0.8), pit = this.zieh('hoch', clamp(Math.atan2(look.y, Math.hypot(look.x, look.z)), -0.4, 0.85), 17, 0.8);
    const hq = q.clone().slerp(qI, 0.75).multiply(qY.setFromAxisAngle(UP, yaw)).multiply(qY.setFromAxisAngle(X, pit)).multiply(qY.setFromAxisAngle(Z, 0.25 * this.lean));
    if (frust) hq.slerp(qP.clone().multiply(qY.setFromAxisAngle(X, -0.62 + 0.12 * Math.sin(T * 5))), frust * 0.9);
    this.hq = (this.hq || hq.clone()).slerp(hq, weich(20)); this.setQ('head', neck, this.hq);
    this.mimik(dt, look, { kind, tau, jub, frust, laune });

    const knee = V(), hinge = V(), el = V();
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, n = i ? 'R' : 'L', vorn = s * zl > 0, u = (this.gang + i * 0.5) % 1, steh = u < steht, k = steh ? u / steht : (u - steht) / (1 - steht);
      // Am Boden wandert der Fuss genau so schnell nach hinten, wie der Koerper nach vorne laeuft. In der Luft: Ferse hoch, Knie nach vorne, Fuss aufsetzen.
      const lauft = steh ? 0.5 - k : -0.5 + k * k * (3 - 2 * k) + 0.1 * Math.sin(k * Math.PI * 2) * -renn, hub = steh ? 0 : Math.sin(Math.PI * Math.pow(k, 0.78)) * lerp(0.1, 0.46, renn), breit = s * lerp(0.27 + 0.05 * wippt, 0.085, renn), cl = Math.cos(lauf), sl2 = Math.sin(lauf);
      const foot = V(breit * cl + mx * lauft * weit * geht, 0.085 + hub * geht + (steh ? 0.1 * renn * smooth(0.62, 1, k) : 0) + 0.1 * Math.max(0, -s * wiege), -breit * sl2 + mz * lauft * weit * geht + (0.02 - s * huefte * 0.12) * (1 - renn));
      const rollt = geht * (steh ? -0.75 * smooth(0.5, 1, k) + 0.3 * renn * (1 - smooth(0, 0.18, k)) : lerp(-0.75 - 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.6)) * renn, 0.3, smooth(0.35, 1, k))) * lerp(0.45, 1, renn);
      if (slide) foot.x = lerp(foot.x, s * 0.55, slide * 0.9);
      // Flugsprung: vorderes Bein greift zum Ball, das andere fliegt gestreckt hinterher. Nach der Landung steht er breit auf dem vorderen Fuss.
      if (satz) foot.lerp((vorn ? V(zl * 0.66, 0.24 - 0.14 * fl, -0.2) : V(-zl * 0.62, 0.42 - 0.22 * fl, 0.34)).lerp(V(vorn ? zl * 0.6 : -zl * 0.5, vorn ? 0.085 : 0.12, vorn ? -0.12 : 0.26), unten), satz);
      // Sprungschlag: ein Knie hoch, das andere Bein schlaegt nach hinten aus
      if (sprung * luft > 0.01) foot.lerp((this.side > 0) === (i === 1) ? V(s * 0.2, 0.3, 0.46) : V(s * 0.16, 0.46, -0.16), sprung * luft);
      // Ausfallschritt: tief ins vordere Bein, das hintere Knie fast am Boden
      if (tief) foot.lerp(vorn ? V(zl * 0.34, 0.085, -0.5) : V(-zl * 0.24, 0.13, 0.52), tief);
      if (dive) foot.lerp(P(s * 0.12, 0.1 + i * 0.16 * (1 - 0.6 * liegt), 0.2 - i * 0.34), dive);
      if (leap) foot.lerp(V(s * 0.13, i ? 0.13 : 0.4, i ? 0.03 : 0.42), leap);
      const fest = Math.max(stand * (1 - geht), stell); if (fest > 0.01) foot.lerp(V(i ? 0.2 : -0.1, 0.085 + (i ? 0.05 * stell : 0), i ? 0.25 : -0.27), fest);
      if (aus) foot.lerp(i ? V(0.16, 0.62, 0.62) : V(-0.1, 0.085, -0.34), aus);      // das hintere Bein schwingt hoch
      // Im Ausschwung rollt der hintere Fuss auf die Spitze
      const hinten = i === (this.side > 0 ? 1 : 0), dreht = this.durch * (1 - geht) * (1 - pose); if (dreht > 0.01) foot.lerp(V(s * (hinten ? 0.2 : 0.3), hinten ? 0.17 : 0.085, hinten ? 0.24 : -0.16), dreht * 0.8);
      const hj = V(s * this.m.hx, 0, 0).applyQuaternion(hipQ).add(hip);
      bend(hj, foot, THIGH, SHIN, V(s * 0.3, 0, -1).applyAxisAngle(UP, lauf), knee, hinge, false);
      this.limb('thigh' + n, hj, knee, hinge.clone()); this.limb('shin' + n, knee, foot, hinge);
      const fq = new THREE.Quaternion().setFromAxisAngle(UP, -s * 0.28 * (1 - renn) + lauf).multiply(qY.setFromAxisAngle(X, rollt * (1 - pose) - (hinten ? 0.7 : 0) * dreht - 0.75 * leap * (1 - i * 0.5) - luft * (vorn ? 0.25 : 0.9) * satz - luft * 0.7 * sprung - (vorn ? 0 : 0.8) * tief));
      if (dive) fq.slerp(q.clone().multiply(qY.setFromAxisAngle(X, -0.9)), dive);
      this.setQ('foot' + n, foot, fq);
    }

    // Schlagarm
    const armS = renn * (1 - pose) * (1 - this.hol) * (1 - this.durch), sr = C(this.m.sx, SH), hand = V(dir.x * 0.9, dir.y * 0.55 - 0.3, dir.z * 0.7 - 0.42).normalize().multiplyScalar(0.47).add(sr);
    if (wirft > 0.01) hand.lerp(handweg(tau, V()).add(sr), wirft);
    if (near > 0) { _c.copy(ball).sub(this.g.position); _c.x *= f; _c.z *= f; hand.lerp(_c.addScaledVector(dir, -HEAD_AT), near); }
    if (armS) hand.add(V(mx * -schritt * 0.2, 0.05 * Math.cos(2 * g2) - 0.05, mz * -schritt * 0.2).multiplyScalar(armS));
    this.hand.lerp(hand, weich(near > 0.05 || this.liveQ || auf ? 60 : 26));
    const h2 = this.hand.clone();
    bend(sr, h2, UPARM, FORE, V(0.5 + 0.5 * stell, -0.9 + 0.8 * stell, 0.6), el, hinge, true);
    this.limb('upR', sr, el, hinge.clone()); this.limb('foreR', el, h2, hinge); this.setQ('racket', h2, this.rq);
    this.strings.matrix.copy(this.bones[B.racket].matrixWorld); this.strings.matrixWorldNeedsUpdate = true;

    // Freier Arm: beidhaendige Rueckhand, Zeigen beim Schmettern, sonst Balance
    const sl = C(-this.m.sx, SH), h3 = sl.clone().add(V(-0.26 - 0.12 * dive, -0.16, -0.24));
    // Laufen: Ellbogen angewinkelt, der Arm schwingt gegen die Beine. Ausholen: Er zeigt zum Ball und haelt das Gleichgewicht.
    if (armS) h3.lerp(C(-this.m.sx - 0.07, SH - 0.27 + 0.1 * Math.max(0, schritt), 0).add(V(mx, 0, mz).multiplyScalar(0.06 + 0.3 * schritt)), armS);
    if (this.side > 0 && !this.high) { const zeigt = this.hol * (1 - pose * 0.6); if (zeigt > 0.01) h3.lerp(V(0.02, 0.0, -0.47).add(sl), zeigt); if (this.durch > 0.01) h3.lerp(C(-0.1, SH - 0.2, -0.24), this.durch * 0.8 * (1 - pose)); }
    const both = this.side < 0 && !this.high ? clamp(1 - Math.abs(tau) / 0.55, 0, 1) * (1 - 0.95 * Math.max(satz, dive)) : 0; this.links ||= h3.clone();
    if (this.high && !auf) h3.lerp(V(-0.12, 0.5, -0.24).add(sl), this.next !== null ? clamp(1.8 + tau * 2, 0, 1) : clamp(1 - tau * 5, 0, 1));
    // Wurfarm: haelt den Ball, begleitet ihn gestreckt nach oben, zeigt ihm nach und klappt vor dem Schlag an den Bauch
    if (auf && !dient) { _c.copy(ball).sub(this.g.position); _c.x *= f; _c.z *= f; _c.sub(sl).normalize().multiplyScalar(0.52).add(sl); h3.lerp(_c, 1 - smooth(-0.34, -0.12, e)); h3.lerp(V(0.2, -0.32, -0.2).add(sl), smooth(-0.3, -0.06, e) * (1 - smooth(0.4, 0.7, e))); }
    if (dient) { _c.set(dient.x, dient.y, dient.z).addScaledVector(this.unterarm, -0.09); h3.lerp(_c, dient.fest ? 1 : stand); }
    if (jub) h3.lerp(laune.gross ? V(-0.24, 0.52, -0.05).add(sl) : V(-0.1, -0.02 + 0.3 * pump, -0.34).add(sl), jub);
    if (frust) h3.lerp(V(-0.06, -0.53, -0.03).add(sl), frust);
    // In Bereitschaft liegt die freie Hand vorne am Schlaeger
    const wartet = this.liveQ || this.high || auf || stand > 0.3 || jub || frust ? 0 : wippt * smooth(0.3, 0.55, Math.abs(tau)); if (wartet) h3.lerp(_c.copy(h2).addScaledVector(dir, 0.24), wartet);
    // Im Sprung haelt der freie Arm die Balance, weit weg vom Schlaeger
    const weg = Math.max(satz, dive * luft, sprung * 0.8, tief * 0.8); if (weg) h3.lerp(V(-0.42, 0.14 + 0.16 * satz, 0.06).add(sl), weg);
    // Nach dem Hechtsprung stuetzt er sich mit der freien Hand am Boden ab
    if (liegt) h3.lerp(V(zl * 0.62, 0.07, -0.42), liegt * dive);
    if (both) h3.lerp(_c.copy(h2).addScaledVector(dir, 0.1), ease(both));
    h3.copy(this.links.lerp(h3, dient?.fest ? 1 : weich(both > 0.3 || dient || auf || wartet > 0.5 ? 45 : 22)));
    bend(sl, h3, UPARM, FORE, V(-0.55, -0.9, 0.5), el, hinge, true);
    this.limb('upL', sl, el, hinge.clone()); this.limb('foreL', el, h3, hinge); this.unterarm.copy(h3).sub(el).normalize(); this.g.updateMatrixWorld(); this.palm.copy(h3).addScaledVector(this.unterarm, 0.09).applyMatrix4(this.g.matrixWorld);
    this.limb('handL', h3, h3.clone().add(h3.clone().sub(el)), hinge);

    if (this.tailOn) this.swing(dt, neck);
    const rm = this.bones[B.racket].matrixWorld;
    this.tip.set(0, HEAD_AT + 0.2, 0).applyMatrix4(rm); this.root.set(0, HEAD_AT - 0.18, 0).applyMatrix4(rm);
  }
  // Gesicht: Blick zum Ball, Blinzeln, Anstrengung beim Schlag, Jubel und Frust
  mimik(dt, look, { kind, tau, jub, frust, laune }) {
    const g = this.gesicht.blick.value, m = this.gesicht.miene.value, l = _a.copy(look).applyQuaternion(qY.copy(this.hq).invert()), w = Math.min(1, dt * 14), n = Math.max(0.2, -l.z);
    g.x = lerp(g.x, clamp(l.x / n * 1.4, -1, 1), Math.min(1, dt * 20)); g.y = lerp(g.y, clamp((l.y - 0.2) / n * 1.4, -0.9, 0.9), Math.min(1, dt * 20));
    this.zwinkert -= dt; if (this.zwinkert < -0.16) this.zwinkert = 1.6 + Math.random() * 3.2; const zu = this.zwinkert < 0 ? 1 - Math.abs(this.zwinkert + 0.08) / 0.08 : 0;
    const [r0, r1, r2, r3] = this.ruhe, holt = this.next !== null && tau > -0.42 ? 1 : 0, haut = this.next === null && tau < 0.32 && !jub && !frust ? 1 : 0, streckt = kind && kind !== 'serve' ? 1 : 0;
    let auf = r0, froh = r1, hoch = r2, wut = r3; if (holt) { auf = 0.06; froh = 0; hoch = 0; wut = 0.8; } if (haut || streckt) { auf = 0.72; froh = -0.1; hoch = 0.1; wut = 0.95; }
    if (jub) { auf = laune.gross ? 1 : 0.6; froh = 1; hoch = 0.9; wut = 0; } if (frust) { auf = 0.1; froh = -0.75; hoch = 0.35; wut = -0.35; }
    m.x = lerp(m.x, auf, w); m.y = lerp(m.y, froh, w); m.z = lerp(m.z, hoch, w); m.w = lerp(m.w, wut, w); g.z = Math.max(zu, frust * 0.45, jub && laune.gross ? 0.25 : 0);
  }
  // Pferdeschwanz: kleine Kette mit Schwerkraft und Traegheit
  swing(dt, neck) {
    const w = (x, y, z) => V(x, y - NECK, z).applyQuaternion(this.hq).add(neck).applyMatrix4(this.g.matrixWorld);
    const L = [0.12, 0.12, 0.17], T = this.tail, head = w(0, HC.y, HC.z), da = w(0, ZOPF.y, ZOPF.z), out = w(0, ZOPF.y + 0.05, ZOPF.z + 0.19).sub(da);
    if (T[0].p.distanceTo(da) > 1.5) T.forEach((t, i) => { t.p.copy(w(0, ZOPF.y - i * 0.12, ZOPF.z + 0.03)); t.o.copy(t.p); });
    T[0].p.copy(da);
    const h = Math.min(dt, 0.033);
    for (let i = 1; i < 4; i++) {
      const t = T[i], v = V().copy(t.p).sub(t.o).multiplyScalar(0.9); t.o.copy(t.p);
      const m = v.length(); if (m > 0.3) v.multiplyScalar(0.3 / m);
      t.p.add(v).addScaledVector(UP, -9 * h * h); if (i === 1) t.p.addScaledVector(out, h * 9);
    }
    for (let k = 0; k < 3; k++) for (let i = 1; i < 4; i++) {
      const d = V().copy(T[i].p).sub(T[i - 1].p); T[i].p.copy(T[i - 1].p).addScaledVector(d.normalize(), L[i - 1]);
      const o = V().copy(T[i].p).sub(head), r = o.length(); if (r < 0.232) T[i].p.copy(head).addScaledVector(o.normalize(), 0.232);
    }
    const right = X.clone().applyQuaternion(this.hq); if (this.flip < 0) right.multiplyScalar(-1);
    for (let i = 0; i < 3; i++) {
      const y = V().copy(T[i].p).sub(T[i + 1].p).normalize(), z = V().crossVectors(right, y).normalize();
      this.bones[B['t' + (i + 1)]].matrixWorld.makeBasis(V().crossVectors(y, z), y, z).setPosition(T[i].p);
    }
  }
  // Umriss bleibt auf dem Schirm gleich dick. Weit weg reicht das grobe Netz, im Spiel und im Menue das mittlere, den Unterschied sieht niemand. Das feine kommt nur in Nahaufnahmen.
  outline(camera, um = 1) {
    const q = this.g.position, c = camera.position, weit = Math.hypot(q.x * um - c.x, q.y - c.y, q.z * um - c.z) * camera.fov; this.edge.value = clamp(weit * 0.0000195, 0.0045, 0.022);
    this.fein ??= this.mesh.geometry; const g = weit > 620 ? this.shadow.geometry : weit > 230 ? this.fein.mittel : this.fein; if (this.mesh.geometry !== g) this.mesh.geometry = this.ink.geometry = g;
  }
}

// Leute am Platz: Schiedsrichter und Ballkinder. Sie halten ihre Pose, nur der Kopf folgt dem Ball.
const POSE = {
  steht: { hy: 0.935, fuss: [V(-0.13, 0.085, 0.01), V(0.13, 0.085, 0.01)], hand: [V(-0.045, 0.98, 0.17), V(0.045, 0.95, 0.19)], ell: V(0.8, -0.2, 0.7), lean: 0 },
  sitzt: { hy: 0.5, fuss: [V(-0.15, 0.085, -0.46), V(0.15, 0.085, -0.46)], hand: [V(-0.15, 0.66, -0.3), V(0.15, 0.66, -0.3)], ell: V(0.7, -0.5, 0.5), lean: -0.04 },
  hockt: { hy: 0.42, fuss: [V(-0.16, 0.085, -0.2), V(0.16, 0.12, 0.2)], hand: [V(-0.13, 0.55, -0.4), V(0.1, 0.5, -0.36)], ell: V(0.7, -0.4, 0.3), lean: -0.3 } };
export class Statist {
  constructor(scene, opts, art, x, y, z, dreh) {
    const o = { shirt: 0x12b5a6, zwei: 0xf7fafe, accent: 0x14224e, bottom: 0x14224e, head: 0x12b5a6, band: 0xf7fafe, shoe: 0xf7fafe, statur: 'normal', frisur: 0, eyes: 0x4a3020, muster: 1, no: '', name: '', ohne: true, ...opts }, m = STATUR[o.statur];
    this.g = new THREE.Group(); this.g.position.set(x, y, z); this.g.rotation.y = dreh; this.g.updateMatrixWorld(true); this.dreh = dreh;
    const names = Object.keys(B), BIND = { ...grund(m), racket: [m.sx, WRI, 0] }; this.bones = names.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
    const skel = new THREE.Skeleton(this.bones, names.map((n) => new THREE.Matrix4().makeTranslation(...BIND[n].map((v) => -v)))), gesicht = { blick: { value: new THREE.Vector4(0, 0, 0, 0) }, miene: { value: new THREE.Vector4(0, 0.5, 0.1, 0) } };
    this.mesh = new THREE.SkinnedMesh(buildBody(o, true), figurenMaterial(o, gesicht)); this.mesh.bind(skel, new THREE.Matrix4()); this.mesh.bindMode = 'detached'; this.mesh.frustumCulled = false; this.mesh.layers.set(1); scene.add(this.mesh);
    const p = POSE[art], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.lean, 0, 0)), hip = V(0, p.hy, 0), A = Athlete.prototype, _ = (this.set = A.set, this.setQ = A.setQ), C = (a, b2, c = 0) => V(a, b2 - 1.12, c).applyQuaternion(q).add(V(0, p.hy + 0.17, 0)), k = V(), h = V();
    A.setQ.call(this, 'pelvis', hip, q); A.setQ.call(this, 'chest', C(0, 1.12), q); this.neck = C(0, NECK); this.hq = q.clone();
    for (const i of [0, 1]) { const s = i ? 1 : -1, n = i ? 'R' : 'L', j = V(s * m.hx, 0, 0).applyQuaternion(q).add(hip), f = p.fuss[i].clone(), sh = C(s * m.sx, SH), ha = p.hand[i].clone();
      bend(j, f, THIGH, SHIN, V(s * 0.25, 0, -1), k, h, false); A.limb.call(this, 'thigh' + n, j, k, h.clone()); A.limb.call(this, 'shin' + n, k, f, h.clone()); A.setQ.call(this, 'foot' + n, f, new THREE.Quaternion().setFromAxisAngle(UP, -s * 0.2));
      bend(sh, ha, UPARM, FORE, V(s * p.ell.x, p.ell.y, p.ell.z), k, h, true); A.limb.call(this, 'up' + n, sh, k, h.clone()); A.limb.call(this, 'fore' + n, k, ha, h.clone()); A.limb.call(this, i ? 'racket' : 'handL', ha, ha.clone().multiplyScalar(2).sub(k), h.clone()); }
    this.schau(1, V(0, 1, 0));
  }
  schau(dt, ball) {      // Kopf zum Ball
    const p = this.g.position, dx = ball.x - p.x, dz = ball.z - p.z, c = Math.cos(this.dreh), s = Math.sin(this.dreh), x = dx * c - dz * s, z = dx * s + dz * c;
    qT.setFromAxisAngle(UP, clamp(Math.atan2(-x, -z), -1.15, 1.15)).multiply(qY.setFromAxisAngle(X, clamp(Math.atan2(ball.y - p.y - 1.7, Math.hypot(x, z)), -0.6, 0.5))); this.hq.slerp(qT, Math.min(1, dt * 6)); this.setQ('head', this.neck, this.hq);
  }
}
