// Der Platz am Strand: heller Nachmittag, sandfarbener Court auf einer Landzunge, hinten und links das Meer, eine Handvoll Zuschauer.
// Gebaut wird er erst, wenn ihn jemand auswaehlt. Umgeschaltet wird mit setzeOrt() in grafik.js, dort stehen auch Netz, Ball und Effekte.
const THREE = window.THREE;
import { Statist, SUN } from './figur.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h), lerp = (a, b, t) => a + (b - a) * t, klemm = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
// Immer dieselbe Folge, damit der Strand jedes Mal gleich aussieht
let saat = 7; const zufall = () => { saat = (saat * 16807) % 2147483647; return saat / 2147483647; };

/* ---------- Gelaende ----------
   Die Welt faellt nach aussen leicht ab, wie auf einem kleinen Planeten. Sonst laege der Horizont ueber dem oberen Bildrand und man saehe keinen Himmel. */
const WEIT = 186, TIEFE = 10.5, senkt = (x, z) => { const k = Math.max(0, Math.hypot(x, z) - 26) / (WEIT - 26); return -TIEFE * k * k; };
// Abstand zur Wasserlinie, positiv an Land. Muss zu `ufer` im Shader passen.
const DUNST = 0xbfe6f2;

function rauschbild() {                                                // Rot: Wolken, Gruen: feines Korn, Blau: Lichtnetz im flachen Wasser. Nahtlos.
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), b = g.createImageData(n, n), d = b.data;
  const gitter = (k) => { const a = Float32Array.from({ length: k * k }, zufall); return (x, y) => { const X = x * k, Y = y * k, i = Math.floor(X), j = Math.floor(Y); let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p, r) => a[(r % k) * k + (p % k)]; return lerp(lerp(q(i, j), q(i + 1, j), u), lerp(q(i, j + 1), q(i + 1, j + 1), u), v); }; };
  const A = [6, 12, 24, 48].map(gitter), F = [64, 128].map(gitter), Z = 9, zelle = Array.from({ length: Z * Z }, () => [zufall(), zufall()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = (y * n + x) * 4; let e = 9, f = 9; const cx = Math.floor(u * Z), cy = Math.floor(v * Z);
    for (let a = -1; a <= 1; a++) for (let q = -1; q <= 1; q++) { const [px, py] = zelle[((cy + a + Z) % Z) * Z + (cx + q + Z) % Z], w = Math.hypot(cx + q + px - u * Z, cy + a + py - v * Z); if (w < e) { f = e; e = w; } else if (w < f) f = w; }
    d[i] = 255 * (A[0](u, v) * 0.5 + A[1](u, v) * 0.27 + A[2](u, v) * 0.15 + A[3](u, v) * 0.08); d[i + 1] = 255 * (F[0](u, v) * 0.5 + F[1](u, v) * 0.5); d[i + 2] = 255 * klemm(1 - (f - e) * 2.4) ** 2; d[i + 3] = 255;
  }
  g.putImageData(b, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

/* ---------- Formen: alles mit Farbe pro Eckpunkt, damit es ein einziger Aufruf bleibt ---------- */
// teile: { geo, color, m } oder statt color eine Funktion farbe(ort) in Koordinaten der Form
function fuege(teile) {
  const pos = [], nor = [], col = [], n3 = new THREE.Matrix3(), v = V(), eins = new THREE.Matrix4();
  for (const { geo, color, farbe, m = eins } of teile) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal; let c = color !== undefined && C(color); n3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (farbe) c = farbe(v, i); v.applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); }
  }
  const o = new THREE.BufferGeometry(); for (const [n, a] of [['position', pos], ['normal', nor], ['color', col]]) o.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); return o;
}
const kasten = (w, h, d) => new THREE.BoxGeometry(w, h, d), rohr = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n), kugel = (n = 14) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7));
const HOLZ = 0xc08a55, HOLZ2 = 0x9a6a3e, WEISS = 0xfdfaf2;
// Stange von a nach b
const stange = (a, b, r, color, r2 = r) => { const l = a.distanceTo(b); return { geo: rohr(r2, r, l, 7), color, m: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1)) }; };

// Palme: geringelter, geneigter Stamm und gefiederte Wedel
function palme(x, z, h, neig, dreh, blatt) {
  const p = [], y0 = senkt(x, z) - 0.1, bei = (k) => V(x + Math.cos(dreh) * neig * k * k, y0 + h * k, z + Math.sin(dreh) * neig * k * k), N = 11;
  for (let i = 0; i < N; i++) { const a = bei(i / N), b = bei((i + 1) / N + 0.01), r = lerp(0.25, 0.14, i / N) * (i ? 1 : 1.25); p.push(stange(a, b, r * 0.86, i % 2 ? 0xa67c52 : 0xb98f62, r * 1.1)); }
  const o = bei(1); for (let i = 0; i < 4; i++) p.push({ geo: kugel(8), color: 0x6b4526, m: at(o.x + Math.cos(i * 1.6) * 0.2, o.y - 0.14, o.z + Math.sin(i * 1.6) * 0.2, 0, 0, 0, 0.14, 0.16, 0.14) });
  const W = 13, dunkel = C(0x2c7d3a), hell = C(0x8fce4a), spitze = C(0xd4dc6a);
  for (let w = 0; w < W; w++) {
    const a = w / W * 6.283 + zufall() * 0.3, hoch = w % 2 ? 0.95 : 0.35, L = (2.7 + zufall() * 0.7) * h / 7, vor = V(Math.cos(a), 0, Math.sin(a)), quer = V(-vor.z, 0, vor.x), S = 11;
    const rippe = (k) => o.clone().addScaledVector(vor, L * k * (1 - 0.16 * k * k)).add(V(0, L * (hoch * k * 0.75 - (0.55 + hoch * 0.75) * k * k), 0)), t = [], f = [], farbe = (k, h2) => dunkel.clone().lerp(hell, h2).lerp(spitze, k * k * 0.45);
    for (let i = 0; i < S; i++) { const k = (i + 0.35) / S, k2 = Math.min(1, k + 0.085), A = rippe(k), B = rippe(k2), l = L * 0.34 * Math.sin(Math.PI * Math.min(1, 0.16 + k * 0.86)) + 0.05, ab = -l * (0.35 + 0.35 * k); for (const s of [-1, 1]) { const E = A.clone().lerp(B, 0.9).addScaledVector(quer, s * l).addScaledVector(vor, l * 0.55).add(V(0, ab, 0)), M = B.clone().addScaledVector(quer, s * l * 0.5).addScaledVector(vor, l * 0.28).add(V(0, ab * 0.3, 0)); for (const [q, h2] of [[A, 0.1], [B, 0.35], [M, 0.8], [A, 0.1], [M, 0.8], [E, 1]]) { t.push(q.x, q.y, q.z); f.push(farbe(k, h2), k * L); } } }
    blatt.push({ t, f });
  }
  return p;
}
function blattNetz(blatt) {
  const pos = [], nor = [], col = [], weh = []; for (const { t, f } of blatt) for (let i = 0; i < t.length; i += 3) { pos.push(t[i], t[i + 1], t[i + 2]); nor.push(0, 1, 0); const c = f[i / 3 * 2]; col.push(c.r, c.g, c.b); weh.push(f[i / 3 * 2 + 1]); }
  const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['weht', weh, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); return g;
}
// Sonnenschirm mit acht Bahnen und kleinem Volant
function schirm(x, z, a, b, neig = 0.14, dreh = 0, h = 2.5, r = 1.55) {
  const m = at(x, 0, z, 0, dreh).multiply(at(0, 0, 0, neig)), p = [{ geo: rohr(0.035, 0.035, h, 8), color: WEISS, m: m.clone().multiply(at(0, h / 2, 0)) }, { geo: kugel(8), color: a, m: m.clone().multiply(at(0, h + 0.05, 0, 0, 0, 0, 0.07, 0.07, 0.07)) }];
  for (let i = 0; i < 8; i++) { const c = i % 2 ? a : b, g = new THREE.SphereGeometry(1, 3, 5, i * Math.PI / 4, Math.PI / 4, 0, 1.12); p.push({ geo: g, color: c, m: m.clone().multiply(at(0, h - 0.78 * r * 0.72, 0, 0, 0, 0, r * 1.1, r * 0.8, r * 1.1)) }, { geo: new THREE.CylinderGeometry(r * 0.99, r * 1.0, 0.16, 3, 1, true, i * Math.PI / 4, Math.PI / 4), color: c, m: m.clone().multiply(at(0, h - 0.78 * r * 0.72 + r * 0.8 * Math.cos(1.12) - 0.07, 0)) }); }
  return p;
}
// Liege, schaut nach -x (dreh 0)
function liege(x, z, stoff, dreh = 0) {
  const m = at(x, 0, z, 0, dreh), q = (geo, color, ...a) => ({ geo, color, m: m.clone().multiply(at(...a)) }), p = [];
  for (const s of [-1, 1]) p.push(q(kasten(1.7, 0.07, 0.07), HOLZ, 0.1, 0.34, s * 0.36), q(kasten(0.07, 0.36, 0.07), HOLZ2, -0.62, 0.17, s * 0.36), q(kasten(0.07, 0.36, 0.07), HOLZ2, 0.72, 0.17, s * 0.36), q(kasten(0.05, 0.95, 0.06), HOLZ, 0.66, 0.7, s * 0.36, 0, 0, -0.42));
  p.push(q(kasten(1.15, 0.09, 0.64), stoff, -0.12, 0.41, 0), q(kasten(0.09, 0.98, 0.64), stoff, 0.62, 0.78, 0, 0, 0, -0.42), q(kasten(0.13, 0.22, 0.5), WEISS, 0.74, 1.12, 0, 0, 0, -0.42)); return p;
}
const brett = (x, z, a, b, dreh, kipp, h = 1.25) => [[1, a, 0], [0.42, b, 0.012], [0.12, WEISS, 0.02]].map(([k, color, vor]) => ({ geo: kugel(18), color, m: at(x, h * 0.82, z, 0, dreh, kipp).multiply(at(0, 0, 0, 0, 0, 0, 0.31 * k, h * (k < 1 ? 0.93 : 1), 0.045 + vor)) }));
// Insel oder Landzunge: runder Buckel, unten Sand und Fels, oben gruen. dunst mischt die Luftfarbe ein.
function huegel(x, z, rx, rz, h, dunst, dreh = 0, seed = 1) {
  const g = new THREE.SphereGeometry(1, 30, 12, 0, 6.2832, 0, Math.PI / 2), p = g.attributes.position, wild = (a, k) => Math.sin(a * 3 + seed) * 0.13 + Math.sin(a * 5 + seed * 2.3) * 0.09 + Math.sin(a * 9 + k * 6 + seed * 4.1) * 0.06;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), r = Math.hypot(X, Z), a = Math.atan2(Z, X), k = 1 + wild(a, Y) * r; p.setXYZ(i, X * k, Math.max(-0.02, Y ** 1.35 * (1 + Math.sin(a * 2 + seed * 3) * 0.28 * r) + Math.sin(X * 9 + seed) * Math.sin(Z * 8) * 0.05 * Y), Z * k); }
  g.computeVertexNormals(); const luft = C(DUNST), sand = C(0xf0dcae), fels = C(0xa98d72), gruen = C(0x4c9a4a), hell = C(0x93c356);
  return { geo: g, m: at(x, senkt(x, z) - 0.25, z, 0, dreh, 0, rx, h, rz), farbe: (v) => { const y = v.y, c = y < 0.07 ? sand.clone() : y < 0.2 ? fels.clone().lerp(gruen, klemm((y - 0.1) * 9)) : gruen.clone().lerp(hell, klemm(y * 0.8 + Math.sin(v.x * 14 + v.z * 11) * 0.2 + Math.sin(v.x * 31 - v.z * 27) * Math.sin(v.y * 23) * 0.22)); return c.lerp(luft, dunst); } };
}

/* ---------- Der Platz ---------- */
const B = 24, T = 38;                                                   // so gross ist die befestigte Flaeche, danach laeuft sie in den Strand aus
function platzbild(FONT) {
  const w = 1280, h = 2026, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), u = w / B, X = (x) => (x / B + 0.5) * w, Z = (z) => (z / T + 0.5) * h;
  g.fillStyle = '#c79c67'; g.fillRect(0, 0, w, h); g.fillStyle = '#e0b87f'; g.fillRect(X(-5.485), Z(-11.885), 10.97 * u, 23.77 * u);
  // Vom Abziehen bleiben feine Bahnen, dazu helle und dunkle Stellen
  const fleck = (x, z, rx, rz, f) => { g.save(); g.translate(X(x), Z(z)); g.scale(rx * u, rz * u); const k = g.createRadialGradient(0, 0, 0, 0, 0, 1); k.addColorStop(0, f); k.addColorStop(1, f.replace(/[\d.]+\)$/, '0)')); g.fillStyle = k; g.fillRect(-1, -1, 2, 2); g.restore(); };
  for (let i = 0; i < 90; i++) fleck((zufall() - 0.5) * B, (zufall() - 0.5) * T, 0.8 + zufall() * 2.6, 0.6 + zufall() * 2, zufall() < 0.5 ? 'rgba(255,226,170,.09)' : 'rgba(122,70,30,.03)');
  g.lineWidth = 1.2; for (let x = -B / 2; x < B / 2; x += 0.13) { g.strokeStyle = zufall() < 0.5 ? 'rgba(255,232,190,.13)' : 'rgba(110,62,26,.10)'; g.beginPath(); for (let z = -T / 2; z <= T / 2; z += 1) g.lineTo(X(x + Math.sin(z * 0.35 + x * 0.2) * 0.12), Z(z)); g.stroke(); }
  for (const s of [-1, 1]) { fleck(0, s * 12.3, 3.6, 1.0, 'rgba(255,232,190,.34)'); fleck(-1.5, s * 11.5, 1.7, 0.7, 'rgba(120,68,28,.13)'); fleck(1.6, s * 12.7, 1.5, 0.6, 'rgba(120,68,28,.12)'); }
  // Rutschspuren und Ballabdruecke
  g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const s = zufall() < 0.5 ? -1 : 1, x = (zufall() - 0.5) * 11, z = s * (9.5 + zufall() * 4), a = (zufall() - 0.5) * 0.8, l = 0.3 + zufall() * 0.8; g.strokeStyle = `rgba(116,66,28,${0.07 + zufall() * 0.09})`; g.lineWidth = (0.07 + zufall() * 0.07) * u; g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x + Math.cos(a) * l), Z(z + Math.sin(a) * l)); g.stroke(); }
  for (let i = 0; i < 120; i++) { g.save(); g.translate(X((zufall() - 0.5) * 9.5), Z((zufall() - 0.5) * 23)); g.rotate((zufall() - 0.5) * 0.8); g.fillStyle = `rgba(118,68,30,${0.10 + zufall() * 0.12})`; g.beginPath(); g.ellipse(0, 0, 2.6, 5, 0, 0, 7); g.fill(); g.restore(); }
  g.fillStyle = 'rgba(255,240,208,.42)'; g.font = `italic 900 ${1.9 * u}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const s of [-1, 1]) g.fillText('STRANDPLATZ', X(0), Z(s * 14.9), 11 * u);
  // Koernung
  const b = g.getImageData(0, 0, w, h), q = b.data; for (let i = 0; i < q.length; i += 4) { const n = (zufall() - 0.5) * 26; q[i] += n; q[i + 1] += n; q[i + 2] += n * 0.8; } g.putImageData(b, 0, 0);
  // Linien: weiss, aber vom Sand leicht angefressen
  const linien = [[11.07, 0.13, 0, 11.885], [11.07, 0.13, 0, -11.885], [8.23, 0.09, 0, 6.4], [8.23, 0.09, 0, -6.4], [0.09, 12.8, 0, 0]]; for (const s of [-1, 1]) linien.push([0.1, 23.87, s * 5.485, 0], [0.09, 23.8, s * 4.115, 0], [0.09, 0.32, 0, s * 11.7]);
  g.fillStyle = 'rgba(112,62,26,.24)'; for (const [a, l, x, z] of linien) g.fillRect(X(x - a / 2) - 2, Z(z - l / 2) - 2, a * u + 4, l * u + 5); g.fillStyle = '#fffaf0'; for (const [a, l, x, z] of linien) g.fillRect(X(x - a / 2), Z(z - l / 2), a * u, l * u);
  g.fillStyle = 'rgba(224,184,127,.5)'; for (let i = 0; i < 700; i++) { const [a, l, x, z] = linien[Math.floor(zufall() * linien.length)]; g.fillRect(X(x + (zufall() - 0.5) * a), Z(z + (zufall() - 0.5) * l), 1 + zufall() * 3, 1 + zufall() * 2); }
  // Am Rand weht der Strand darueber
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 520; i++) { const k = zufall() * 2 * (B + T), [x, z] = k < B ? [k - B / 2, -T / 2] : k < 2 * B ? [k - B * 1.5, T / 2] : k < 2 * B + T ? [-B / 2, k - 2 * B - T / 2] : [B / 2, k - 2 * B - T * 1.5]; fleck(x, z, 0.7 + zufall() * 1.7, 0.7 + zufall() * 1.7, 'rgba(0,0,0,.9)'); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// w: Werkzeug aus grafik.js { far, time, paint, tafelTex, FONT, gruppe }
export function baueStrand({ far, time, paint, tafelTex, FONT, gruppe }) {
  const rausch = { value: rauschbild() }, u = { t: time, rausch };

  /* ---------- Himmel ---------- */
  const himmel = far(new THREE.Mesh(new THREE.SphereGeometry(170, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform float t; uniform sampler2D rausch;
      void main(){ vec3 n = normalize(d); float y = n.y + 0.06, a = atan(n.x, -n.z) * 0.15915; vec3 c = mix(vec3(0.60, 0.86, 0.95), vec3(0.20, 0.60, 0.92), smoothstep(0.0, 0.22, y)); c = mix(c, vec3(0.05, 0.30, 0.76), smoothstep(0.15, 0.75, y));
        vec2 q = vec2(a * 5.0 + t * 0.0011, y * 1.7); float f = texture2D(rausch, q).r * 0.7 + texture2D(rausch, q * 2.7 + 0.3).r * 0.3, w = smoothstep(0.50, 0.66, f) * smoothstep(0.015, 0.08, y) * smoothstep(0.95, 0.35, y), u2 = texture2D(rausch, q + vec2(0.012, 0.045)).r;
        c = mix(c, mix(vec3(0.72, 0.82, 0.93), vec3(1.0, 0.985, 0.95), smoothstep(0.10, -0.06, u2 - f + 0.02)), w * 0.92); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}` }))); himmel.renderOrder = -10;

  /* ---------- Sand und Meer: eine Flaeche, der Shader entscheidet ---------- */
  {
    const R = [0, 8, 14, 19, 23, 27, 32, 38, 46, 56, 68, 82, 98, 116, 136, 160, WEIT], S = 72, pos = [], idx = [];
    R.forEach((r) => { for (let i = 0; i < S; i++) { const a = i / S * 6.28319, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, senkt(x, z) - 0.03, z); } });
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S, c = a + S, d = b + S; if (j) idx.push(a, b, c); idx.push(b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = far(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying vec3 o; void main(){ o = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 o; uniform float t; uniform sampler2D rausch;
        float ufer(vec2 p){ float a = p.y + 23.5 + sin(p.x * 0.11 + 1.0) * 1.7 + sin(p.x * 0.29) * 0.5, b = p.x + 18.5 + sin(p.y * 0.13) * 1.5 + sin(p.y * 0.31 + 2.0) * 0.5, h = clamp(0.5 + 0.5 * (b - a) / 13.0, 0.0, 1.0); return mix(b, a, h) - 13.0 * h * (1.0 - h); }
        void main(){ vec2 p = o.xz; float d = -ufer(p), weit = length(p - cameraPosition.xz); vec3 r1 = texture2D(rausch, p * 0.021).rgb;
          float lauf = sin(t * 0.55 + r1.r * 9.0) * 0.55 + sin(t * 0.31 + p.x * 0.12) * 0.35, e = d + lauf; vec3 c;                                  // e: Wasser ueber dieser Stelle, laeuft vor und zurueck
          if (e < 0.0) {
            vec3 k = texture2D(rausch, p * 0.17).rgb; float korn = texture2D(rausch, p * 0.71).g, duene = texture2D(rausch, vec2(p.x * 0.05 + p.y * 0.03, p.y * 0.22 + r1.r * 0.3)).r;
            c = vec3(0.86, 0.68, 0.42) * (0.80 + 0.22 * r1.r + 0.20 * (korn - 0.5) + 0.16 * (k.r - 0.5)) + vec3(0.10, 0.08, 0.05) * smoothstep(0.45, 0.65, duene); float nass = smoothstep(-2.6, -0.5, d - 0.25 + (r1.r - 0.5) * 1.2);
            c = mix(c, vec3(0.50, 0.36, 0.215) + vec3(0.10, 0.15, 0.18) * smoothstep(-1.1, -0.1, d), nass * 0.9); c = mix(c, vec3(0.30, 0.23, 0.12), smoothstep(0.62, 0.72, k.r) * smoothstep(0.7, 0.0, abs(d + 3.0 + (r1.r - 0.5) * 2.0)) * 0.35);
          } else {
            vec2 w = p * vec2(0.055, 0.085); float a = texture2D(rausch, w + vec2(t * 0.011, t * 0.017)).r, b = texture2D(rausch, w * 2.3 - vec2(t * 0.019, -t * 0.012)).r, netz = texture2D(rausch, p * 0.075 + (a - 0.5) * 0.12 + t * 0.006).b;
            c = mix(vec3(0.36, 0.80, 0.70), vec3(0.045, 0.56, 0.62), smoothstep(0.0, 9.0, e)); c = mix(c, vec3(0.010, 0.27, 0.52), smoothstep(7.0, 44.0, e + (r1.r - 0.5) * 16.0)); c = mix(vec3(0.70, 0.62, 0.40), c, smoothstep(0.0, 2.2, e) * 0.92 + 0.05);
            float well = a + b - 1.0; c += c * well * 1.15; c += vec3(0.30, 0.42, 0.36) * netz * smoothstep(12.0, 1.0, e) * 0.42; c += vec3(0.9, 1.0, 1.0) * smoothstep(0.24, 0.40, well) * 0.20 * smoothstep(120.0, 30.0, weit);
            float g = texture2D(rausch, p * vec2(0.19, 0.31) + vec2(t * 0.03, -t * 0.021)).g * texture2D(rausch, p * vec2(0.23, 0.27) - vec2(t * 0.027, t * 0.017)).g; c += vec3(1.0, 0.98, 0.88) * smoothstep(0.42, 0.52, g) * 0.9 * smoothstep(4.0, 14.0, e);      // Glitzern
            // Drei Brecher rollen auf den Strand zu, der Saum an der Wasserkante schaeumt immer
            float q = e * 0.155 + t * 0.10 + (r1.r - 0.5) * 1.3, f = fract(q), br = smoothstep(0.72, 0.93, f) * smoothstep(1.0, 0.965, f), stark = smoothstep(19.0, 5.0, e) * smoothstep(0.3, 1.6, e), z = texture2D(rausch, p * 0.23 + vec2(t * 0.012)).r;
            float schaum = br * stark * smoothstep(0.34, 0.56, z + br * 0.18) + smoothstep(0.85, 0.05, e) * smoothstep(0.30, 0.50, z + 0.10); c = mix(c, vec3(0.97, 0.99, 0.98), clamp(schaum, 0.0, 1.0) * 0.94);
          }
          c = mix(c, vec3(0.52, 0.80, 0.90), smoothstep(60.0, 205.0, weit) * 0.72); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}` }))); m.renderOrder = -7;
  }
  { const m = far(new THREE.Mesh(new THREE.PlaneGeometry(B, T), new THREE.MeshBasicMaterial({ map: platzbild(FONT), transparent: true }))); m.rotation.x = -Math.PI / 2; m.renderOrder = -4; }

  /* ---------- Alles, was steht. `steht` wirft einen echten Schatten, `fern` nicht. ---------- */
  const steht = [], fern = [], blatt = [];
  for (const [x, z, h, n, d] of [[15.5, -20.5, 7.4, 1.8, 2.6], [19, -16.5, 8.4, 2.2, 0.4], [17.2, -2, 7.2, 1.5, 2.2], [23, -23, 6.6, 1.6, 5.4], [26, -14, 9, 2, 1.2], [31, -24, 7.6, 2.4, 0.2], [-15.6, -16.8, 6.6, 1.9, 3.9], [-15.2, 9.5, 7.2, 1.8, 2.9], [22, 4, 8, 1.6, 0.9], [35, -9, 8.6, 1.5, 2]]) steht.push(...palme(x, z, h, n, d, blatt));
  // Schiedsrichterstuhl aus Holz mit Schirm
  { const x = -8.1, z = -0.2, m = at(x, 0, z, 0, Math.PI / 2), q = (geo, color, ...a) => steht.push({ geo, color, m: m.clone().multiply(at(...a)) });
    for (const s of [-1, 1]) for (const k of [-1, 1]) q(kasten(0.09, 2.05, 0.09), WEISS, s * 0.42, 1.0, k * 0.34, -k * 0.1); for (let i = 0; i < 6; i++) q(kasten(0.76, 0.06, 0.1), HOLZ, 0, 0.3 + i * 0.29, 0.49 - i * 0.03);
    q(kasten(1.0, 0.1, 0.8), HOLZ, 0, 2.01, 0); q(kasten(0.95, 0.72, 0.08), HOLZ, 0, 2.42, -0.4); q(kasten(0.72, 0.06, 0.3), HOLZ, 0, 1.56, 0.44); for (const s of [-1, 1]) q(kasten(0.07, 0.06, 0.7), WEISS, s * 0.46, 2.42, 0); steht.push(...schirm(x - 0.62, z, 0xff7a5a, WEISS, 0, 0, 4.1, 1.25)); }
  // Baenke mit Handtuch, Kuehlbox
  for (const [x, z, f] of [[-9.4, 3.7, 0x2fa9c9], [-9.4, -4.6, 0xff7a5a]]) { for (const k of [-1, 1]) steht.push({ geo: kasten(0.6, 0.46, 0.1), color: WEISS, m: at(x, 0.23, z + k * 0.9) }, { geo: kasten(0.08, 0.95, 0.1), color: WEISS, m: at(x - 0.32, 0.5, z + k * 0.9, 0, 0, 0.12) }); for (let i = 0; i < 3; i++) steht.push({ geo: kasten(0.17, 0.06, 2.2), color: HOLZ, m: at(x - 0.19 + i * 0.2, 0.49, z) }, { geo: kasten(0.05, 0.13, 2.2), color: HOLZ, m: at(x - 0.33 - i * 0.022, 0.62 + i * 0.17, z, 0, 0, 0.12) }); steht.push({ geo: kasten(0.64, 0.03, 0.6), color: f, m: at(x, 0.535, z + 0.45) }, { geo: kasten(0.03, 0.5, 0.6), color: f, m: at(x - 0.3, 0.78, z + 0.45, 0, 0, 0.12) }, { geo: kasten(0.62, 0.42, 0.42), color: 0xf4574a, m: at(x, 0.21, z - 1.75) }, { geo: kasten(0.66, 0.1, 0.46), color: WEISS, m: at(x, 0.46, z - 1.75) }); }
  // Netzpfosten aus Holz
  for (const s of [-1, 1]) steht.push({ geo: rohr(0.09, 0.1, 1.16, 12), color: HOLZ, m: at(s * 6.46, 0.58, 0) }, { geo: kugel(10), color: WEISS, m: at(s * 6.46, 1.18, 0, 0, 0, 0, 0.12, 0.09, 0.12) });
  // Niedriger Zaun aus Pfosten und Tau, hinten mit Wimpeln. Ueber ihn schaut man aufs Meer.
  { const eck = [[-12.7, 13], [-12.7, -17.4], [12.7, -17.4], [12.7, 13]], W = [0xff6a4d, 0xffc62e, 0x2fc0b4, WEISS, 0x3d8bff]; let n = 0;
    for (let i = 0; i < 3; i++) { const a = V(eck[i][0], 0, eck[i][1]), b = V(eck[i + 1][0], 0, eck[i + 1][1]), l = a.distanceTo(b), N = Math.round(l / 2.9), hin = b.clone().sub(a).normalize(), ry = Math.atan2(-hin.z, hin.x);
      for (let j = 0; j <= N; j++) { const p = a.clone().lerp(b, j / N); if (j < N || i === 2) steht.push({ geo: rohr(0.075, 0.09, 1.0, 9), color: HOLZ2, m: at(p.x, 0.5, p.z, 0, 0, Math.sin(j * 7) * 0.04) }, { geo: rohr(0.085, 0.08, 0.07, 9), color: WEISS, m: at(p.x, 1.0, p.z) }); if (j === N) continue;
        const e = a.clone().lerp(b, (j + 1) / N), S = 6, tau = (k, y, tief) => p.clone().lerp(e, k).setY(y - tief * 4 * k * (1 - k)); for (const [y, tief] of [[0.88, 0.16], [0.5, 0.12]]) for (let k = 0; k < S; k++) steht.push(stange(tau(k / S, y, tief), tau((k + 1) / S, y, tief), 0.022, 0xf0e2c0));
        if (i === 1) for (let k = 0; k < 6; k++) { const o = tau((k + 0.5) / 6, 0.88, 0.16), g = new THREE.BufferGeometry().setFromPoints([V(-0.15, 0, 0.02), V(0, -0.32, 0.05), V(0.15, 0, 0.02)]); g.computeVertexNormals(); fern.push({ geo: g, color: W[n++ % 5], m: at(o.x, o.y, o.z, 0, ry) }); } } } }
  // Zuschauerplaetze rechts, Strandtuecher, Bretter, Ball
  for (const [z, a] of [[-11.6, 0x2fa9c9], [-7.4, 0xff7a5a], [-3.2, 0xffc23a]]) steht.push(...schirm(15.0, z - 0.95, a, WEISS, 0.12, 1.2), ...liege(14.3, z, a));
  const tuch = (x, z, a, b, dreh) => { for (let i = 0; i < 7; i++) fern.push({ geo: new THREE.PlaneGeometry(0.98, 0.29), color: i % 2 ? a : b, m: at(x, 0.02, z, 0, dreh).multiply(at(0, 0, (i - 3) * 0.29, -Math.PI / 2)) }); };
  tuch(-14.6, -10.4, 0xff6a8a, WEISS, 1.2); tuch(-15.4, -7.6, 0x3d8bff, 0xffe27a, 1.5); tuch(14.6, 1.6, 0x2fc0b4, WEISS, 1.5); tuch(9.6, -20.2, 0xffc23a, WEISS, 0.3);
  steht.push(...schirm(-15.6, -9, 0xffc23a, WEISS, 0.16, -1.1), ...brett(11.6, -19.4, 0xff6a4d, 0xffd66a, 0.35, 0.08), ...brett(12.5, -19.6, 0x2fc0b4, WEISS, 0.1, -0.05, 1.35), ...brett(13.4, -19.4, 0x3d6fe0, 0xffc23a, -0.2, 0.06));
  for (let i = 0; i < 6; i++) steht.push({ geo: new THREE.SphereGeometry(0.27, 4, 8, i * Math.PI / 3, Math.PI / 3), color: [0xff5a4a, WEISS, 0x2f8fe0, WEISS, 0xffc62e, WEISS][i], m: at(-13.9, 0.26, -13.4, 0.5, 0.4, 0.3) });
  // Strandbar mit Strohdach
  { const x = 21, z = -9, m = at(x, 0, z, 0, -0.45), q = (geo, color, ...a) => steht.push({ geo, color, m: m.clone().multiply(at(...a)) }); for (const s of [-1, 1]) for (const k of [-1, 1]) q(rohr(0.09, 0.11, 2.7, 8), HOLZ2, s * 1.9, 1.35, k * 1.25);
    for (let i = 0; i < 9; i++) q(kasten(0.4, 1.05, 0.08), i % 2 ? HOLZ : 0xd09a63, -1.68 + i * 0.42, 0.55, 1.25); q(kasten(4.2, 0.09, 0.6), 0xe8c08a, 0, 1.12, 1.3); for (const [y, r, h, f] of [[2.75, 3.5, 0.9, 0xd9b25e], [3.25, 2.7, 0.85, 0xe5c274], [3.75, 1.8, 0.85, 0xeccd84]]) q(new THREE.CylinderGeometry(r * 0.34, r, h, 14, 1), f, 0, y, 0, 0, 0, 0, 1, 1, 0.8); q(kasten(2.5, 0.5, 0.07), 0x1f8fa0, 0, 2.35, 1.42);
    for (const [k, f] of [[-1.2, 0xff6a4d], [-0.8, 0xffd23a], [0.9, 0x7ad04a], [1.3, 0xff8a3a]]) q(rohr(0.08, 0.06, 0.26, 8), f, k, 1.3, 1.35); }
  // Rettungsturm
  { const x = 17.6, z = -21.5, m = at(x, 0, z, 0, 0.3), q = (geo, color, ...a) => steht.push({ geo, color, m: m.clone().multiply(at(...a)) }); for (const s of [-1, 1]) for (const k of [-1, 1]) q(kasten(0.13, 1.9, 0.13), WEISS, s * 0.95, 0.95, k * 0.8, k * -0.07, 0, s * 0.07); q(kasten(2.4, 0.12, 2.1), HOLZ, 0, 1.9, 0); q(kasten(1.7, 1.35, 1.3), WEISS, 0, 2.6, -0.2); q(kasten(1.72, 0.34, 1.32), 0xf4483a, 0, 2.3, -0.2); q(kasten(1.1, 0.6, 0.06), 0x2b5f7a, 0, 2.86, 0.47); q(kasten(2.3, 0.12, 1.9), 0xf4483a, 0, 3.35, -0.1, 0.1); for (let i = 0; i < 5; i++) q(kasten(0.7, 0.06, 0.2), HOLZ, 0, 0.3 + i * 0.36, 1.75 - i * 0.16); }
  // Steg mit Ruderboot
  { const a = V(-15, 0.34, -21), b = V(-27, 0.3, -46), hin = b.clone().sub(a), l = hin.length(), ry = Math.atan2(hin.x, hin.z), N = 44; for (let i = 0; i < N; i++) { const p = a.clone().lerp(b, i / N); steht.push({ geo: kasten(1.9, 0.07, l / N * 0.86), color: i % 3 ? HOLZ : 0xcf9d66, m: at(p.x, 0.36 + senkt(p.x, p.z), p.z, 0, ry) }); if (i % 6 === 0) for (const s of [-1, 1]) steht.push({ geo: rohr(0.1, 0.1, 1.5, 7), color: HOLZ2, m: at(p.x, senkt(p.x, p.z), p.z, 0, ry).multiply(at(s * 0.98, 0.2, 0)) }); } }
  // Kleine Anzeigetafel aus Holz
  { const m = at(-9.6, 2.35, -18.9, 0, 0.3); for (const s of [-1, 1]) steht.push({ geo: rohr(0.09, 0.1, 3.1, 8), color: HOLZ2, m: m.clone().multiply(at(s * 2.35, -0.8, -0.1)) }); steht.push({ geo: kasten(5.5, 1.6, 0.12), color: HOLZ, m: m.clone().multiply(at(0, 0, -0.08)) }); const t = far(new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({ map: tafelTex }))); t.applyMatrix4(m); }
  // Buesche an den Duenen
  for (let i = 0; i < 26; i++) { const x = 15.5 + zufall() * 24, z = -21 + zufall() * 30, f = zufall(); if (Math.hypot(x - 21, z + 9) < 4 || x < 17 && z > -14) continue; for (let k = 0; k < 4; k++) fern.push({ geo: kugel(7), color: [0x4f9f48, 0x6db24c, 0x3d8a44, 0x86c257][(i + k) % 4], m: at(x + (zufall() - 0.5) * 1.3, 0.2 + zufall() * 0.25, z + (zufall() - 0.5) * 1.1, 0, 0, 0, 0.45 + f * 0.4, 0.4 + f * 0.35, 0.45 + f * 0.4) }); }
  // Inseln und die Landzunge rechts
  fern.push(huegel(-66, -140, 30, 14, 11, 0.42, 0.2, 1), huegel(-36, -150, 14, 9, 5.5, 0.48, 0, 4), huegel(70, -78, 34, 19, 11, 0.24, 0.35, 2.2), huegel(104, -96, 34, 24, 18, 0.36, 0.2, 5), huegel(-150, 18, 13, 28, 11, 0.45, 0, 3), huegel(-140, -46, 9, 15, 7, 0.55, 0, 6), huegel(66, -20, 24, 26, 9, 0.18, 0, 7), huegel(74, 26, 26, 30, 11, 0.2, 0, 8));
  for (const [x, z, s] of [[37, -56, 1.6], [34.4, -58.5, 1], [40, -53, 1.2], [-21, -31, 0.7], [-22.4, -30, 0.45]]) fern.push({ geo: new THREE.IcosahedronGeometry(s, 1), color: 0x9a8470, m: at(x, senkt(x, z) + 0.05, z, x, z, 1, 1.4, 0.9, 1.1) });

  const geoS = fuege(steht), geoB = blattNetz(blatt); far(new THREE.Mesh(geoS, paint)); far(new THREE.Mesh(fuege(fern), paint));
  const laub = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); laub.onBeforeCompile = (s) => { s.uniforms.t = time; s.vertexShader = 'attribute float weht; uniform float t;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float a = t * 1.15 + position.x * 0.45 + position.z * 0.3; transformed += vec3(sin(a) * 0.035, sin(a * 1.7 + weht) * 0.05, cos(a * 0.8) * 0.03) * weht; }'); }; far(new THREE.Mesh(geoB, laub));
  // Schatten: dieselben Formen, flach auf den Sand gedrueckt, in derselben Richtung wie bei den Figuren
  const flach = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 255, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: `void main(){ vec3 p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x + p.y * ${SUN.x.toFixed(3)}, 0.012, p.z + p.y * ${SUN.z.toFixed(3)}, 1.0); }`, fragmentShader: 'void main(){ gl_FragColor = vec4(0.20, 0.10, 0.13, 0.36); }' });
  for (const g of [geoS, geoB]) { const m = far(new THREE.Mesh(g, flach)); m.renderOrder = 1; }

  /* ---------- Was sich bewegt: Segelboote, Ruderboot, Moewen ---------- */
  const boote = [];
  const boot = (x, z, s, a, b, tempo, quer = false) => { const p = [{ geo: kugel(12), color: WEISS, m: at(0, 0.1, 0, 0, 0, 0, 2.2, 0.5, 0.65) }, { geo: rohr(0.05, 0.06, 5.4, 6), color: 0x8a6a4a, m: at(0.2, 2.9, 0) }]; for (const [f, l] of [[a, [[0.05, 0.7], [0.05, 5.5], [-2.2, 0.8]]], [b, [[0.4, 0.8], [0.35, 4.6], [2.0, 0.7]]]]) { const g = new THREE.BufferGeometry().setFromPoints(l.map(([q, y]) => V(q, y, 0))); g.computeVertexNormals(); p.push({ geo: g, color: f }); } const m = far(new THREE.Mesh(fuege(p), paint)); m.scale.setScalar(s); boote.push({ m, x, z, tempo, quer, n: boote.length }); };
  boot(-8, -88, 1.5, 0xff6a4d, WEISS, 0.35); boot(24, -112, 1.6, WEISS, 0xffc23a, -0.3); boot(-52, -66, 1.3, WEISS, 0x3d8bff, 0.25); boot(-74, 6, 1.5, 0xffc23a, WEISS, 0.3, true); boot(-60, -34, 1.2, WEISS, 0xff6a4d, -0.2, true);
  const kahn = far(new THREE.Mesh(fuege([{ geo: new THREE.SphereGeometry(1, 14, 7, 0, 6.2832, Math.PI / 2, Math.PI / 2), color: 0xe8504a, m: at(0, 0.32, 0, 0, 0, 0, 0.62, 0.5, 1.6) }, { geo: new THREE.CircleGeometry(1, 18), color: 0x7a4a2a, m: at(0, 0.2, 0, -Math.PI / 2, 0, 0, 0.55, 1.5, 1) }, { geo: kasten(1.1, 0.06, 0.3), color: HOLZ, m: at(0, 0.32, 0.2) }]), paint));
  const vp = [], vn = [], vf = []; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) for (const [x, z, k] of [[0, -0.28, 0], [0, 0.22, 0], [0.62, 0.02, 0.6], [0.62, 0.02, 0.6], [0.62, -0.26, 0.6], [0, -0.28, 0], [0.62, -0.26, 0.6], [0.62, 0.02, 0.6], [1.35, 0.2, 1]]) { vp.push(x * s, 0, z); vn.push(i, k); vf.push(k > 0.9 ? 0.25 : 1); }
  const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); vg.setAttribute('v', new THREE.Float32BufferAttribute(vn, 2)); vg.setAttribute('hell', new THREE.Float32BufferAttribute(vf, 1));
  const moewen = far(new THREE.Mesh(vg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u, vertexShader: `attribute vec2 v; attribute float hell; uniform float t; varying float h; void main(){ h = hell; float n = v.x, w = t * (0.16 + n * 0.013) + n * 1.9, r = 13.0 + n * 3.2, segelt = smoothstep(-0.2, 0.5, sin(t * 0.7 + n * 2.0)); vec3 p = position; p.y += v.y * (0.28 + sin(t * 8.5 + n) * 0.55 * segelt); float a = -w; p = vec3(p.x * cos(a) + p.z * sin(a), p.y, -p.x * sin(a) + p.z * cos(a));
      p += vec3(cos(w) * r - 12.0 + n * 5.0, 5.2 + n * 0.75 + sin(t * 0.6 + n) * 0.6, sin(w) * r * 0.7 - 42.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`, fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(mix(vec3(0.25, 0.28, 0.34), vec3(0.98), h), 1.0); }' }))); moewen.frustumCulled = false;

  /* ---------- Die paar Leute ---------- */
  const zu = (x, z, tx = 0, tz = -2) => Math.atan2(x - tx, z - tz), leute = [], hin = (o, art, x, y, z, d = zu(x, z)) => { const s = new Statist(gruppe, o, art, x, y, z, d); leute.push(s); return s; }, S1 = 0xf2b98f, S2 = 0x7d4a30, S3 = 0xc98a5e;
  hin({ shirt: WEISS, zwei: 0x2fa9c9, bottom: 0x2fa9c9, skin: S1, hair: 0xb8bec9, frisur: 0, extra: 'sonnenbrille', muster: 0 }, 'sitzt', -8.05, 1.56, -0.2, -Math.PI / 2);
  hin({ shirt: 0xff7a5a, zwei: 0xffe27a, bottom: WEISS, skin: S3, hair: 0x2a1b14, frisur: 1, extra: 'sonnenbrille', muster: 2 }, 'sitzt', 14.1, -0.06, -11.6, Math.PI / 2); hin({ statur: 'zart', shirt: 0x2fc0b4, zwei: WEISS, bottom: 0x2fc0b4, skin: S1, hair: 0xe0b04e, frisur: 3, muster: 1 }, 'sitzt', 14.1, -0.06, -7.4, Math.PI / 2);
  const stehen = [hin({ statur: 'zart', shirt: 0xffc23a, zwei: WEISS, bottom: 0xff6a8a, skin: S2, hair: 0x2a1b22, frisur: 8, muster: 1 }, 'steht', 6.6, 0, -18.6), hin({ shirt: 0x3d8bff, zwei: WEISS, bottom: 0xf0dcae, skin: S1, hair: 0x7a4526, frisur: 5, extra: 'muetze', head: 0xff6a4d, muster: 2 }, 'steht', 7.7, 0, -18.9), hin({ statur: 'zart', shirt: 0xff6a8a, zwei: WEISS, bottom: 0x3d8bff, skin: S1, hair: 0xc2452d, frisur: 2, muster: 1 }, 'steht', -13.9, 0, -5.2)];
  hin({ shirt: 0xf7fafe, zwei: 0xff7a5a, bottom: 0x1f8fa0, skin: S3, hair: 0x1f1720, frisur: 6, muster: 0 }, 'steht', 20.7, 0, -9.6, 0.9);      // hinter der Bar
  hin({ shirt: 0xffc23a, zwei: WEISS, bottom: 0x1f8fa0, head: 0xff7a5a, skin: S2, hair: 0x1f1720, extra: 'muetze' }, 'steht', -4.6, 0, -16.4);      // Ballkind hinten
  const kind = hin({ shirt: 0xffc23a, zwei: WEISS, bottom: 0x1f8fa0, head: 0xff7a5a, skin: S1, hair: 0xe0b04e, extra: 'muetze' }, 'hockt', 7.35, 0, 0.1, Math.PI / 2);      // Ballkind am Netz

  let zeit = 0;
  return {
    bild(dt, jubel, ballOrt, kamera) {
      zeit += dt; himmel.position.copy(kamera.position);      // sonst schneidet die Kamera im Vorspann ein Loch hinein
      for (const p of leute) p.schau(dt, ballOrt);
      stehen.forEach((p, i) => { p.mesh.position.y = jubel > 0.35 ? 0.3 * Math.min(1, jubel) * Math.abs(Math.sin(zeit * 6.4 + i * 1.3)) : p.mesh.position.y * Math.exp(-dt * 12); });      // wer steht, huepft beim Jubeln
      kind.mesh.visible = kamera.x < 5 || Math.abs(kamera.z) > 4;      // im Menue saesse es sonst vor der Kamera
      for (const b of boote) { const w = zeit * 0.012 * Math.sign(b.tempo) + b.n, weg = Math.sin(w) * 27 * Math.abs(b.tempo), vor = Math.cos(w) * b.tempo, x = b.x + (b.quer ? 0 : weg), z = b.z + (b.quer ? weg : 0); b.m.position.set(x, senkt(x, z) + Math.sin(zeit * 0.9 + b.n * 2) * 0.12, z);      // quer: faehrt links vor dem Platz, damit man im Menue die Segel von der Seite sieht
        b.m.rotation.set(Math.sin(zeit * 0.7 + b.n) * 0.05, (vor < 0 ? Math.PI : 0) - (b.quer ? Math.PI / 2 : 0), Math.sin(zeit * 0.8 + b.n) * 0.035); }
      kahn.position.set(-18.6, 0.02 + Math.sin(zeit * 1.1) * 0.05, -32.5); kahn.rotation.set(Math.sin(zeit * 0.9) * 0.04, 0.45, Math.sin(zeit * 1.2) * 0.07);
    },
  };
}
