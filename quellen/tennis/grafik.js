// Alles, was man sieht: Arena, Publikum, Licht, Effekte. Figuren stehen in figur.js.
// Fuers Handy gebaut: Das Publikum sind vorgerenderte Bildchen, Schatten sind
// flachgedrueckte Figuren, und die Aufloesung passt sich der Leistung an.
const THREE = window.THREE;
import { Athlete, Statist, SUN } from './figur.js';
import { LEICHT, film, bemalt, bild } from './leicht.js';
import { baueStrand } from './strand.js';
export { Athlete };

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
const FONT = '"Avenir Next Condensed", "Arial Narrow", "Roboto Condensed", "Liberation Sans Narrow", Arial, sans-serif';

export const renderer = new THREE.WebGLRenderer({ canvas: buehne.querySelector('#c'), antialias: true, stencil: true, powerPreference: 'high-performance' });
export const scene = new THREE.Scene(); let flut, himmelslicht;
export const camera = new THREE.PerspectiveCamera(48, 1, 0.4, 220);
const FAR = 1;                 // Ebene 1: Arena. Die Videowand filmt nur Ebene 0 (Platz und Figuren).
camera.layers.enable(FAR);
// Alles, was sich bewegt. Beim Splitscreen dreht die zweite Haelfte nur diese Gruppe um: So sehen beide Seiten dieselbe Arena,
// die nur in eine Richtung gebaut ist.
export const bewegt = new THREE.Group(); scene.add(bewegt);
// Es gibt zwei Orte: das Stadion (alles in dieser Datei) und den Strand (strand.js). Gezeigt wird immer nur einer, siehe setzeOrt().
// Netz, Ball, Figuren und Effekte haengen direkt an der Szene und sind ueberall dieselben.
const stadion = new THREE.Group(); scene.add(stadion); let hierhin = stadion;
const far = (m) => { m.layers.set(FAR); hierhin.add(m); return m; };
// Spiegelbild unter dem Boden
const gespiegelt = (m) => { const k = new THREE.Mesh(m.geometry, m.material); m.updateMatrix(); k.matrixAutoUpdate = false; k.matrix.makeScale(1, -1, 1).multiply(m.matrix); k.renderOrder = -5; far(k); return m; };

/* ---------- Hilfen ---------- */
function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function merge(parts) {
  const pos = [], nor = [], col = [], n3 = new THREE.Matrix3(), v = V();
  for (const { geo, color, m = new THREE.Matrix4() } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, c = C(color);
    n3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// Kasten mit weichen Kanten
function rund(w, h, d) { const k = Math.min(w, h, d) * 0.28, f = new THREE.Shape(), a = w / 2 - k, b = h / 2 - k; f.moveTo(-a, -h / 2 + k); f.lineTo(a, -b); f.lineTo(a, b); f.lineTo(-a, b); f.closePath(); const g = new THREE.ExtrudeGeometry(f, { depth: Math.max(0.001, d - 2 * k), bevelEnabled: true, bevelThickness: k, bevelSize: k, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -Math.max(0.001, d - 2 * k) / 2); return g; }
const paint = LEICHT ? bemalt() : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const nacht = LEICHT ? paint : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0x6a78b4 });
const mapMat = (map, opts = {}) => LEICHT ? bild(map, opts) : new THREE.MeshBasicMaterial({ map, ...opts });
const glowTex = canvasTexture(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.5)'); r.addColorStop(0.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});
function glow(color, size, opacity = 1, depthTest = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity, transparent: true, depthWrite: false, depthTest, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); scene.add(s); return s;
}
// Eigenes Zeichen des Spiels: Ball mit Schwung
function emblem(g, x, y, r, fg, bg) {
  g.save(); g.translate(x, y); g.fillStyle = fg; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = bg; g.lineWidth = r * 0.17; g.lineCap = 'round';
  g.beginPath(); g.arc(-r * 1.05, -r * 0.2, r * 1.05, -0.75, 0.95); g.stroke(); g.beginPath(); g.arc(r * 1.05, r * 0.2, r * 1.05, Math.PI - 0.75, Math.PI + 0.95); g.stroke(); g.restore();
}

/* ---------- Licht, Himmel ---------- */
{
  const a = new THREE.HemisphereLight(0xdfeaff, 0x5d86a8, 1.7), k = new THREE.DirectionalLight(0xfff8ec, 2.55); k.position.set(-6, 16, 11);      // Flutlicht: weiss von oben, blau aus dem Schatten
  for (const l of [a, k]) { l.layers.enableAll(); scene.add(l); } flut = k; himmelslicht = a;
}
const time = { value: 0 };
const sky = far(new THREE.Mesh(new THREE.SphereGeometry(180, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: time },
  vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 d; uniform float t;
    float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main(){ vec3 n = normalize(d); if (n.y < 0.0) { gl_FragColor = vec4(0.010, 0.016, 0.055, 1.0); return; } float y = max(n.y, 0.0), a = atan(n.x, -n.z);
      vec3 c = mix(vec3(0.80, 0.34, 0.24), vec3(0.34, 0.12, 0.40), smoothstep(0.03, 0.15, y)); c = mix(c, vec3(0.08, 0.08, 0.33), smoothstep(0.12, 0.27, y)); c = mix(c, vec3(0.025, 0.035, 0.16), smoothstep(0.34, 0.8, y));
      vec2 q = vec2(a * 3.6 + t * 0.008, y * 9.0); float f = n2(q) * 0.55 + n2(q * 2.1 + 3.0) * 0.28 + n2(q * 4.3 + 9.0) * 0.17;
      c = mix(c, mix(vec3(0.30, 0.10, 0.32), vec3(0.16, 0.12, 0.40), smoothstep(0.08, 0.30, y)), smoothstep(0.42, 0.62, f) * 0.75); vec2 g = vec2(a * 60.0, y * 90.0); c += step(0.985, h(floor(g))) * smoothstep(0.4, 0.05, length(fract(g) - 0.5)) * smoothstep(0.28, 0.6, y) * 0.8; gl_FragColor = vec4(c, 1.0); }` })));
sky.renderOrder = -10;
if (!LEICHT) {                     // Verlauf und Wolken einmal ausrechnen, das spart Akku. Nur die Sterne entstehen weiter pro Bildpunkt, sonst waeren sie unscharf.
  const rt = new THREE.WebGLRenderTarget(1024, 512, { depthBuffer: false }), S = new THREE.Scene(), alt = sky.material, sterne = 'vec2 g = vec2(a * 60.0, y * 90.0);', [vorn, hinten] = alt.fragmentShader.split(sterne);
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 k; void main(){ k = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: vorn.replace('varying vec3 d;', 'varying vec2 k;').replace(/vec3 n = normalize\(d\);.*?a = atan\(n\.x, -n\.z\);/, 'float y = k.y, a = (k.x - 0.5) * 6.28318;') + ' gl_FragColor = vec4(c, 1.0); }' }));
  q.frustumCulled = false; S.add(q); renderer.setRenderTarget(rt); renderer.render(S, camera); renderer.setRenderTarget(null); q.geometry.dispose(); q.material.dispose();
  sky.material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { wolken: { value: rt.texture } }, vertexShader: alt.vertexShader,
    fragmentShader: `varying vec3 d; uniform sampler2D wolken; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    void main(){ vec3 n = normalize(d); if (n.y < 0.0) { gl_FragColor = vec4(0.010, 0.016, 0.055, 1.0); return; } float y = n.y, a = atan(n.x, -n.z); vec3 c = texture2D(wolken, vec2(a / 6.28318 + 0.5, y)).rgb; ${sterne}${hinten}` }); alt.dispose();
}
if (LEICHT) {                      // Wolken einmal ausrechnen, danach nur noch ein Bild, und zuletzt zeichnen
  const rt = new THREE.WebGLRenderTarget(1024, 256, { wrapS: THREE.RepeatWrapping, depthBuffer: false }), S = new THREE.Scene(), alt = sky.material;
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: alt.uniforms, vertexShader: 'varying vec2 k; void main(){ k = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: alt.fragmentShader.replace('varying vec3 d;', 'varying vec2 k;').replace('vec3 n = normalize(d); float y = max(n.y, 0.0), a = atan(n.x, -n.z);', 'float y = k.y, a = (k.x - 0.5) * 6.28318;') }));
  q.frustumCulled = false; S.add(q); renderer.setRenderTarget(rt); renderer.render(S, camera); renderer.setRenderTarget(null); q.geometry.dispose(); q.material.dispose();
  const g = sky.geometry = new THREE.SphereGeometry(180, 48, 24), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.25 - uv.getX(i), Math.max(0, p.getY(i) / 180));
  sky.material = bild(rt.texture, { side: THREE.BackSide, depthWrite: false }); sky.renderOrder = 10;
}

const crowdU = { t: time, cheer: { value: 0 }, map: { value: null }, blau: { value: 0 }, rot: { value: 0 }, takt: { value: -1 }, welle: { value: -1 } };      // blau, rot: wie laut die beiden Fanlager sind
/* ---------- Platz ---------- */
// Der Boden glaenzt: Er liegt leicht durchsichtig ueber einer auf den Kopf gestellten Kopie von Figuren, Bande und LED-Tafeln.
// Je flacher der Blick, desto staerker der Spiegel. Dazu matte Lichter der Scheinwerfer und bei der Show wandernde Spots.
const show = { t: time, an: { value: 0 }, farbe: { value: C(0x4a90ff) } };      // Lichtshow: 0 normales Flutlicht, 1 die Kegel wandern
function glaenze(m) {
  m.transparent = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { zeit: time, an: show.an, spot: show.farbe });
    s.vertexShader = 'varying vec3 ort;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ort = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = 'varying vec3 ort; uniform float zeit, an; uniform vec3 spot;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `vec3 r = normalize(ort - cameraPosition); float flach = 1.0 + r.y; r.y = -r.y; float gl = 0.0;
      gl += pow(max(dot(r, normalize(vec3(-13.6, 13.3, -12.5) - ort)), 0.0), 34.0); gl += pow(max(dot(r, normalize(vec3(0.0, 13.0, -20.2) - ort)), 0.0), 34.0); gl += pow(max(dot(r, normalize(vec3(13.6, 13.3, -12.5) - ort)), 0.0), 34.0);
      outgoingLight += vec3(0.55, 0.78, 1.0) * gl * 0.34;
      if (an > 0.01) for (int i = 0; i < 4; i++) { float k = float(i), w = zeit * (0.7 + 0.13 * k) + k * 1.7; vec2 q = ort.xz - vec2(sin(w) * 5.5, cos(w * 0.83 + k) * 10.0 - 1.0); outgoingLight += (i < 2 ? spot : vec3(0.9)) * exp(-dot(q, q) * 0.22) * an * 0.55; }
      diffuseColor.a = mix(0.93, 0.60, smoothstep(0.55, 1.0, flach));\n #include <opaque_fragment>`);
  };
}
const W = 34, D = 52, COURT = '#1a78f2', GRASS = '#2b2a86';      // Hartplatz: leuchtend blau, aussen tiefes Violett
{
  const lineBoxes = [];
  for (const s of [-1, 1]) lineBoxes.push([0.1, 23.87, s * 5.485, 0], [0.09, 23.8, s * 4.115, 0], [11.07, 0.13, 0, s * 11.885], [8.23, 0.09, 0, s * 6.4], [0.09, 0.32, 0, s * 11.7]);
  lineBoxes.push([0.09, 12.8, 0, 0]);
  const map = canvasTexture(1024, 1566, (g, w, h) => {
    const X = (x) => (x / W + 0.5) * w, Z = (z) => (z / D + 0.5) * h, u = w / W;
    g.fillStyle = GRASS; g.fillRect(0, 0, w, h);
    // Grafik im Auslauf: schraege Bahnen, grosses Zeichen und Schrift hinter den Grundlinien
    g.save(); g.globalAlpha = 0.55; for (const [x, b2, f] of [[-15, 2.2, '#3a35a8'], [-11.6, 0.7, '#4a45c8'], [8.4, 2.2, '#3a35a8'], [12.4, 0.7, '#4a45c8']]) for (const k of [-1, 1]) { g.fillStyle = f; g.beginPath(); g.moveTo(X(x), k < 0 ? 0 : h); g.lineTo(X(x + b2), k < 0 ? 0 : h); g.lineTo(X(x + b2 + 6), Z(0)); g.lineTo(X(x + 6), Z(0)); g.fill(); } g.restore();
    for (const k of [-1, 1]) { g.save(); g.translate(X(0), Z(k * 15.4)); if (k < 0) g.scale(1, 1); g.fillStyle = 'rgba(150,160,255,.30)'; g.font = `italic 900 ${2.9 * u}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BALL IM SPIEL', 0, 0, 15 * u); g.restore(); }
    g.fillStyle = '#171a55'; g.fillRect(X(-5.485) - 0.22 * u, Z(-11.885) - 0.22 * u, 11.41 * u, 24.21 * u);
    g.fillStyle = COURT; g.fillRect(X(-5.485), Z(-11.885), 10.97 * u, 23.77 * u);
    // Hartplatz: feine Koernung, abgespielte Stellen hinter der Grundlinie, Ballabdruecke
    const korn = g.getImageData(0, 0, w, h), q = korn.data; for (let i = 0; i < q.length; i += 4) { const n = (Math.random() - 0.5) * 15; q[i] += n; q[i + 1] += n; q[i + 2] += n; } g.putImageData(korn, 0, 0);
    const fleck = (x, z, rx, rz, farbe) => { g.save(); g.translate(X(x), Z(z)); g.scale(rx * u, rz * u); const k = g.createRadialGradient(0, 0, 0, 0, 0, 1); k.addColorStop(0, farbe); k.addColorStop(1, farbe.replace(/[\d.]+\)$/, '0)')); g.fillStyle = k; g.fillRect(-1, -1, 2, 2); g.restore(); };
    for (const s of [-1, 1]) { fleck(0, s * 12.2, 3.4, 1.0, 'rgba(210,228,255,.15)'); fleck(-1.5, s * 11.6, 1.6, 0.7, 'rgba(210,228,255,.1)'); }
    for (let i = 0; i < 130; i++) { const x = (Math.random() - 0.5) * 9, z = (Math.random() - 0.5) * 23; g.save(); g.translate(X(x), Z(z)); g.rotate((Math.random() - 0.5) * 0.7); g.fillStyle = `rgba(225,238,255,${0.05 + Math.random() * 0.1})`; g.beginPath(); g.ellipse(0, 0, 1.6, 3.2, 0, 0, 7); g.fill(); g.restore(); }
    // Flutlicht: vier Lichtkegel, zum Rand hin wird es Abend
    for (const [x, z] of [[-3.6, -6], [3.6, -6], [-3.6, 6], [3.6, 6]]) fleck(x, z, 8, 9, 'rgba(200,225,255,.17)');
    fleck(0, 2, 8, 12, 'rgba(255,250,230,.1)');
    const rand = g.createRadialGradient(0, 0, 0, 0, 0, 1); rand.addColorStop(0.45, 'rgba(3,10,38,0)'); rand.addColorStop(0.75, 'rgba(3,10,38,.42)'); rand.addColorStop(1, 'rgba(3,10,38,.8)'); g.save(); g.translate(X(0), Z(0)); g.scale(19 * u, 27 * u); g.fillStyle = rand; g.fillRect(-1, -1, 2, 2); g.restore();
    // Die Bande spiegelt sich im Boden, davor liegt ihr Schatten
    for (const s of [-1, 1]) { const b = g.createLinearGradient(X(s * 13.4), 0, X(s * 10.2), 0); b.addColorStop(0, 'rgba(70,200,255,.34)'); b.addColorStop(1, 'rgba(70,200,255,0)'); g.fillStyle = b; g.fillRect(Math.min(X(s * 13.4), X(s * 10.2)), Z(-19.6), 3.2 * u, h); }
    const v = g.createLinearGradient(0, Z(-19.6), 0, Z(-15.5)); v.addColorStop(0, 'rgba(70,200,255,.36)'); v.addColorStop(1, 'rgba(70,200,255,0)'); g.fillStyle = v; g.fillRect(X(-13.4), Z(-19.6), 26.8 * u, 4.1 * u);
    // Zarter Schein an den Linien
    g.save(); g.shadowColor = 'rgba(190,225,255,.8)'; g.shadowBlur = 9; g.fillStyle = 'rgba(235,245,255,.5)'; for (const [a, b, x, z] of lineBoxes) g.fillRect(X(x - a / 2), Z(z - b / 2), a * u, b * u); g.restore();
  });
  const boden = mapMat(map); if (!LEICHT) glaenze(boden); const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), boden); m.rotation.x = -Math.PI / 2; m.renderOrder = -4; stadion.add(m);
  stadion.add(new THREE.Mesh(merge(lineBoxes.map(([a, b, x, z]) => ({ geo: new THREE.PlaneGeometry(a, b), color: 0xffffff, m: at(x, 0.012, z, -Math.PI / 2) }))), new THREE.MeshBasicMaterial({ color: 0xffffff })));
}

/* ---------- Netz ---------- */
const netU = { hitX: { value: 0 }, bulge: { value: 0 } };
{
  const tex = canvasTexture(64, 64, (g) => { g.strokeStyle = 'rgba(12,54,84,.95)'; g.lineWidth = 7; g.strokeRect(0, 0, 64, 64); });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(92, 7);
  const bulge = (m) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, netU); s.vertexShader = 'uniform float hitX, bulge;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float q = (modelMatrix * vec4(position, 1.0)).x - hitX; transformed.z -= bulge * exp(-q * q * 0.8) * (0.5 - position.y) * 1.2;'); }; return m; };
  const net = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 0.96, 60, 4), bulge(new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }))); net.position.y = 0.48; scene.add(net);
  const logo = canvasTexture(128, 128, (g) => emblem(g, 64, 64, 58, 'rgba(235,255,255,.72)', 'rgba(20,130,150,.9)'));
  for (const x of [-5.7, 5.7]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.74, 6, 4), bulge(new THREE.MeshBasicMaterial({ map: logo, transparent: true, side: THREE.DoubleSide, depthWrite: false }))); l.position.set(x, 0.47, 0.01); scene.add(l); }
  scene.add(new THREE.Mesh(merge([{ geo: box(12.8, 0.09, 0.05), color: 0xffffff, m: at(0, 0.965, 0) }, { geo: box(0.07, 0.96, 0.03), color: 0xffffff, m: at(0, 0.48, 0) }, { geo: box(12.8, 0.05, 0.04), color: 0x123c66, m: at(0, 0.03, 0) }]), paint));
  stadion.add(new THREE.Mesh(merge([...[-1, 1].flatMap((s) => [{ geo: box(0.16, 1.14, 0.16), color: 0x1d4fb8, m: at(s * 6.46, 0.57, 0) }, { geo: box(0.2, 0.05, 0.2), color: 0xbfeff2, m: at(s * 6.46, 1.16, 0) }])]), paint));
}
export function netHit(x) { netU.hitX.value = x; netU.bulge.value = 0.5; }

/* ---------- LED-Baender ---------- */
const led = document.createElement('canvas'); led.width = 2048; led.height = 96;
const ledTex = new THREE.CanvasTexture(led); ledTex.colorSpace = THREE.SRGBColorSpace; ledTex.wrapS = THREE.RepeatWrapping; ledTex.anisotropy = 4;
let ledSpeed = 0.012;
const SEG = [['#1238a8', '#2f74ff'], ['#0a8f9c', '#22d3d6'], ['#e2571e', '#ff9a3c'], ['#1238a8', '#2f74ff'], ['#0a8f9c', '#22d3d6'], ['#1238a8', '#2f74ff'], ['#e2571e', '#ff9a3c'], ['#0a8f9c', '#22d3d6']];
export function board(text, hot = false) {
  tafel(null, hot ? text : '');
  const g = led.getContext('2d'), n = hot ? 4 : 8, w = 2048 / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = hot ? (i % 2 ? SEG[2] : SEG[0]) : SEG[i];
    const r = g.createLinearGradient(i * w, 0, (i + 1) * w, 0); r.addColorStop(0, a); r.addColorStop(0.75, b); r.addColorStop(1, a); g.fillStyle = r; g.fillRect(i * w, 0, w + 1, 96);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(i * w + w * 0.72, 0); g.lineTo(i * w + w * 0.8, 0); g.lineTo(i * w + w * 0.66, 96); g.lineTo(i * w + w * 0.58, 96); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(i * w - 6, 0); g.lineTo(i * w + 10, 0); g.lineTo(i * w - 8, 96); g.lineTo(i * w - 24, 96); g.fill();
    if (hot || i % 2) { g.font = `italic 900 62px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(text, (i + 0.48) * w, 51, w - 50); }
    else emblem(g, (i + 0.45) * w, 48, 32, '#fff', b);
  }
  g.fillStyle = 'rgba(0,20,40,.16)'; for (let y = 0; y < 96; y += 4) g.fillRect(0, y, 2048, 1);
  ledTex.needsUpdate = true; ledSpeed = hot ? 0.09 : 0.012;
}
const ledMat = mapMat(ledTex, { side: THREE.DoubleSide });

/* ---------- Die Schuessel: ein Profil, um den Platz gezogen ---------- */
const HXW = 13.4, HZB = -19.6, RC = 7, ZF = 25;                       // halbe Breite, hintere Wand, Eckradius, offenes Ende vorne
const PATH = [];
{
  const add = (x, z, nx, nz) => { const l = PATH.at(-1); PATH.push({ x, z, nx, nz, s: l ? l.s + Math.hypot(x - l.x, z - l.z) : 0 }); };
  const zc = HZB + RC, xc = HXW - RC;
  for (let i = 0; i <= 12; i++) add(-HXW, lerp(ZF, zc, i / 12), -1, 0);
  for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; add(-xc - RC * Math.cos(a), zc - RC * Math.sin(a), -Math.cos(a), -Math.sin(a)); }
  for (let i = 1; i <= 8; i++) add(lerp(-xc, xc, i / 8), HZB, 0, -1);
  for (let i = 1; i <= 10; i++) { const a = (1 - i / 10) * Math.PI / 2; add(xc + RC * Math.cos(a), zc - RC * Math.sin(a), Math.cos(a), -Math.sin(a)); }
  for (let i = 1; i <= 12; i++) add(HXW, lerp(zc, ZF, i / 12), 1, 0);
}
const LEN = PATH.at(-1).s;
function along(s, d) {                                                // Punkt auf dem Weg, um d nach aussen versetzt
  let i = 1; while (i < PATH.length - 1 && PATH[i].s < s) i++;
  const a = PATH[i - 1], b = PATH[i], t = clamp((s - a.s) / (b.s - a.s), 0, 1), nx = lerp(a.nx, b.nx, t), nz = lerp(a.nz, b.nz, t), l = Math.hypot(nx, nz);
  return { x: lerp(a.x, b.x, t) + nx / l * d, z: lerp(a.z, b.z, t) + nz / l * d, nx: nx / l, nz: nz / l };
}
function sweep(profile, uScale = 0) {                                 // profile: [[d, y, farbe], ...], je zwei Punkte eine Flaeche
  const pos = [], col = [], uv = [], nor = [];
  for (let j = 0; j < profile.length - 1; j++) {
    const [d0, y0, c0] = profile[j], [d1, y1, c1] = profile[j + 1]; if (c0 === null) continue;
    const a = C(c0), b = C(c1 === null ? c0 : profile[j][3] ?? c0), len = Math.hypot(d1 - d0, y1 - y0) || 1, nd = -(y1 - y0) / len, ny = (d1 - d0) / len;
    for (let i = 0; i < PATH.length - 1; i++) {
      const p = PATH[i], q = PATH[i + 1];
      const P = (o, d, y) => [o.x + o.nx * d, y, o.z + o.nz * d], N = (o) => [o.nx * nd, ny, o.nz * nd];
      const A = P(p, d0, y0), B2 = P(q, d0, y0), E = P(p, d1, y1), F = P(q, d1, y1);
      pos.push(...A, ...B2, ...E, ...B2, ...F, ...E); nor.push(...N(p), ...N(q), ...N(p), ...N(q), ...N(q), ...N(p));
      for (const c of [a, a, b, a, b, b]) col.push(c.r, c.g, c.b);
      const u0 = p.s * uScale, u1 = q.s * uScale; uv.push(u0, 0, u1, 0, u0, 1, u1, 0, u1, 1, u0, 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
const LOW = { d: 0.7, y: 1.95, rows: 9, dd: 0.92, dy: 0.44 }, TOP = { d: 9.6, y: 7.35, rows: 7, dd: 0.86, dy: 0.5 };
{
  const steps = (T, a, b) => { const p = []; for (let r = 0; r < T.rows; r++) { const d = T.d + r * T.dd, y = T.y + r * T.dy; p.push([d, y - T.dy, a], [d, y, b]); } p.push([T.d + T.rows * T.dd, T.y + (T.rows - 1) * T.dy, b]); return p; };
  const dl = LOW.d + LOW.rows * LOW.dd, yl = LOW.y + (LOW.rows - 1) * LOW.dy, dt = TOP.d + TOP.rows * TOP.dd, yt = TOP.y + (TOP.rows - 1) * TOP.dy;
  far(new THREE.Mesh(sweep([[0, 1.72, 0x2b6be0], [0, 1.95, 0x2b6be0], [0.18, 1.95, 0x0a1c44], [LOW.d, 1.5, 0x0a1c44]]), paint));
  // Die Bande ist eine LED-Wand: links blau, rechts rot, dazwischen laufen Lichtpfeile. Je lauter ein Fanlager, desto heller seine Seite.
  gespiegelt(far(new THREE.Mesh(sweep([[0, 0, 0xffffff], [0, 1.72, 0xffffff]], 1), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: time, blau: crowdU.blau, rot: crowdU.rot, cheer: crowdU.cheer, len: { value: LEN } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 u; uniform float t, blau, rot, cheer, len; void main(){ float k = u.x / len, m = smoothstep(0.40, 0.60, k), laut = max(cheer, mix(blau, rot, m)); vec3 a = mix(vec3(0.010, 0.10, 0.62), vec3(0.55, 0.012, 0.10), m), b = mix(vec3(0.05, 0.55, 1.0), vec3(1.0, 0.20, 0.16), m); float mitte = 1.0 - abs(m * 2.0 - 1.0); a = mix(a, vec3(0.012, 0.016, 0.10), mitte); b = mix(b, vec3(0.16, 0.14, 0.75), mitte);
      float r = k < 0.5 ? 1.0 : -1.0, p = fract(u.x * 0.42 * r - t * (0.10 + 0.5 * laut) * 1.0 + abs(u.y - 0.5) * 0.55), pf = smoothstep(0.0, 0.05, p) * smoothstep(0.34, 0.28, p), p2 = smoothstep(0.42, 0.45, p) * smoothstep(0.54, 0.50, p);
      vec3 c = a * (0.30 + 0.62 * u.y) + b * (pf * 0.17 + p2 * 0.10) * (0.6 + 1.5 * laut); vec2 z = fract(vec2(u.x * 14.0, u.y * 24.0)); c *= 0.86 + 0.14 * smoothstep(0.5, 0.2, length(z - 0.5)); c *= smoothstep(-0.02, 0.10, u.y); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}` }))));
  if (LEICHT) far(new THREE.Mesh(sweep([[LOW.d, 1.5, 0x0f3a55], [1.2, 1.5, 0x0f3a55]]), paint));      // die Raenge selbst malt raenge()
  else { far(new THREE.Mesh(sweep(steps(LOW, 0x274a78, 0x3b62a0)), nacht)); far(new THREE.Mesh(sweep(steps(TOP, 0x1c3460, 0x2a4a80)), nacht)); }
  far(new THREE.Mesh(sweep([[dl, yl, 0x18293c, 0x101c2b], [dl, 6.35, 0x101c2b], [dl - 0.9, 6.0, 0x1c3046]]), nacht));
  far(new THREE.Mesh(sweep([[dt, yt, 0x1b2f45], [dt, yt + 0.9, 0x5f7488], [dt + 0.3, yt + 0.9, 0x5f7488]]), nacht));
  far(new THREE.Mesh(sweep([[dl - 0.92, 6.02, 0xffffff], [dl - 0.98, 7.05, 0xffffff]], 1 / 29), ledMat));
  gespiegelt(far(new THREE.Mesh(sweep([[-0.03, 1.72, 0x8fe6ff], [-0.03, 1.88, 0x8fe6ff]]), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))));   // Leuchtstreifen
  const parts = [], AISLE = 7.4;
  for (let s = AISLE * 0.5; s < LEN; s += AISLE) {                    // Treppen, Tore, Gelaender
    if (!LEICHT) for (const T of [LOW, TOP]) for (let r = 0; r < T.rows; r++) { const p = along(s, T.d + (r + 0.5) * T.dd); parts.push({ geo: box(0.95, 0.06, T.dd * 0.98), color: r % 2 ? 0x8fa3b3 : 0xa7b8c5, m: at(p.x, T.y + r * T.dy + 0.03, p.z, 0, Math.atan2(p.nx, p.nz)) }); }
    const q = along(s + AISLE / 2, dl - 0.02); parts.push({ geo: box(1.7, 0.85, 0.1), color: 0x070d15, m: at(q.x, yl + 0.42, q.z, 0, Math.atan2(q.nx, q.nz)) });
  }
  for (let s = 1.2; s < LEN; s += 2.4) for (const [d, y] of [[0.16, 1.95], [dl - 0.75, 7.0]]) { const p = along(s, d), q = along(s + 1.2, d); parts.push({ geo: box(0.05, 0.5, 0.05), color: 0x9fb6c6, m: at(p.x, y + 0.25, p.z) }, { geo: box(2.42, 0.05, 0.05), color: 0xcfe0ea, m: at(q.x, y + 0.5, q.z, 0, Math.atan2(q.nx, q.nz)) }); }
  // Leuchtende Stufenkanten in den Aufgaengen und Lichtbalken unterm Dach: ein Lauflicht, das zum Fanlager passt
  const lp = [], lk = [], li = [], balken = (a, b, br, k, w) => { const d = b.clone().sub(a), q = V(-d.z, 0, d.x).normalize().multiplyScalar(br / 2), n = lp.length / 3; if (!q.lengthSq()) q.set(br / 2, 0, 0); for (const [o, v] of [[a, 0], [b, 1]]) for (const e of [-1, 1]) { lp.push(o.x + q.x * e, o.y + q.y * e, o.z + q.z * e); lk.push(k, lerp(w[0], w[1], v), e); } li.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); };
  for (let s = AISLE * 0.5; s < LEN; s += AISLE) for (const T of [LOW, TOP]) for (let r = 0; r < T.rows; r++) { const p = along(s, T.d + r * T.dd - 0.02), y = T.y + r * T.dy + 0.075, q = V(p.nz, 0, -p.nx).multiplyScalar(0.46); balken(V(p.x - q.x, y, p.z - q.z), V(p.x + q.x, y, p.z + q.z), 0.1, s / LEN, [r * 0.05, r * 0.05]); }
  // Dach: dunkle Unterseite, helle Traeger, offene Mitte
  const RO = dt + 2.2, YO = 13.2, RI = -1.2, YI = 15.4;
  far(new THREE.Mesh(sweep([[RO, YO, 0x35495e, 0x4d667e], [RI + 0.5, YI, 0x4d667e]]), nacht));
  far(new THREE.Mesh(sweep([[RI + 0.5, YI - 0.35, 0xc3d2dd], [RI, YI - 0.35, 0xdfe9f0], [RI, YI + 0.95, 0xf4f8fb], [RI + 0.9, YI + 0.95, 0xf4f8fb]]), nacht));
  for (let s = 2.5; s < LEN; s += 5.2) {
    const a = along(s, RO), b = along(s, RI + 0.5), l = Math.hypot(RO - RI, YI - YO), ry = Math.atan2(a.nx, a.nz), tilt = Math.atan2(YI - YO, RO - RI - 0.5);
    parts.push({ geo: box(0.34, 0.5, l), color: 0x6d8296, m: at((a.x + b.x) / 2, (YO + YI) / 2 - 0.35, (a.z + b.z) / 2, tilt, ry) }, { geo: box(0.7, 4.2, 0.7), color: 0x74889b, m: at(a.x - a.nx, YO - 2.1, a.z - a.nz, 0, ry) });
    balken(V(b.x, YI - 0.68, b.z), V(lerp(b.x, a.x, 0.92), lerp(YI, YO, 0.92) - 0.68, lerp(b.z, a.z, 0.92)), 0.2, s / LEN, [0, 1.6]);
    const c = along(s + 2.6, (RO + RI) / 2); parts.push({ geo: box(5.4, 0.22, 0.22), color: 0x5a6f83, m: at(c.x, (YO + YI) / 2 - 0.3, c.z, 0, Math.atan2(c.nx, c.nz)) });
  }
  far(new THREE.Mesh(merge(parts), nacht));
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(lk, 3)); g.setIndex(li);
    far(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: time, an: show.an, blau: crowdU.blau, rot: crowdU.rot, cheer: crowdU.cheer }, vertexShader: 'attribute vec3 k; varying vec3 v; void main(){ v = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 v; uniform float t, an, blau, rot, cheer; void main(){ float m = smoothstep(0.42, 0.58, v.x), laut = max(max(cheer, an), mix(blau, rot, m)), l = 0.42 + 0.25 * laut + (0.35 + 0.9 * laut) * pow(0.5 + 0.5 * sin(v.y * 5.0 - t * (1.6 + 3.0 * laut) + v.x * 26.0), 3.0); vec3 c = mix(vec3(0.05, 0.42, 1.0), vec3(1.0, 0.14, 0.20), m); c = mix(c, vec3(0.60, 0.25, 1.0), 1.0 - abs(m * 2.0 - 1.0)); gl_FragColor = vec4(c * l + 0.35 * l * l * smoothstep(0.7, 0.0, abs(v.z)), 1.0);\n#include <colorspace_fragment>\n}` }))); }
  // Lichtkante am Dach
  far(new THREE.Mesh(sweep([[RI - 0.02, YI + 0.1, 0xbfe6ff], [RI - 0.02, YI + 0.34, 0xbfe6ff]]), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
}

// Rueckwand mit Schwuengen und Zeichen
{
  const map = canvasTexture(1024, 128, (g, w, h) => { g.clearRect(0, 0, w, h); emblem(g, w / 2, 64, 48, '#fff', '#3a1f9e'); g.fillStyle = '#fff'; g.font = `italic 900 74px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'right'; g.fillText('BALL IM', w / 2 - 74, 68); g.textAlign = 'left'; g.fillText('SPIEL', w / 2 + 74, 68); });
  const m = far(new THREE.Mesh(new THREE.PlaneGeometry(12.6, 1.5), mapMat(map, { transparent: true, color: 0x5f6cc4 }))); m.position.set(0, 0.86, HZB + 0.05);
}

/* ---------- Ausstattung am Platz ---------- */
const leuteAmPlatz = [];
{
  const p = [], T = 0x1f57c8, DK = 0x123a8c, WH = 0xeaf4f7;
  // Schiedsrichterstuhl, schaut zum Platz
  const ux = -8.1, uz = -0.2, dreh = at(ux, 0, uz, 0, Math.PI / 2).multiply(at(-ux, 0, -uz)), box = (w, h, d) => rund(w, h, d);
  for (const s of [-1, 1]) p.push({ geo: box(0.1, 2.0, 0.9), color: T, m: at(ux + s * 0.42, 1.0, uz, 0.12) }, { geo: box(0.05, 0.5, 0.08), color: WH, m: at(ux + s * 0.42, 2.55, uz - 0.2) });
  p.push({ geo: box(0.8, 1.7, 0.08), color: DK, m: at(ux, 0.85, uz - 0.34, 0.12) }, { geo: box(0.95, 0.12, 0.8), color: WH, m: at(ux, 2.0, uz) }, { geo: box(0.95, 0.85, 0.12), color: T, m: at(ux, 2.45, uz - 0.4) }, { geo: box(1.05, 0.08, 1.0), color: 0x2f7fd0, m: at(ux, 3.45, uz, 0.1) });
  for (const s of [-1, 1]) p.push({ geo: box(0.05, 1.1, 0.05), color: WH, m: at(ux + s * 0.46, 2.95, uz - 0.4) });
  for (let i = 0; i < 6; i++) p.push({ geo: box(0.72, 0.06, 0.1), color: WH, m: at(ux, 0.3 + i * 0.29, uz + 0.52 - i * 0.035) });
  p.push({ geo: box(0.7, 0.06, 0.34), color: WH, m: at(ux, 1.56, uz + 0.44) }); for (const q of p) q.m.premultiply(dreh);
  // Baenke
  for (const [x, z] of [[-9.3, 3.7], [-9.3, -4.6]]) {
    p.push({ geo: box(0.55, 0.12, 2.1), color: 0x3f86ff, m: at(x, 0.5, z) }, { geo: box(0.12, 0.62, 2.1), color: 0x3f86ff, m: at(x - 0.3, 0.85, z, 0, 0, 0.12) });
    for (const k of [-1, 1]) p.push({ geo: box(0.72, 0.72, 0.14), color: WH, m: at(x, 0.36, z + k * 1.1) }, { geo: box(0.72, 0.1, 0.2), color: WH, m: at(x, 0.76, z + k * 1.1) }, { geo: box(0.14, 0.64, 0.05), color: WH, m: at(x - 0.28, 0.85, z + k * 0.36) });
    p.push({ geo: new THREE.CylinderGeometry(0.24, 0.2, 0.75, 12), color: 0x2b3f52, m: at(x, 0.38, z - 1.75) });
  }
  // Uhr und Kuehlbox an der Rueckwand
  p.push({ geo: box(1.5, 0.85, 0.35), color: 0x115c40, m: at(6.2, 0.45, -17.2) }, { geo: new THREE.CylinderGeometry(0.25, 0.25, 0.05, 20), color: 0xffffff, m: at(5.85, 0.5, -17.0, Math.PI / 2) }, { geo: box(0.04, 0.2, 0.02), color: 0x142c3f, m: at(5.85, 0.58, -16.96) }, { geo: box(0.13, 0.04, 0.02), color: 0x142c3f, m: at(5.91, 0.5, -16.96) },
    { geo: box(0.5, 0.26, 0.03), color: 0x0a2c20, m: at(6.55, 0.42, -17.01) }, { geo: box(0.1, 0.16, 0.02), color: 0xffe04a, m: at(6.47, 0.42, -16.98) }, { geo: box(0.1, 0.16, 0.02), color: 0xffe04a, m: at(6.63, 0.42, -16.98) }, { geo: box(1.1, 0.95, 0.5), color: 0x16405a, m: at(-6.4, 0.48, -17.4) }, { geo: box(0.9, 0.35, 0.02), color: 0x7ee0ea, m: at(-6.4, 0.62, -17.14) });
  // Kamera
  p.push({ geo: box(0.35, 0.3, 0.6), color: 0x1c2733, m: at(10.7, 1.05, -1.4, 0, 0.9) }, { geo: new THREE.CylinderGeometry(0.11, 0.14, 0.5, 12), color: 0xdfe8ee, m: at(10.35, 1.05, -1.1, Math.PI / 2, 0.9) }, { geo: new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), color: 0x1c2733, m: at(10.7, 0.5, -1.4) });
  stadion.add(new THREE.Mesh(merge(p), paint));
  // Schiedsrichter und Ballkinder als richtige Figuren, ihre Koepfe folgen dem Ball
  const S1 = 0xf2b98f, S2 = 0x7d4a30, S3 = 0xc98a5e, zu = (x, z) => Math.atan2(x, z);
  leuteAmPlatz.push(new Statist(stadion, { statur: 'normal', shirt: 0xf7fafe, zwei: 0x14224e, bottom: 0x14224e, skin: S1, hair: 0xb8bec9, frisur: 0, extra: 'sonnenbrille', muster: 0 }, 'sitzt', ux + 0.05, 1.56, uz, -Math.PI / 2),
    new Statist(stadion, { statur: 'zart', skin: S1, hair: 0x7a4526, frisur: 8 }, 'steht', -4.4, 0, -17.9, Math.PI), new Statist(stadion, { skin: S2, hair: 0x1f1720, extra: 'muetze' }, 'steht', 4.3, 0, -17.9, Math.PI),
    new Statist(stadion, { skin: S3, hair: 0x2a1b14, extra: 'muetze' }, 'steht', 10.2, 0, -11.4, Math.PI / 2), new Statist(stadion, { statur: 'zart', skin: S2, hair: 0x2a1b22, frisur: 3 }, 'steht', -10.2, 0, -12.6, -Math.PI / 2), new Statist(stadion, { skin: S1, hair: 0xe0b04e, extra: 'muetze' }, 'hockt', 7.35, 0, 0.1, Math.PI / 2));
  // Bandenaufsteller, leicht nach hinten gekippt
  const g = [], uvs = [], back = [];
  const panel = (x, z, len, ry, u) => { const geo = new THREE.PlaneGeometry(len, 0.95).toNonIndexed(), q = geo.attributes.position, m = at(x, 0.5, z, -0.28, ry), v = V(); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(m); g.push(v.x, v.y, v.z); uvs.push(u + geo.attributes.uv.getX(i) * len / 22, geo.attributes.uv.getY(i)); } back.push({ geo: box(len + 0.12, 1.08, 0.16), color: 0x142536, m: at(x, 0.5, z, -0.28, ry).multiply(at(0, 0, -0.1)) }); };
  let k = 0; for (const s of [-1, 1]) for (const z of [-12, -7.5, 8.2, 13, 17.8]) { if (s < 0 && z === -7.5) continue; panel(s * 11.6, z, 4.4, -s * Math.PI / 2, k++ * 0.2); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); gespiegelt(far(new THREE.Mesh(pg, ledMat))); stadion.add(new THREE.Mesh(merge(back), paint));
  // Weiche Bodenschatten unter allem, was steht
  const sh = [[ux, uz, 2.2, 1.8], [-9.3, 3.7, 1.8, 3.2], [-9.3, -4.6, 1.8, 3.2], [6.2, -17.1, 2.4, 1.2], [-6.4, -17.2, 1.9, 1.2], [10.6, -1.3, 1.4, 1.4], [-4.4, -17.9, 1, 0.9], [4.3, -17.9, 1, 0.9], [10.2, -11.4, 1, 0.9], [-10.2, -12.6, 1, 0.9], [7.35, 0.1, 1.1, 1.1]].map(([x, z, a, b]) => ({ geo: new THREE.PlaneGeometry(a * 1.25, b * 1.2), m: at(x + SUN.x * 0.5, 0.02, z + SUN.z * 0.4, -Math.PI / 2) }));
  for (const { geo, m } of sh) { const q = new THREE.Mesh(geo, blobMat()); q.applyMatrix4(m); q.renderOrder = 1; stadion.add(q); }
}
function blobMat() { return blobMat.m ||= new THREE.MeshBasicMaterial({ map: canvasTexture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(4,40,50,.6)'); r.addColorStop(0.55, 'rgba(4,40,50,.34)'); r.addColorStop(1, 'rgba(4,40,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false }); }

/* ---------- Publikum: kleine 3D-Menschen, einmal als Bilderbogen gerendert ---------- */
let crowd, crowdMax = 0;
{
  const COL = 8, ROW = 5, CELL = 128, rt = new THREE.WebGLRenderTarget(COL * CELL, ROW * CELL, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 });
  // Farben sind Masken: Rot = Hemd, Gruen = Haut, Blau = Haare. So kann jeder anders aussehen.
  const S = new THREE.Scene(), cam2 = new THREE.OrthographicCamera(-0.85, 0.85, 1.72, 0.02, -5, 5), R = 0xff0000, G = 0x00ff00, U = 0x0000ff, K = 0x000000, ball = (a = 14) => new THREE.SphereGeometry(1, a, 10), cap = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 9);
  const mat = new THREE.ShaderMaterial({ vertexShader: 'attribute vec3 color; varying vec3 c, n; void main(){ c = color; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 c, n; void main(){ float d = dot(normalize(n), normalize(vec3(-0.45, 0.75, 0.65))); float l = 0.50 + 0.42 * smoothstep(-0.25, 0.55, d) + 0.08 * max(d, 0.0); gl_FragColor = vec4(c * l, 1.0); }' });
  const arm = (p, s, a, b) => { const sh = V(s * 0.17, 0.86, 0), el = V(sh.x + Math.sin(a) * 0.2 * s, sh.y - Math.cos(a) * 0.2, 0.05), ha = V(el.x + Math.sin(b) * 0.21 * s, el.y - Math.cos(b) * 0.21, 0.1);
    const seg = (u, v, r, c) => { const m = u.clone().add(v).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), v.clone().sub(u).normalize()); p.push({ geo: cap(r, u.distanceTo(v)), color: c, m: new THREE.Matrix4().compose(m, q, V(1, 1, 1)) }); };
    seg(sh, el, 0.052, R); seg(el, ha, 0.04, G); p.push({ geo: ball(10), color: G, m: at(ha.x, ha.y, ha.z, 0, 0, 0, 0.056, 0.062, 0.05) }); return ha; };
  //          links (Schulter, Unterarm), rechts, Kopfneigung
  const POSE = [[2.7, 3.0, 2.7, 3.0, 0], [2.3, 2.75, 2.3, 2.75, 0.06], [2.8, 3.1, 0.5, 1.5, -0.08], [2.4, 2.7, 0.4, 1.9, 0.08], [0.9, 2.6, 0.9, 2.6, 0], [0.7, 3.4, 0.7, 3.4, 0.04], [0.25, 0.6, 0.25, 0.6, 0], [0.3, 0.9, 2.6, 3.0, 0.07]];
  const setClear = new THREE.Color(); renderer.getClearColor(setClear); const alpha = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.autoClear = false; rt.scissorTest = true;
  for (let row = 0; row < ROW; row++) for (let i = 0; i < COL; i++) {
    const [la, lb, ra, rb, tilt] = row === 4 ? [[0.6, 1.2, 2.9, 3.1, 0.05], [0.5, 1.0, 2.6, 3.1, -0.05]][i % 2] : POSE[i], p = [], h = 1.2;
    p.push({ geo: cap(0.075, 0.36), color: 0x000026, m: at(-0.085, 0.3, 0) }, { geo: cap(0.075, 0.36), color: 0x000026, m: at(0.085, 0.3, 0) }, { geo: cap(0.155, 0.26), color: R, m: at(0, 0.72, 0, 0, 0, 0, 1.08, 1, 0.78) }, { geo: cap(0.05, 0.08), color: G, m: at(0, 0.98, 0) });
    arm(p, -1, la, lb); const ha = arm(p, 1, ra, rb), H = new THREE.Matrix4().multiplyMatrices(at(0, h - 0.02, 0.02, 0, 0, tilt), new THREE.Matrix4()), hp = (geo, color, ...m) => p.push({ geo, color, m: H.clone().multiply(at(...m)) });
    hp(ball(20), G, 0, 0, 0, 0, 0, 0, 0.168, 0.178, 0.165);
    for (const s of [-1, 1]) { hp(ball(8), K, s * 0.062, 0.018, 0.152, 0, 0, 0, 0.022, 0.03, 0.012); hp(ball(8), G, s * 0.17, -0.005, 0, 0, 0, 0, 0.03, 0.045, 0.03); }
    if (i !== 6) hp(ball(12), 0x3a0c00, 0.0, -0.075, 0.142, 0.2, 0, 0, 0.056, 0.034, 0.02); else hp(box(0.07, 0.012, 0.01), 0x003000, 0, -0.075, 0.158);
    hp(new THREE.SphereGeometry(1, 20, 10, 0, 6.3, 0, 1.35), U, 0, 0.02, -0.012, -0.32, 0, 0, 0.186, 0.196, 0.184);
    if (row === 1) { hp(ball(12), U, -0.125, -0.09, -0.06, 0, 0, 0, 0.075, 0.17, 0.09); hp(ball(12), U, 0.125, -0.09, -0.06, 0, 0, 0, 0.075, 0.17, 0.09); }
    if (row === 2) hp(ball(12), U, 0.0, 0.2, -0.06, 0, 0, 0, 0.085, 0.08, 0.085);
    if (row === 3) { hp(new THREE.SphereGeometry(1, 20, 8, 0, 6.3, 0, 1.4), R, 0, 0.035, 0, 0, 0, 0, 0.192, 0.186, 0.192); hp(ball(12), R, 0, 0.06, 0.17, 0, 0, 0, 0.12, 0.018, 0.1); }
    if (row === 4) {
      if (i < 4) { p.push({ geo: box(0.2, 0.2, 0.05), color: R, m: at(ha.x, ha.y + 0.1, 0.16) }, { geo: cap(0.036, 0.2), color: R, m: at(ha.x - 0.05, ha.y + 0.28, 0.16) }, { geo: cap(0.036, 0.06), color: R, m: at(ha.x + 0.1, ha.y + 0.09, 0.16, 0, 0, -0.9) }); }
      else { p.push({ geo: box(0.02, 0.42, 0.02), color: 0x006000, m: at(ha.x, ha.y + 0.16, 0.14) }, { geo: box(0.36, 0.2, 0.02), color: R, m: at(ha.x + 0.19 * (ha.x > 0.3 ? -1 : 1), ha.y + 0.26 + (i % 2) * 0.02, 0.15, 0, 0, (i % 2 ? 0.12 : -0.1)) }); }
    }
    const m = new THREE.Mesh(merge(p), mat); S.add(m);
    rt.viewport.set(i * CELL, row * CELL, CELL, CELL); rt.scissor.set(i * CELL + 1, row * CELL + 1, CELL - 2, CELL - 2); renderer.setRenderTarget(rt); renderer.render(S, cam2); S.remove(m); m.geometry.dispose();
  }
  renderer.setRenderTarget(null); renderer.autoClear = true; renderer.setClearColor(setClear, alpha);
  crowdU.map.value = rt.texture;

  const P = [], shirts = [0xf05a4a, 0xffc62e, 0x35b7e8, 0x3fb768, 0xffffff, 0x2f66d0, 0xf58a2c, 0x8a5fd0, 0xef6aa0, 0x8bd04a, 0x1fb3aa, 0xe8edf2].map(C), skins = [0xffcfa6, 0xf2b485, 0xd9925f, 0xa9693f, 0x7a4a2c].map(C), hairs = [0x2a1a12, 0x4a2c18, 0x7d4c26, 0xc98f3e, 0xf0cc70, 0x1a1a22, 0x9a4a22].map(C), any = (a) => a[Math.floor(Math.random() * a.length)];
  const FANS = [[0x2f6fe6, 0x4a90ff, 0x1f4fb8, 0xffffff].map(C), [0xe8384c, 0xff5a4a, 0xb81f36, 0xffffff].map(C)];      // links sitzen die Blauen, rechts die Roten, in der Mitte gemischt
  const fan = (k) => { const w = (k - 0.5) * 2, da = Math.random() < clamp(Math.abs(w) * 2.6, 0, 0.8); return da ? { fan: Math.sign(w), shirt: any(FANS[w < 0 ? 0 : 1]) } : { fan: 0, shirt: any(shirts) }; };
  if (!LEICHT) for (const [T, step, size, shade] of [[LOW, 0.63, 1.12, 1], [TOP, 0.62, 1.05, 0.7]]) for (let r = 0; r < T.rows; r++) {
    for (let s = 0.4 + Math.random() * 0.4; s < LEN - 0.3; s += step) {
      const a = ((s - 3.7 + 74) % 7.4); if (a < 0.72 || a > 6.68 || Math.random() < 0.05) continue;
      const p = along(s, T.d + (r + 0.42) * T.dd); P.push({ x: p.x + (Math.random() - 0.5) * 0.14, y: T.y + r * T.dy, z: p.z, size: size * (0.92 + Math.random() * 0.16), row: Math.random() < 0.05 && r < 6 ? 4 : Math.floor(Math.random() * 4), shirt: any(shirts), skin: any(skins), hair: any(hairs), shade: shade * (1 - 0.03 * r), calm: 0, weg: s / LEN, ...fan(s / LEN) });
    }
  }
  P.sort(() => Math.random() - 0.5);
  const leute = (P) => {
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.85, 0, 0, 0.85, 0, 0, 0.85, 1.7, 0, -0.85, 1.7, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const inst = (n, k, f) => { const a = new Float32Array(P.length * k); P.forEach((p, i) => a.set(f(p), i * k)); geo.setAttribute(n, new THREE.InstancedBufferAttribute(a, k)); };
  inst('seat', 4, (p) => [p.x, p.y, p.z, p.size]); inst('shirt', 4, (p) => [...p.shirt.toArray(), p.weg ?? -9]); inst('skin', 3, (p) => p.skin.toArray()); inst('hair', 4, (p) => [...p.hair.toArray(), p.fan || 0]); inst('info', 4, (p) => [Math.random(), p.row, p.shade, p.calm]);
  geo.instanceCount = P.length; return geo; };
  const geo = leute(P); crowdMax = P.length;
  crowd = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: crowdU, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `attribute vec4 seat, info, shirt, hair; attribute vec3 skin; uniform float t, cheer, blau, rot, takt, welle; varying vec2 u; varying vec3 a, b, c; varying float l;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){ float s = info.x, laut = max(cheer, hair.w < -0.5 ? blau : hair.w > 0.5 ? rot : max(blau, rot) * 0.7), beat = t * (2.0 + s * 1.4 + laut * 3.4) + s * 40.0;
        float la = smoothstep(0.07, 0.0, abs(shirt.w - welle)), mood = h(s * 91.0 + floor(t * 0.23 + s * 7.0)), up = step(mood, 0.07 + laut * 0.9);          // wer jubelt gerade?
        float klatscht = step(h(s * 13.0 + floor(t * 0.4 + s * 5.0)), 0.12 + laut * 1.6), frame = 6.0 + step(0.96, fract(beat * 0.05));
        if (klatscht > 0.5) frame = 4.0 + step(0.5, fract(beat * 0.9)); if (takt >= 0.0 && s < 0.86) frame = 4.0 + step(0.32, fract(takt + s * 0.05));
        if (up > 0.5) frame = floor(h(s * 17.0) * 2.0) * 2.0 + step(0.5, fract(beat * 0.5)); if (la > 0.25) { frame = 0.0; up = 1.0; }
        if (info.w > 0.5) { frame = 6.0; up = 0.0; la = 0.0; } if (info.y > 3.5) frame = floor(h(s * 3.0) * 4.0) * 2.0 + step(0.5, fract(beat * 0.4));
        float jump = up * abs(sin(beat * 1.6)) * (0.04 + 0.30 * laut) + la * 0.34;
        vec4 p = viewMatrix * vec4(seat.xyz + vec3(0.0, jump, 0.0), 1.0); p.xy += vec2(position.x * (h(s * 33.0) > 0.5 ? 1.0 : -1.0), position.y) * seat.w; p.x += sin(t * (0.8 + s) + s * 30.0) * 0.03 * position.y * (1.0 - info.w);
        u = vec2((frame + position.x / 1.7 + 0.5) / 8.0, (info.y + position.y / 1.7) / 5.0); a = shirt.rgb; b = skin; c = hair.rgb; l = info.z; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 u; varying vec3 a, b, c; varying float l;
      void main(){ vec4 m = texture2D(map, u); float k = clamp((m.a - 0.45) / max(fwidth(m.a), 0.001) + 0.5, 0.0, 1.0); if (k < 0.02) discard;
        vec3 q = m.rgb / max(m.a, 0.2); vec3 o = (a * q.r + b * q.g + c * q.b * 1.15) * mix(vec3(0.50, 0.58, 0.95), vec3(1.10, 1.05, 0.98), clamp(l, 0.0, 1.0)) * l + vec3(0.004, 0.010, 0.03); gl_FragColor = vec4(o, k);
        #include <colorspace_fragment>
      }` }));
  crowd.frustumCulled = false; far(crowd);

  // Fernseher: Die Raenge werden einmal flach abgemalt, vier Phasen ruhig und vier jubelnd.
  // Danach ist jeder Rang nur noch eine schraege Flaeche mit einer Textur.
  if (LEICHT) for (const [T, step, size, shade, y0, y1, d0, d1, px] of [[LOW, 0.63, 1.12, 1, 1.5, 6.05, 1.15, 6.9, 288], [TOP, 0.62, 1.05, 0.7, 7.05, 12.25, 9.8, 15.2, 224]]) {
    const BLOCK = 7.4, BW = BLOCK * 4, FR = 8, H = y1 - y0, L = [], bg = [], tief = T === TOP ? 0.8 : 1;
    const flach = (x, y, w, h, z, color) => bg.push({ geo: new THREE.PlaneGeometry(w, h), color, m: at(x, y, z) });
    if (T === LOW) flach(BW / 2, y0 + H / 2, BW, H, -30, 0x18293c);
    for (let r = T.rows - 1; r >= 0; r--) {
      const y = T.y + r * T.dy; flach(BW / 2, y - T.dy * 0.75, BW, T.dy * 1.5, -20 - r, C(0x274a68).multiplyScalar(tief)); flach(BW / 2, y - 0.03, BW, 0.06, -19.9 - r, C(0x4a7ba3).multiplyScalar(tief));
      for (let k = 0; k <= 4; k++) flach(k * BLOCK, y - 0.05, 0.95, 0.1, -19.8 - r, C(r % 2 ? 0x8fa3b3 : 0xa7b8c5).multiplyScalar(tief));
      for (let x = 0.75 + Math.random() * 0.3; x < BW - 0.5; x += step) {
        const a = x % BLOCK; if (a < 0.72 || a > 6.68 || Math.random() < 0.05) continue;
        L.push({ x: x + (Math.random() - 0.5) * 0.14, y, z: -r, size: size * (0.92 + Math.random() * 0.16), row: Math.random() < 0.05 && r < 6 ? 4 : Math.floor(Math.random() * 4), shirt: any(shirts), skin: any(skins), hair: any(hairs), shade: shade * (1 - 0.018 * r), calm: 0 });
      }
    }
    const S2 = new THREE.Scene(), kamera = new THREE.OrthographicCamera(0, BW, y1, y0, 0, 60), malen = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: crowd.material.vertexShader, fragmentShader: crowd.material.fragmentShader });
    malen.uniforms = { map: crowdU.map, t: { value: 0 }, cheer: { value: 0 }, blau: { value: 0 }, rot: { value: 0 }, takt: { value: -1 }, welle: { value: -1 } }; malen.transparent = true; malen.depthTest = malen.depthWrite = false;
    malen.blending = THREE.CustomBlending; malen.blendSrc = THREE.SrcAlphaFactor; malen.blendDst = THREE.OneMinusSrcAlphaFactor; malen.blendSrcAlpha = THREE.OneFactor; malen.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    malen.fragmentShader = malen.fragmentShader.replace('#include <colorspace_fragment>', 'vec3 e = clamp(gl_FragColor.rgb, 0.0, 1.0); gl_FragColor.rgb = mix(e * 12.92, 1.055 * pow(e, vec3(0.41666)) - 0.055, step(0.0031308, e));');
    const grund = new THREE.Mesh(merge(bg), paint), volk = new THREE.Mesh(leute(L), malen); volk.frustumCulled = false; S2.add(grund, volk);
    const rt = new THREE.WebGLRenderTarget(2048, px * FR, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
    renderer.getClearColor(setClear); const war = renderer.getClearAlpha(); renderer.setClearColor(0x000000, 0); rt.scissorTest = true;
    for (let f = 0; f < FR; f++) {
      malen.uniforms.t.value = f < 4 ? 10 + f * 0.31 : 30 + f * 0.17; malen.uniforms.cheer.value = f < 4 ? 0 : 0.9;
      rt.viewport.set(0, f * px, 2048, px); rt.scissor.set(0, f * px, 2048, px); renderer.setRenderTarget(rt); renderer.render(S2, kamera);
    }
    renderer.setRenderTarget(null); renderer.setClearColor(setClear, war); grund.geometry.dispose(); volk.geometry.dispose(); malen.dispose();

    // Schraege Flaeche rund um den Platz. Nach hinten geht es entlang der Blickrichtung, nicht im rechten Winkel
    // zur Bande, und gemessen wird die Breite, die man von der Kamera aus sieht. So sitzen alle aufrecht.
    const mid = (d0 + d1) / 2, strahl = PATH.map((p) => { const x = p.x, z = p.z - 16, l = Math.hypot(x, z), k = Math.max(0.4, (x * p.nx + z * p.nz) / l); return [x / l / k, z / l / k, x / l, z / l]; });
    const ort = (i, d) => [PATH[i].x + strahl[i][0] * d, PATH[i].z + strahl[i][1] * d];
    const U = [0]; for (let i = 1; i < PATH.length; i++) { const a = ort(i - 1, mid), b = ort(i, mid), r = strahl[i]; U.push(U[i - 1] + Math.max(0.3, Math.abs((b[0] - a[0]) * r[3] - (b[1] - a[1]) * r[2]))); }
    const shift = BLOCK * 40.5 - U.at(-1) / 2;
    const flaeche = (von, bis) => {
      const pos = [], uv = [], blk = [], D = (y) => lerp(d0, d1, (y - y0) / H);
      for (let i = 1; i < PATH.length; i++) {
        const u0 = U[i - 1] + shift, u1 = U[i] + shift, cut = [u0]; for (let k = Math.ceil((u0 + 1e-3) / BLOCK) * BLOCK; k < u1 - 1e-3; k += BLOCK) cut.push(k); cut.push(u1);
        for (let j = 1; j < cut.length; j++) {
          const P4 = [cut[j - 1], cut[j]].map((u) => { const k = (u - u0) / (u1 - u0); return [von, bis].map((y) => { const a = ort(i - 1, D(y)), b = ort(i, D(y)); return [lerp(a[0], b[0], k), y, lerp(a[1], b[1], k), u / BW, (y - y0) / H]; }); });
          const id = Math.floor((cut[j - 1] + cut[j]) / 2 / BLOCK); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { const q = P4[a][b]; pos.push(q[0], q[1], q[2]); uv.push(q[3], q[4]); blk.push(id); }
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('blk', new THREE.Float32BufferAttribute(blk, 1)); return g;
    };
    const mat = (loch) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: rt.texture }, t: time, cheer: crowdU.cheer },
      vertexShader: `attribute float blk; uniform float t, cheer; varying vec2 u; float h(float n){ return fract(sin(n) * 43758.5453); }
        void main(){ float z = h(blk * 3.7 + 1.3), laut = step(0.12 + 0.6 * h(blk * 9.1 + floor(t * 0.5 + z)), cheer + 0.02);          // welcher Block jubelt?
          float f = floor(mod(t * mix(2.2, 7.0, laut) + z * 4.0, 4.0)) + laut * 4.0; u = vec2(uv.x, (f + clamp(uv.y, 0.004, 0.996)) / 8.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 u; void main(){ mediump vec4 c = texture2D(map, u); ${loch ? 'if (c.a < 0.5) discard; c.rgb /= c.a;' : ''} gl_FragColor = vec4(c.rgb, 1.0); }` });
    if (T === LOW) far(new THREE.Mesh(flaeche(y0, y1), mat(false)));
    else { far(new THREE.Mesh(flaeche(y0, 10.3), mat(false))); far(new THREE.Mesh(flaeche(10.3, y1), mat(true))); }          // nur die Koepfe ganz oben brauchen Luecken
  }
}

/* ---------- Transparente im Publikum ---------- */
{
  const words = [['LOS GEHT’S', '#2f8fd8'], ['BALL IM SPIEL', '#1fa596'], ['WOW', '#e8506a'], ['AUFSCHLAG', '#2f9f5a'], ['SMASH!', '#f08a32'], ['HOPP HOPP', '#2f66d0']];
  const map = canvasTexture(1024, 768, (g) => words.forEach(([t, c], i) => { g.fillStyle = c; g.fillRect(0, i * 128, 1024, 128); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, i * 128 + 112, 1024, 16); emblem(g, 90, i * 128 + 60, 42, '#fff', c); g.fillStyle = '#fff'; g.font = `italic 900 92px ${FONT}`; g.textBaseline = 'middle'; g.fillText(t, 165, i * 128 + 64, 820); }));
  const pos = [], uv = [], idx = [];
  [[0, 16, LOW, 1, 3.2], [1, 28, TOP, 0, 2.6], [2, 24.5, LOW, 3, 1.6], [3, 52, TOP, 1, 2.6], [4, 44, LOW, 2, 2.1], [5, LEN - 17, LOW, 1, 2.8], [2, LEN - 25, TOP, 1, 1.6], [0, LEN - 28, LOW, 3, 2.4]].forEach(([w, s, T, r, len], n) => {
    for (let i = 0; i <= 8; i++) { const p = along(s + (i / 8 - 0.5) * len, T.d + r * T.dd - 0.12), y = T.y + r * T.dy + 0.22 + Math.sin(i * 0.9 + n) * 0.03; for (const k of [0, 1]) { pos.push(p.x, y + k * 0.52, p.z); uv.push(1 - i / 8, 1 - (w + 1 - k) / 6); } if (i < 8) { const a = n * 18 + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  });
  // Lesbar von innen: Laufrichtung des Weges ist aus Sicht des Platzes links nach rechts
  for (let i = 0; i < uv.length; i += 2) uv[i] = 1 - uv[i];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); far(new THREE.Mesh(g, mapMat(map, { side: THREE.DoubleSide })));
}

/* ---------- Fahnen, Blitzlichter und Handylichter ---------- */
let handylichter = null;
// Im Vorspann leuchten sie durch die Dunkelheit (verdunkle liegt auf Ebene 5), und zwar vom ersten Bild an
export function lichterMeer(an) { if (handylichter) handylichter.renderOrder = an ? 5.5 : 4; if (an) stimmungU.meer.value = 1; }
const stimmungU = { t: time, blau: crowdU.blau, rot: crowdU.rot, cheer: crowdU.cheer, meer: { value: 0 }, px: { value: 500 } };
if (!LEICHT) {
  const pos = [], uv = [], fuss = [], art = [], idx = [], NX = 7;
  [[0.09, 3], [0.15, 6], [0.2, 2], [0.26, 5], [0.31, 3], [0.36, 6], [0.41, 4], [0.59, 4], [0.64, 6], [0.69, 3], [0.74, 5], [0.8, 2], [0.85, 6], [0.91, 3]].forEach(([k, r], n) => {
    const p = along(k * LEN, LOW.d + r * LOW.dd), y = LOW.y + r * LOW.dy + 1.15, b = pos.length / 3;
    for (let i = 0; i <= NX; i++) for (const j of [0, 1]) { pos.push(i / NX * 1.9, 1.0 + j * 1.15, 0); uv.push(i / NX, j); fuss.push(p.x, y, p.z); art.push(k < 0.5 ? 0 : 1, n * 1.7, 0); }
    for (let i = 0; i < NX; i++) { const a = b + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const q = pos.length / 3; for (const [x, yy] of [[-0.03, -0.2], [0.03, -0.2], [0.03, 2.2], [-0.03, 2.2]]) { pos.push(x, yy, 0); uv.push(0, 0); fuss.push(p.x, y, p.z); art.push(k < 0.5 ? 0 : 1, n * 1.7, 1); } idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
  });
  const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['uv', uv, 2], ['fuss', fuss, 3], ['art', art, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setIndex(idx);
  const m = far(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: stimmungU,
    vertexShader: `attribute vec3 fuss, art; uniform float t, blau, rot, cheer; varying vec2 u; varying vec3 k; varying float f;
      void main(){ u = uv; k = art; float laut = max(cheer, art.x < 0.5 ? blau : rot), w = (0.16 + 0.55 * laut) * sin(t * 2.1 + art.y) ; vec2 q = position.xy; float z = sin(position.x * 3.4 - t * 6.5 + art.y) * 0.13 * position.x * (1.0 - art.z); q.y += z * 0.7; f = 1.0 + z * 1.6;
        q = vec2(q.x * cos(w) - q.y * sin(w), q.x * sin(w) + q.y * cos(w)); vec4 p = viewMatrix * vec4(fuss, 1.0); p.xy += q; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec2 u; varying vec3 k; varying float f; void main(){ vec3 a = k.x < 0.5 ? vec3(0.03, 0.17, 0.80) : vec3(0.80, 0.03, 0.07); float s = step(0.36, u.y) * step(u.y, 0.64); vec3 c = mix(a, vec3(0.92), s); float r = length((u - 0.5) * vec2(1.9, 1.15)); c = mix(c, vec3(0.70, 0.85, 0.03), step(r, 0.33)); if (k.z > 0.5) c = vec3(0.45);
      gl_FragColor = vec4(c * f * 0.85, 1.0);\n#include <colorspace_fragment>\n}` }))); m.frustumCulled = false;
  // Blitzlichter: selten im Ballwechsel, ein Gewitter beim Jubel. meer: alle halten ihr Handylicht hoch.
  const sitz = crowd.geometry.attributes.seat, hemd = crowd.geometry.attributes.shirt, lp = [], ls = []; for (let i = 0; i < sitz.count && lp.length < 1500; i += Math.max(1, Math.floor(sitz.count / 500))) { lp.push(sitz.getX(i), sitz.getY(i) + 1.62, sitz.getZ(i)); ls.push(Math.random(), hemd.getW(i) < 0.5 ? 0 : 1); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('s', new THREE.Float32BufferAttribute(ls, 2));
  const lichter = far(new THREE.Points(lg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: stimmungU,
    vertexShader: `attribute vec2 s; uniform float t, blau, rot, cheer, meer, px; varying float a; float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){ float laut = max(cheer, s.y < 0.5 ? blau : rot), takt = t * 3.0 + s.x * 9.0, an = step(1.0 - 0.012 - 0.11 * laut, h(floor(takt) * 1.31 + s.x * 77.0)), blitz = an * smoothstep(0.45, 0.0, fract(takt));
        float m = meer * step(0.25, s.x) * (0.75 + 0.25 * sin(t * 5.0 + s.x * 50.0)); a = max(blitz, m * 0.8); vec4 p = viewMatrix * vec4(position + vec3(sin(t * 1.6 + position.x * 0.12) * 0.22 * meer, 0.1 * meer, 0.0), 1.0); gl_Position = projectionMatrix * p; gl_PointSize = a < 0.02 ? 0.0 : (0.35 + 1.5 * blitz + 0.35 * m) * px / -p.z; }`,
    fragmentShader: 'varying float a; void main(){ float r = length(gl_PointCoord * 2.0 - 1.0), k = exp(-r * r * 7.0) + exp(-r * r * 45.0); gl_FragColor = vec4(vec3(0.88, 0.95, 1.0) * k * a * smoothstep(1.0, 0.7, r), 1.0); }' }))); lichter.frustumCulled = false; lichter.renderOrder = 4; handylichter = lichter;
}

/* ---------- Anzeigetafel ---------- */
const tafelBild = document.createElement('canvas'); tafelBild.width = 1024; tafelBild.height = 256; const tafelTex = new THREE.CanvasTexture(tafelBild); tafelTex.colorSpace = THREE.SRGBColorSpace; tafelTex.anisotropy = 4;
let standAlt = null;
// links, rechts: { name, punkte, spiele, auf }. ruf: grosses Wort statt des Stands
export function tafel(stand, ruf) {
  if (stand) standAlt = stand; const g = tafelBild.getContext('2d'), w = 1024, h = 256, q = standAlt; g.clearRect(0, 0, w, h);
  const v = g.createLinearGradient(0, 0, w, 0); if (ruf) { v.addColorStop(0, '#ff3d0a'); v.addColorStop(0.5, '#ffb21a'); v.addColorStop(1, '#ff3d0a'); } else { v.addColorStop(0, '#0f55e8'); v.addColorStop(0.42, '#0a1c66'); v.addColorStop(0.58, '#4a0c3a'); v.addColorStop(1, '#e0203a'); } g.fillStyle = v; g.fillRect(0, 0, w, h);
  g.save(); g.globalAlpha = 0.16; g.fillStyle = '#fff'; for (let i = -2; i < 14; i++) { g.beginPath(); g.moveTo(i * 90, h); g.lineTo(i * 90 + 34, h); g.lineTo(i * 90 + 134, 0); g.lineTo(i * 90 + 100, 0); g.fill(); } g.restore();
  g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.textAlign = 'center';
  if (ruf) { g.font = `italic 900 210px ${FONT}`; g.shadowColor = 'rgba(90,0,0,.7)'; g.shadowBlur = 26; g.fillText(ruf, w / 2, h / 2 + 10, w - 60); g.shadowBlur = 0; }
  else if (q) { g.fillStyle = 'rgba(4,8,34,.72)'; g.beginPath(); g.roundRect(w / 2 - 190, 24, 380, h - 48, 26); g.fill(); g.fillStyle = '#fff'; g.font = `900 150px ${FONT}`; g.fillText(q.links.punkte, w / 2 - 98, h / 2 + 8, 160); g.fillText(q.rechts.punkte, w / 2 + 98, h / 2 + 8, 160); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(w / 2 - 3, 70, 6, h - 140);
    for (const [k, x] of [[q.links, 158], [q.rechts, w - 158]]) { g.fillStyle = '#fff'; g.font = `italic 900 84px ${FONT}`; g.fillText(k.name.toUpperCase(), x, h / 2 - 22, 270); if (k.auf) { g.fillStyle = '#e4ff3a'; g.beginPath(); g.arc(x, h / 2 + 62, 17, 0, 7); g.fill(); } } }
  else { emblem(g, w / 2, h / 2, 100, '#fff', '#20206a'); }
  g.fillStyle = 'rgba(0,4,30,.20)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.3); for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 1, h); tafelTex.needsUpdate = true;
}

/* ---------- Videowaende und Scheinwerfer ---------- */
const feed = new THREE.WebGLRenderTarget(LEICHT ? 256 : 384, LEICHT ? 144 : 216, { samples: 0 }), tv = new THREE.PerspectiveCamera(34, 16 / 9, 1, 90); feed.texture.colorSpace = THREE.NoColorSpace;
tv.position.set(4.5, 8.5, 27); tv.lookAt(0, 0.3, -1.5);
const extras = [], TVBG = C(GRASS).multiplyScalar(0.8);
{
  const parts = [], dots = canvasTexture(16, 64, (g) => { g.fillStyle = '#0b3040'; g.fillRect(0, 0, 16, 64); g.fillStyle = '#7ff4f2'; for (let y = 0; y < 8; y++) for (let x = 0; x < 2; x++) { g.beginPath(); g.arc(4 + x * 8, 4 + y * 8, 2.7, 0, 7); g.fill(); } }); dots.wrapT = THREE.RepeatWrapping; dots.repeat.set(1, 2.5);
  const screen = new THREE.MeshBasicMaterial({ map: feed.texture }), dm = new THREE.MeshBasicMaterial({ map: dots });
  for (const s of [-1, 1]) {
    const m = at(s * 14.4, 11.1, -23.6, 0.1, -s * 0.5), put = (mesh, x, y, z) => { mesh.applyMatrix4(m.clone().multiply(at(x, y, z))); far(mesh); };
    put(new THREE.Mesh(new THREE.PlaneGeometry(7.6, 4.3), screen), 0, 0, 0.2); for (const k of [-1, 1]) put(new THREE.Mesh(new THREE.PlaneGeometry(0.62, 4.3), dm), k * 4.32, 0, 0.21);
    parts.push({ geo: box(9.7, 4.75, 0.35), color: 0x0d1722, m }, { geo: box(0.25, 3.5, 0.25), color: 0x4a5f73, m: m.clone().multiply(at(-3, 3.6, -0.2)) }, { geo: box(0.25, 3.5, 0.25), color: 0x4a5f73, m: m.clone().multiply(at(3, 3.6, -0.2)) });
  }
  // Grosse gebogene Tafel in der Mitte: Spielstand, bei grossen Schlaegen der Ruf
  { const g = new THREE.PlaneGeometry(17.5, 4.4, 20, 1), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, q.getX(i) ** 2 * 0.012); const m = at(0, 11.2, -26.2, 0.1); const e = new THREE.Mesh(g, mapMat(tafelTex)); e.applyMatrix4(m); far(e); const k = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0b1330 })); k.applyMatrix4(m.clone().multiply(at(0, 0, -0.12, 0, 0, 0, 1.025, 1.08, 1))); far(k);
    for (const x of [-6, 0, 6]) parts.push({ geo: box(0.25, 3.5, 0.25), color: 0x4a5f73, m: m.clone().multiply(at(x, 3.6, -0.3)) }); }
  // Scheinwerfergruppen unterm Dach mit Lichtkegeln
  const beam = [], bu = [], bid = [], lamps = []; let bn = 0;
  for (const [x, y, z, tx, tz] of [[-13.6, 13.3, -12.5, -4, -4], [0, 13.0, -20.2, 0, -8], [13.6, 13.3, -12.5, 4, -4], [-14.4, 13.4, 1, -4, 5], [14.4, 13.4, 1, 4, 5]]) {
    const ry = Math.atan2(tx - x, tz - z); parts.push({ geo: box(3.2, 0.12, 0.12), color: 0x1c2a38, m: at(x, y + 0.35, z, 0, ry) }, { geo: box(3.2, 0.12, 0.12), color: 0x1c2a38, m: at(x, y + 0.75, z, 0, ry) });
    for (let i = -1; i <= 1; i++) {
      const p = V(i * 1.15, 0, 0).applyMatrix4(at(x, y, z, 0, ry)); parts.push({ geo: new THREE.CylinderGeometry(0.24, 0.17, 0.5, 12), color: 0x18222d, m: at(p.x, p.y + 0.1, p.z, 0.5, ry) }); lamps.push(p);
      const dir = V(tx + i * 1.6, 0, tz).sub(p).normalize(), side = V().crossVectors(dir, V(0, 0, 1)).normalize(), e = p.clone().addScaledVector(dir, 12);
      const q = [[p, -0.18, 0, 0], [p, 0.18, 1, 0], [e, -2.1, 0, 1], [p, 0.18, 1, 0], [e, 2.1, 1, 1], [e, -2.1, 0, 1]]; for (const [o, w, a, b] of q) { beam.push(o.x + side.x * w, o.y + side.y * w, o.z + side.z * w); bu.push(a, b); bid.push(bn); } bn++;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(beam, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2)); g.setAttribute('nr', new THREE.Float32BufferAttribute(bid, 1));
  extras.push(far(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: show,
    vertexShader: 'attribute float nr; uniform float t, an; uniform vec3 farbe; varying vec2 u; varying vec3 c; void main(){ u = uv; c = mix(vec3(0.62, 0.82, 1.0), mod(nr, 2.0) < 0.5 ? farbe : vec3(1.0), an * 0.85) * (1.0 + an * 0.7); vec3 p = position; p.x += uv.y * sin(t * 1.4 + nr * 1.9) * 6.0 * an; p.z += uv.y * cos(t * 1.1 + nr * 2.7) * 4.0 * an; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'varying vec2 u; varying vec3 c; void main(){ float w = 1.0 - abs(u.x - 0.5) * 2.0; gl_FragColor = vec4(c * smoothstep(0.0, 0.8, w) * pow(1.0 - u.y, 1.4) * 0.40, 1.0); }' }))));
  const lg = new THREE.BufferGeometry().setFromPoints(lamps); extras.push(far(new THREE.Points(lg, new THREE.PointsMaterial({ map: glowTex, color: 0xeafcff, size: 4.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))));
  far(new THREE.Mesh(merge(parts), paint));
}
board('AUFSCHLAG');

/* ---------- Leuchtspuren ---------- */
// Alle Schusseffekte rechnen direkt in Bildschirmfarben und mischen vormultipliziert: Deckkraft 0 leuchtet nur, 1 deckt
const FX = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const RAUSCH = `float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float rausch(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  vec3 glut(float h){ return mix(mix(mix(vec3(0.75, 0.05, 0.02), vec3(1.0, 0.36, 0.03), smoothstep(0.05, 0.35, h)), vec3(1.0, 0.80, 0.18), smoothstep(0.32, 0.68, h)), vec3(1.0, 0.99, 0.88), smoothstep(0.66, 1.0, h)); }
  vec3 bunt(vec3 c){ return pow(c, vec3(0.4545)); }`;
// art 0: Ballspur, 1: Schlaegerbogen. feuer 0..1 macht aus beidem Flammen.
function Ribbon(n, color, art = 0) {
  this.n = n; this.pts = [];
  const g = this.geo = new THREE.BufferGeometry(), quer = new Float32Array(n * 2); for (let i = 0; i < n; i++) { quer[i * 2] = -1; quer[i * 2 + 1] = 1; }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n * 2), 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('q', new THREE.BufferAttribute(quer, 1));
  const idx = []; for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setIndex(idx);
  this.mat = new THREE.ShaderMaterial({ ...FX, uniforms: { c: { value: C(color) }, a: { value: 0 }, feuer: { value: 0 }, t: time },
    vertexShader: 'attribute float k, q; varying float v, w; void main(){ v = k; w = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying float v, w; uniform vec3 c; uniform float a, feuer, t; ${RAUSCH}
    void main(){ vec3 b = bunt(c); vec4 o;
      ${art ? `float s = 0.5 - 0.5 * w, st = 0.55 + 0.45 * rausch(vec2(s * 17.0, v * 1.5)), m = v * v * smoothstep(0.0, 0.75, s) * st;      // s 1 = Schlaegerspitze
      float kante = smoothstep(0.80, 0.97, s) * v; o = vec4(b * m * 0.75 + vec3(1.0) * kante * 0.8, m * 0.35 + kante * 0.4);
      float h = v * 0.75 + s * 0.45 - 0.28 + (rausch(vec2(s * 5.0, v * 6.0 + t * 14.0)) - 0.5) * 0.8;` : `float r = abs(w), st = 0.6 + 0.4 * rausch(vec2(w * 5.0, v * 2.0)), m = smoothstep(1.0, 0.1, r) * pow(v, 1.3) * st, kern = smoothstep(0.42, 0.0, r) * v * v;
      o = vec4(b * m * 0.95 + vec3(1.0) * kern * 0.75, m * 0.45 + kern * 0.4);
      float x = (1.0 - v) * 7.0 - t * 16.0, h = v * 1.12 - r * r * 0.62 - 0.10 + (rausch(vec2(w * 2.2, x)) * 0.65 + rausch(vec2(w * 5.0 + 9.0, x * 2.1)) * 0.35 - 0.5) * (1.45 - v * 0.7);`}
      float f = smoothstep(0.03, 0.24, h) * smoothstep(0.0, 0.12, v) * smoothstep(1.0, 0.82, abs(w)); o = mix(o, vec4(glut(h) * f, f * 0.88), feuer);
      gl_FragColor = o * a; }` });
  this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; bewegt.add(this.mesh);
}
// edges: [[a, b], ...] neueste zuerst
Ribbon.prototype.draw = function (edges, alpha) {
  this.mesh.visible = alpha > 0.01 && edges.length > 2;
  if (!this.mesh.visible) return;
  const p = this.geo.attributes.position, k = this.geo.attributes.k, m = Math.min(edges.length, this.n);
  for (let i = 0; i < this.n; i++) {
    const [a, b] = edges[Math.min(i, m - 1)], v = Math.max(0, 1 - i / (m - 1));
    p.setXYZ(i * 2, a.x, a.y, a.z); p.setXYZ(i * 2 + 1, b.x, b.y, b.z); k.setX(i * 2, v); k.setX(i * 2 + 1, v);
  }
  p.needsUpdate = k.needsUpdate = true; this.mat.uniforms.a.value = alpha;
};
export function updateSmear(p, dt) {
  p.smear ||= new Ribbon(14, 0xf4fbff, 1);
  const e = p.edges ||= [];
  const v = e.length ? p.tip.distanceTo(e[0][0]) / Math.max(dt, 0.004) : 0;
  e.unshift([p.tip.clone(), p.root.clone()]); if (e.length > 12) e.pop();
  p.smearK = Math.max((p.smearK || 0) - dt * 5, clamp((v - 8) / 13, 0, 1));
  p.smear.draw(e, p.smearK);
}

/* ---------- Ball ---------- */
export const ball = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 14), new THREE.MeshLambertMaterial({ emissive: 0x9db800, emissiveIntensity: 0.55, map: canvasTexture(128, 64, (g) => {
  g.fillStyle = '#d6ee2a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#fbffe8'; g.lineWidth = 5; g.beginPath(); for (let x = -4; x <= 132; x += 4) g.lineTo(x, 32 + Math.sin(x / 128 * Math.PI * 4) * 17); g.stroke(); }) }));
bewegt.add(ball);
// Am hellen Strand bekommt der Ball eine dunkle Kante, sonst geht er im Sand unter
const ballRand = new THREE.Mesh(new THREE.SphereGeometry(0.158, 16, 10), new THREE.MeshBasicMaterial({ color: 0x2c3a08, side: THREE.BackSide })); ballRand.visible = false; ball.add(ballRand);
const ballGlow = glow(0xd8ff3a, 1.1, 0.5), ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMat().clone());
ballShadow.rotation.x = -Math.PI / 2; ballShadow.renderOrder = 1; bewegt.add(ballShadow, ballGlow);
const path = [], tail = new Ribbon(26, 0xdfff3a), curl = new Ribbon(30, 0xf2ff9a);
// Ein Quadrat, das immer zur Kamera schaut, auch in der zweiten Bildhaelfte
const zurKamera = 'uniform float s; varying vec2 q; void main(){ q = position.xy; vec4 m = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); m.xy += position.xy * s; m.z += 0.15; gl_Position = projectionMatrix * m; }';
const flach = 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', quadrat = new THREE.PlaneGeometry(2, 2);
const effekt = (vertexShader, u, kern, ordnung, opt = {}) => { const m = new THREE.Mesh(quadrat, new THREE.ShaderMaterial({ ...FX, ...opt, uniforms: { t: time, c: { value: C(0xffffff) }, a: { value: 0 }, ...u }, vertexShader, fragmentShader: `varying vec2 q; uniform vec3 c; uniform float t, a; ${Object.keys(u).filter((k) => k !== 's').map((k) => `uniform float ${k};`).join(' ')} ${RAUSCH} void main(){ float r = length(q); if (r > 1.0) discard; ${kern} }` })); m.frustumCulled = false; m.visible = false; m.renderOrder = ordnung; bewegt.add(m); return m; };
// Der brennende Kopf des Feuerballs
const glutKopf = effekt(zurKamera, { s: { value: 0.5 } }, 'float w = atan(q.y, q.x), h = 1.25 - r * 1.5 + (rausch(vec2(w * 1.6, r * 3.0 - t * 11.0)) - 0.5) * 0.75 * smoothstep(0.15, 0.6, r), f = smoothstep(0.03, 0.3, h) * smoothstep(1.0, 0.8, r); gl_FragColor = vec4(glut(h) * f, f * 0.85) * a;', 7);
// Lichtschein des Balls auf dem Platz
const schein = effekt(flach, {}, 'float f = pow(1.0 - r, 2.2) * a; gl_FragColor = vec4(bunt(c) * f, 0.0);', 2); schein.rotation.x = -Math.PI / 2;
// Druckwellen: Ringe quer zur Flugbahn, durch die der Ball geschossen ist
const druck = Array.from({ length: 5 }, () => effekt(flach, { alt: { value: 1 } }, 'float R = 0.35 + 0.58 * sqrt(alt), k = smoothstep(0.16 * (1.0 - alt) + 0.02, 0.0, abs(r - R)) * (1.0 - alt), i = smoothstep(R, R - 0.35, r) * 0.0 + smoothstep(R - 0.4, R, r) * step(r, R) * 0.22 * (1.0 - alt); gl_FragColor = vec4((mix(bunt(c), vec3(1.0), 0.45) * k + bunt(c) * i) * a, k * 0.35 * a);', 6));
let druckNr = 0; const druckOrt = V(), vorn = V(0, 0, 1);
function druckwelle(p, richtung) { const m = druck[druckNr = (druckNr + 1) % druck.length]; m.position.copy(p); m.quaternion.setFromUnitVectors(vorn, sideV.copy(richtung).normalize()); m.userData.t = 0; m.material.uniforms.c.value.copy(tail.mat.uniforms.c.value); m.material.uniforms.a.value = look.fire ? 1 : 0.75; m.scale.setScalar(look.fire ? 0.72 : 0.8); }
const LOOK = { drive: 0xd4f53a, topspin: 0xe6ff4a, slice: 0xb6fff2, lob: 0xffffff, stopp: 0xffd0e4, rescue: 0xc9d7de, matt: 0xb0bfc8, high: 0xffffff, fire: 0xff8a1f, attack: 0xff4a35 };
const look = { size: 1, fire: false, curl: false };
export function setTrail(name, size = 1) {
  const c = LOOK[name] ?? LOOK.drive; tail.mat.uniforms.c.value.set(c); ballGlow.material.color.set(name === 'fire' || name === 'attack' ? 0xffa03a : c);
  look.size = size; look.fire = name === 'fire' || name === 'attack'; look.curl = name === 'topspin' && size > 1.2; look.wellen = look.fire ? 3 : size > 1.35 ? 2 : 0; look.start = true; tail.mat.uniforms.feuer.value = look.fire ? 1 : 0;
}
const sideV = V(), toCam = V(), seg = V(), upV = V();
export function updateBall(visible, dt, T) {
  ball.visible = ballGlow.visible = ballShadow.visible = visible;
  if (!visible) { tail.mesh.visible = curl.mesh.visible = glutKopf.visible = schein.visible = false; return; }
  const p = ball.position; ball.rotation.x -= dt * 14; ball.rotation.y += dt * 5;
  if (path.length && p.distanceTo(path[0]) > 3) path.length = 0;
  path.unshift(p.clone()); if (path.length > 26) path.pop();
  if (look.start) { look.start = false; druckOrt.copy(p); }
  if (look.wellen > 0 && path.length > 1 && p.distanceTo(druckOrt) > 1.7) { look.wellen--; druckOrt.copy(p); druckwelle(p, seg.copy(p).sub(path[1])); }
  const w = (look.fire ? 0.105 : 0.125) * look.size, edges = [], spin = [];
  for (let i = 0; i < path.length; i++) {
    seg.copy(path[Math.max(0, i - 1)]).sub(path[Math.min(path.length - 1, i + 1)]); toCam.copy(camera.position).sub(path[i]); sideV.crossVectors(seg, toCam).normalize(); upV.crossVectors(sideV, seg).normalize();
    const z = i / path.length, k = w * (look.fire ? Math.sin(Math.min(1, z * 5 + 0.45) * 1.57) * (1 - z * 0.45) : 1 - z * 0.8), at0 = (a) => path[i].clone().addScaledVector(sideV, a);
    edges.push([at0(k), at0(-k)]);
    if (look.curl) { const a = i * 0.62 - T * 9, r = 0.2 + i * 0.012, c = at0(Math.cos(a) * r).addScaledVector(upV, Math.sin(a) * r); spin.push([c.clone().addScaledVector(upV, 0.022), c.addScaledVector(upV, -0.022)]); }
  }
  tail.draw(edges, 1); curl.draw(spin, look.curl ? 0.75 : 0);
  ballGlow.visible = !look.fire; ballGlow.position.copy(p); ballGlow.scale.setScalar(0.95 * (0.8 + look.size * 0.25));
  glutKopf.visible = look.fire; glutKopf.position.copy(p); glutKopf.material.uniforms.a.value = 1; glutKopf.material.uniforms.s.value = 0.17 + 0.075 * look.size + Math.random() * 0.03;
  const nah = 1 / (1 + p.y * p.y * (look.fire ? 0.22 : 0.7)); schein.visible = true; schein.position.set(p.x, 0.026, p.z); schein.scale.setScalar((look.fire ? 1.3 + 0.5 * look.size : 0.7 + 0.5 * look.size) * (0.8 + p.y * 0.18)); schein.material.uniforms.c.value.set(look.fire ? 0xff7a1c : ballGlow.material.color); schein.material.uniforms.a.value = nah * (look.fire ? 0.85 + Math.random() * 0.25 : 0.3);
  ballShadow.position.set(p.x + p.y * SUN.x, 0.022, p.z + p.y * SUN.z); ballShadow.scale.setScalar(0.42 + p.y * 0.05); ballShadow.material.opacity = 1 / (1 + p.y * 0.25);
  // Glut faellt aus dem Schweif und verglimmt auf dem Platz, dahinter bleibt Rauch stehen
  if (look.fire) {
    for (let n = dt * 60 * (look.size > 2 ? 2.2 : 1.1); n > Math.random(); n--) spark(p, Math.random() < 0.5 ? 0xffb52a : 0xff6a1a, 0.4 + Math.random() * 0.5, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0.05 + Math.random() * 0.07, 0, 7);
    if (path.length > 5 && Math.random() < dt * 34) spark(path[5], 0x5a5578, 0.7 + Math.random() * 0.4, (Math.random() - 0.5) * 0.5, 0.5, (Math.random() - 0.5) * 0.5, 0.7 + look.size * 0.15, 4, -0.6);
  }
}

/* ---------- Teilchen: Funken, Splitter, Staubwolken, Konfetti in einem Aufruf ---------- */
const PN = 460, parts = Array.from({ length: PN }, () => ({ life: 0, max: 1, p: V(), v: V(), c: C(0), s: 0, kind: 0, g: 12, a: 0 })), pGeo = new THREE.BufferGeometry();
for (const [n, k] of [['position', 3], ['col', 4], ['fx', 3]]) pGeo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(PN * k), k).setUsage(THREE.DynamicDrawUsage));
const pMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { px: { value: 500 } },
  vertexShader: 'attribute vec4 col; attribute vec3 fx; varying vec4 c; varying vec2 k; uniform float px; void main(){ c = col; k = fx.yz; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = fx.x * px / -p.z; }',
  fragmentShader: `varying vec4 c; varying vec2 k; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y; float a; vec3 o = c.rgb;
    if (k.x > 3.5) { float f = exp(-dot(q, q) * 3.0) * smoothstep(1.0, 0.6, length(q)) * c.a * 0.22; gl_FragColor = vec4(vec3(0.52, 0.52, 0.68) * f, f);
      return; }
    if (k.x > 2.5) { float r = length(q); float f = exp(-r * r * 3.2) * smoothstep(1.0, 0.6, r) * c.a; gl_FragColor = vec4(o * f, f * 0.55);
      return; }
    if (k.x < 0.5) a = smoothstep(1.0, 0.35, length(q));                                              // Funke
    else if (k.x < 1.5) { vec2 r = vec2(q.x * cos(k.y) + q.y * sin(k.y), -q.x * sin(k.y) + q.y * cos(k.y)); a = smoothstep(1.0, 0.75, abs(r.x) + abs(r.y) * 7.0); o = mix(o, vec3(1.0, 1.0, 0.85), smoothstep(0.7, 0.1, abs(r.x) + abs(r.y) * 9.0)); }   // Splitter
    else { float b = 0.0; for (int i = 0; i < 5; i++) { float n = k.y + float(i) * 1.256; b = max(b, smoothstep(0.52, 0.47, length(q - vec2(cos(n), sin(n)) * 0.4))); } a = max(b, smoothstep(0.6, 0.55, length(q)));   // Comic-Wolke
      o = mix(o * 0.78, o, smoothstep(-0.45, 0.35, q.y + q.x * -0.4)); }
    a *= c.a; if (a < 0.01) discard; gl_FragColor = vec4(o, 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * a, k.x < 1.5 && k.x > 0.5 ? a * 0.7 : a); }` });
const pPoints = new THREE.Points(pGeo, pMat); pPoints.frustumCulled = false; pPoints.renderOrder = 6; bewegt.add(pPoints);
let nextPart = 0; const vv = V(), low = V();
export function spark(pos, color, life, vx, vy, vz, size = 0.13, kind = 0, g = 12) {
  const p = parts[nextPart = (nextPart + 1) % PN]; p.life = p.max = life; p.p.copy(pos); p.v.set(vx, vy, vz); p.c.set(color); p.s = size; p.kind = kind; p.g = g; p.a = Math.random() * 6.3;
}
// Flammenstoss vom Boden, fuer die Siegerehrung
export function fontaene(x, z) { for (let i = 0; i < 6; i++) { low.set(x + (Math.random() - 0.5) * 0.3, 0.1 + Math.random() * 0.5, z); spark(low, 0xffffff, 0.35 + Math.random() * 0.38, (Math.random() - 0.5) * 1.5, 5 + Math.random() * 5.5, (Math.random() - 0.5) * 1.5, 0.95, 3, 2); } }
export function burst(pos, n, color, force = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, b = Math.acos(Math.random() * 2 - 1), v = (3 + Math.random() * 6) * force, sh = i % 3 !== 0;
    spark(pos, sh ? 0xffd34a : color, 0.22 + Math.random() * 0.3, Math.cos(a) * Math.sin(b) * v, Math.cos(b) * v * 0.8 + 1.2, Math.sin(a) * Math.sin(b) * v - 1, sh ? 0.45 + Math.random() * 0.45 * force : 0.1 + Math.random() * 0.08, sh ? 1 : 0, sh ? 3 : 12);
  }
}
export function dust(pos, n = 1) {
  for (let i = 0; i < n; i++) {
    low.set(pos.x + (Math.random() - 0.5) * 0.5, 0.12 + Math.random() * 0.1, pos.z + (Math.random() - 0.3) * 0.4);
    spark(low, strandAn ? 0xf2d9a6 : 0xc9d8f0, 0.4 + Math.random() * 0.25, (Math.random() - 0.5) * 2.6, 0.5 + Math.random() * 1.1, (Math.random() - 0.3) * 1.6, 0.2 + Math.random() * 0.24, 2, 0.6);
    if (Math.random() < 0.35) spark(low, strandAn ? 0xe0bb7c : 0xa9bfe6, 0.4, (Math.random() - 0.5) * 4, 2 + Math.random() * 1.5, Math.random() * 2, 0.07, 0, 9);
  }
}
export function confetti(x, z) {
  const c = [0xff6a4d, 0xffc62e, 0x2fc0a4, 0xffffff, 0x3d8bff, 0xef6aa0];
  for (let i = 0; i < 190; i++) { low.set(x + (Math.random() - 0.5) * 13, 6 + Math.random() * 4, z - 4 - Math.random() * 6); spark(low, c[i % 6], 2.2 + Math.random() * 1.4, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 2, 0.17, 0, 2.2); }
}
function updateParts(dt) {
  const P = pGeo.attributes.position, K = pGeo.attributes.col, F = pGeo.attributes.fx; let any = false;
  for (let i = 0; i < PN; i++) {
    const p = parts[i]; if (p.life <= 0) { F.setXYZ(i, 0, 0, 0); continue; }
    any = true; p.life -= dt; p.v.y -= p.g * dt; if (p.kind === 2 || p.kind === 4) p.v.multiplyScalar(1 - dt * 4); p.p.addScaledVector(p.v, dt); if (p.p.y < 0.05) { p.p.y = 0.05; p.v.multiplyScalar(0.4); p.v.y *= -0.6; }
    const a = clamp(p.life / p.max, 0, 1); let rot = p.a;
    if (p.kind === 3) p.c.setRGB(1, 0.08 + 0.62 * a * a, 0.01 + 0.22 * a * a * a);
    if (p.kind === 1) { vv.copy(p.v).transformDirection(camera.matrixWorldInverse); rot = Math.atan2(vv.y, vv.x); }
    P.setXYZ(i, p.p.x, p.p.y, p.p.z); K.setXYZW(i, p.c.r, p.c.g, p.c.b, p.kind === 2 ? Math.min(1, a * 2.2) : p.kind === 4 ? a * Math.min(1, (1 - a) * 8) : p.kind === 3 ? Math.min(1, a * 3) * Math.min(1, 0.25 + (1 - a) * 6) : Math.min(1, a * 3)); F.setXYZ(i, p.s * (p.kind === 2 ? 1.5 - 0.7 * a : p.kind === 1 ? 0.4 + a * 0.6 : p.kind === 3 ? 0.35 + 0.65 * a : p.kind === 4 ? 1.6 - 0.9 * a : 1), p.kind, rot);
  }
  pPoints.visible = any; if (any || !LEICHT) P.needsUpdate = K.needsUpdate = F.needsUpdate = true;
}

/* ---------- Einschlag: Lichtblitz, Strahlen, Druckwelle, Tempolinien ---------- */
// alt 0..1: wie weit der Blitz ist, p: Wucht, art: Zufall, damit keiner aussieht wie der andere
const BLITZ = `float z = 1.0 - alt, e = 1.0 - z * z * z, w = atan(q.y, q.x) / 6.28318 + 0.5; vec3 b = bunt(c);
  float R = 0.12 + 0.8 * e, ring = smoothstep(0.10 * z + 0.012, 0.0, abs(r - R)) * z * smoothstep(0.0, 0.18, alt) * (0.3 + 0.6 * p);
  float n = 26.0, g = w * n, i = floor(g), l = h2(vec2(i, art)), L = (0.35 + 0.62 * l) * min(1.0, e * 1.5), strahl = smoothstep(0.5, 0.0, abs(fract(g) - 0.5) * (1.0 + r * 1.5)) * smoothstep(L, L - 0.18, r) * smoothstep(L * alt * 0.9 - 0.1, L * alt * 0.9 + 0.12, r) * step(0.45, l) * z;
  float kern = exp(-r * r * (34.0 - 12.0 * p)) * z * z * 1.25, linse = exp(-abs(q.y) * 46.0) * exp(-abs(q.x) * 3.2) * z * z * p;
  vec3 o = mix(b, vec3(1.0), 0.55) * ring + mix(b, vec3(1.0, 1.0, 0.9), 0.6) * strahl * 1.1 + mix(b, vec3(1.0), clamp(kern, 0.0, 1.0)) * kern + mix(b, vec3(1.0), 0.7) * linse;
  gl_FragColor = vec4(o * smoothstep(1.0, 0.85, r), clamp(ring * 0.4 + strahl * 0.55 + kern * 0.6, 0.0, 1.0)) * a;`;
const blitze = Array.from({ length: 3 }, () => effekt(zurKamera, { s: { value: 1 }, alt: { value: 1 }, p: { value: 0 }, art: { value: 0 } }, BLITZ, 8, { depthTest: false })); let blitzNr = 0;
// Glut am Boden: Risse, die nach aussen laufen und verglimmen, dazu eine Flammenwelle
const boden = effekt(flach, { alt: { value: 1 }, art: { value: 0 } }, `float z = 1.0 - alt, e = 1.0 - pow(z, 4.0), w = atan(q.y, q.x) / 6.28318 + 0.5, u = w * 11.0 + (rausch(vec2(r * 9.0, floor(w * 11.0) + art)) - 0.5) * 0.7 * smoothstep(0.02, 0.2, r), l = 0.35 + 0.6 * h2(vec2(floor(w * 11.0), art + 3.0));
  float riss = smoothstep(0.10 * (1.0 - r / l) + 0.015, 0.0, abs(fract(u) - 0.5) * r * 1.4) * smoothstep(l, l - 0.15, r) * step(r, e * 1.1) * smoothstep(0.0, 0.35, z);
  float R = e * 0.92, h = 1.0 - abs(r - R) * 7.0 - alt * 1.25 + (rausch(vec2(w * 26.0, r * 7.0 - t * 5.0)) - 0.5) * 0.9, f = smoothstep(0.05, 0.3, h) * smoothstep(1.0, 0.86, r), kern = exp(-r * r * 20.0) * z * z;
  gl_FragColor = vec4(glut(z * 0.9) * riss + glut(h) * f + glut(0.4 + z * 0.6) * kern, max(riss * 0.8, f * 0.8) + kern * 0.3);`, 3); boden.rotation.x = -Math.PI / 2;
export function bodenGlut(p) { boden.position.set(p.x, 0.034, p.z); boden.userData.t = 0; boden.scale.setScalar(3.1); boden.material.uniforms.art.value = Math.random() * 90; for (let i = 0; i < 34; i++) { const w = Math.random() * 6.283, v = 1 + Math.random() * 2.6; low.set(p.x + Math.cos(w) * 0.25, 0.12, p.z + Math.sin(w) * 0.25); spark(low, 0xffffff, 0.3 + Math.random() * 0.45, Math.cos(w) * v, 2.5 + Math.random() * 5.5, Math.sin(w) * v, 0.6 + Math.random() * 0.4, 3, 6); } for (let i = 0; i < 7; i++) spark(p, 0xffffff, 1 + Math.random() * 0.6, (Math.random() - 0.5) * 3, 1.5 + Math.random(), (Math.random() - 0.5) * 3, 1.3, 4, -0.5); }
// Fuer den grossen Schlag wird das Stadion einen Augenblick dunkel, nur der Ball leuchtet
const nacht2 = far(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 p; uniform float a; void main(){ gl_FragColor = vec4(0.012, 0.012, 0.07, a * (0.72 + 0.28 * min(1.0, dot(p, p)))); }' }))); nacht2.frustumCulled = false; nacht2.renderOrder = 5; nacht2.visible = false; scene.add(nacht2);
export function verdunkle(k) { if (strandAn) k *= 0.45; nacht2.material.uniforms.a.value = Math.max(nacht2.material.uniforms.a.value, k); }
const ringMat = (o) => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, ...o });
const wave = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), ringMat({ depthTest: false })); wave.renderOrder = 6; bewegt.add(wave);
const floorWave = new THREE.Mesh(new THREE.RingGeometry(0.76, 1, 40), ringMat()); floorWave.rotation.x = -Math.PI / 2; floorWave.position.y = 0.03; floorWave.renderOrder = 3; bewegt.add(floorWave);
export function impact(pos, power, color) {
  const m = blitze[blitzNr = (blitzNr + 1) % blitze.length], u = m.material.uniforms; m.position.copy(pos); m.userData.t = 0; m.userData.dauer = 0.26 + 0.24 * power; u.s.value = 0.9 + 2.3 * power; u.p.value = power; u.art.value = Math.random() * 90; u.c.value.set(color); u.a.value = 1;
  wave.position.copy(pos); wave.material.color.set(color); wave.material.opacity = 0.35 * power; wave.scale.setScalar(0.25);
}
export function bounceMark(pos, color, strong) { floorWave.position.set(pos.x, 0.03, pos.z); floorWave.material.color.set(color); floorWave.material.opacity = strong ? 1 : 0.7; floorWave.scale.setScalar(0.16); floorWave.userData.v = strong ? 5 : 2.6; if (strong) dust(pos, 3); }
const lines = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { a: { value: 0 }, t: time, r: { value: 1.7 } },
  vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 p; uniform float a, t, r; float h(float n){ return fract(sin(n) * 43758.5453); }
    void main(){ vec2 d = p; d.x *= r; float g = atan(d.y, d.x) * 22.0, i = floor(g), s = h(i + floor(t * 24.0) * 7.0), w = smoothstep(0.5, 0.0, abs(fract(g) - 0.5) / max(0.05, s * 0.9)); gl_FragColor = vec4(vec3(1.0), step(0.55, s) * w * smoothstep(0.75, 1.7, length(d)) * a); }` }));
lines.frustumCulled = false; lines.renderOrder = 20; scene.add(lines);
export function speedLines(k) { lines.material.uniforms.a.value = Math.max(lines.material.uniforms.a.value, k); }

/* ---------- Leistung: passt sich dem Geraet an ---------- */
// Mehr als 1600 Bildpunkte Breite sieht man am Fernseher kaum, sie kosten aber Akku. Ist das Handy heiss oder im Stromsparmodus, wird es weniger, siehe spare().
const BREITE = [1600, 1440, 1280, 1120]; let spar = 0, strom = false;
const deckel = () => LEICHT ? 1 : Math.min(devicePixelRatio || 1, BREITE[spar] / innerWidth), quality = { ratio: deckel(), max: deckel(), ms: 16, wait: 0, level: 0 };
const stufe = () => Math.max(quality.level, spar > 2 ? 2 : 0);
function publikumZeigen() { crowd.geometry.instanceCount = Math.round(crowdMax * [1, 0.72, 0.45][stufe()]); extras.forEach((b) => { b.visible = stufe() < 2; }); }
// waerme: 0 normal, 1 etwas warm, 2 heiss, 3 kritisch (ProcessInfo.thermalState). Runter geht es sofort, hoch erst nach und nach ueber adapt().
export function spare({ waerme = 0, sparmodus = false }) {
  if (LEICHT) return; const neu = waerme >= 3 ? 3 : waerme === 2 ? 2 : sparmodus ? 1 : 0; strom = sparmodus; if (neu === spar) return;
  spar = neu; quality.max = deckel(); quality.wait = 0; publikumZeigen(); if (quality.ratio > quality.max) { quality.ratio = quality.max; resize(); }
}
export function resize() {
  renderer.setPixelRatio(quality.ratio); const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  pMat.uniforms.px.value = h * quality.ratio * 1.1; stimmungU.px.value = h * quality.ratio * 0.9; lines.material.uniforms.r.value = camera.aspect;
}
resize();
export function adapt(ms) {
  if (ms > 250) return;                        // Tab war weg
  if (strom) ms /= 2;                          // im Stromsparmodus gibt iOS der Seite nur 30 Bilder/s, das ist kein Ruckeln
  quality.ms = lerp(quality.ms, ms, 0.04); quality.wait += ms; if (quality.wait < 1500) return;
  if (LEICHT) return;                          // auf dem Fernseher friert jedes Umstellen das Bild 1 bis 2 Sekunden ein
  if (quality.ms > 19.5 && quality.ratio > 0.8) quality.ratio = Math.max(0.8, quality.ratio * 0.84);
  else if (quality.ms > 20 && quality.level < 2 && !strandAn) { quality.level++; publikumZeigen(); }
  else if (quality.ms > 24 && quality.ratio > 0.6) quality.ratio = Math.max(0.6, quality.ratio * 0.84);
  else if (quality.ms < 17.4 && quality.ratio < quality.max && quality.wait > 8000) quality.ratio = Math.min(quality.max, quality.ratio * 1.1);
  else return;
  quality.wait = 0; resize();
}
let shown = { calls: 0, triangles: 0 };
export const stats = () => `${Math.round(1000 / quality.ms)} Bilder/s, Schärfe ${Math.round(quality.ratio * innerWidth)} breit, Sparstufe ${spar}, ${shown.calls} Aufrufe, ${Math.round(shown.triangles / 1000)}k Dreiecke`;

/* ---------- Stadion oder Strand ---------- */
let strand = null, strandAn = false;
// Der Strand entsteht beim ersten Auswaehlen und bleibt dann liegen, das Hin- und Herschalten im Menue kostet danach nichts mehr.
export function setzeOrt(ort) {
  strandAn = ort === 'strand';
  if (strandAn && !strand) { const g = new THREE.Group(); scene.add(g); hierhin = g; strand = baueStrand({ far, time, paint, tafelTex, FONT, gruppe: g }); strand.gruppe = g; hierhin = stadion; }
  ballRand.visible = strandAn; stadion.visible = !strandAn; if (strand) strand.gruppe.visible = strandAn;
  // Im Stadion Flutlicht: weiss von oben, blau aus dem Schatten. Am Strand warme Sonne, der Sand hellt von unten auf.
  himmelslicht.color.set(strandAn ? 0xe4f3ff : 0xdfeaff); himmelslicht.groundColor.set(strandAn ? 0xe0b27a : 0x5d86a8); himmelslicht.intensity = strandAn ? 1.75 : 1.7; flut.color.set(strandAn ? 0xfff0d2 : 0xfff8ec); flut.intensity = strandAn ? 2.7 : 2.55;
}

/* ---------- Pro Bild ---------- */
let frameNo = 0;
// st: { cheer, blau, rot, takt, welle, meer, show, farbe }, siehe `stimmung` in spiel.js
export function updateStage(dt, st) {
  time.value += dt; const zu = Math.min(1, dt * 8); for (const k of ['cheer', 'blau', 'rot']) crowdU[k].value = lerp(crowdU[k].value, clamp(st[k], 0, 1), zu);
  crowdU.takt.value = st.takt; crowdU.welle.value = st.welle; stimmungU.meer.value = lerp(stimmungU.meer.value, st.meer, Math.min(1, dt * 2)); show.an.value = lerp(show.an.value, st.show, Math.min(1, dt * 2.5)); show.farbe.value.set(st.farbe);
  ledTex.offset.x = (ledTex.offset.x + dt * ledSpeed) % 1; netU.bulge.value *= Math.exp(-dt * 5);
  if (strandAn) strand.bild(dt, Math.max(crowdU.cheer.value, crowdU.blau.value * 0.6, crowdU.rot.value * 0.6), ball.position, camera); else for (const p of leuteAmPlatz) p.schau(dt, ball.position);
  leuteAmPlatz.at(-1).mesh.visible = camera.position.x < 5 || Math.abs(camera.position.z) > 4;      // im Menue saesse das Ballkind sonst vor der Kamera
  const altert = (m, dauer) => { const j = m.userData; j.t = (j.t ?? 9) + dt / dauer; m.visible = j.t < 1; if (m.visible) m.material.uniforms.alt.value = j.t; };
  for (const m of blitze) altert(m, m.userData.dauer || 0.3); for (const m of druck) altert(m, 0.42); altert(boden, 1.15);
  const n2 = nacht2.material.uniforms.a; n2.value = Math.max(0, n2.value - dt * 1.5); nacht2.visible = n2.value > 0.01;
  wave.material.opacity = Math.max(0, wave.material.opacity - dt * 5); wave.visible = wave.material.opacity > 0; wave.scale.addScalar(dt * 8); wave.quaternion.copy(camera.quaternion);
  floorWave.material.opacity = Math.max(0, floorWave.material.opacity - dt * 2.4); floorWave.visible = floorWave.material.opacity > 0; floorWave.scale.addScalar(dt * (floorWave.userData.v || 2));
  const l = lines.material.uniforms.a; l.value = Math.max(0, l.value - dt * 1.8); lines.visible = l.value > 0.01; updateParts(dt);
}
function videowand(athletes) {
  if (strandAn) return;
  // Videowand: fuenfmal pro Sekunde neu, klein und ohne Arena
  if (LEICHT) {                                 // Fernseher: seltener, ohne Kontur und Schatten
    if (frameNo++ % 12 === 0) {
      const weg = [lines, ...athletes.flatMap((a) => [a.ink, a.shadow])], war = weg.map((m) => m.visible); weg.forEach((m) => { m.visible = false; });
      film.value = 1; scene.background = TVBG; renderer.setRenderTarget(feed); renderer.render(scene, tv); renderer.setRenderTarget(null); scene.background = null; film.value = 0;
      weg.forEach((m, i) => { m.visible = war[i]; });
    }
  } else if (stufe() < 2 && frameNo++ % 12 === 0) { const l = lines.visible; lines.visible = false; scene.background = TVBG; renderer.setRenderTarget(feed); renderer.render(scene, tv); renderer.setRenderTarget(null); scene.background = null; lines.visible = l; }
}

// Foto vom Kopf einer Figur, so wie sie gerade auf dem Platz steht. Nur direkt vor draw() aufrufen, das Bild wird danach uebermalt.
// Unterarme und Schlaeger verschwinden solange im Koerper, sonst sind sie vor dem Gesicht. Das Licht kommt von vorn.
const PORTRAET = 7, VORM_GESICHT = [11, 12, 13, 14], linse = new THREE.PerspectiveCamera(21, 1, 0.1, 20); linse.layers.set(PORTRAET);
export function portraet(a, farbe, px = 220) {
  if (a.fein) a.mesh.geometry = a.ink.geometry = a.fein;      // so nah lohnt sich das feine Netz, danach stellt outline() es wieder um
  const kopf = a.bones[2].matrixWorld, o = new THREE.Vector3().setFromMatrixPosition(kopf), vor = new THREE.Vector3().setFromMatrixColumn(kopf, 2).negate(), rechts = new THREE.Vector3().setFromMatrixColumn(kopf, 0), m = a.gesicht.miene.value, b = a.gesicht.blick.value, war = [m.clone(), b.clone(), a.edge.value], klar = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha(), r = renderer.getPixelRatio(), h = renderer.domElement.height;
  o.y += 0.16; linse.position.copy(o).addScaledVector(vor, 1.75).addScaledVector(rechts, 0.5); linse.position.y += 0.06; linse.lookAt(o); linse.updateMatrixWorld(); m.set(...a.ruhe); b.set(0, 0, 0, 0); a.edge.value = 0.008;
  const brust = new THREE.Vector3().setFromMatrixPosition(a.bones[1].matrixWorld), arme = VORM_GESICHT.map((i) => a.bones[i].matrixWorld.clone()), sonne = flut.position.clone(); for (const i of VORM_GESICHT) a.bones[i].matrixWorld.makeScale(0.001, 0.001, 0.001).setPosition(brust); flut.position.copy(vor).multiplyScalar(12).addScaledVector(rechts, 7); flut.position.y += 11; flut.updateMatrixWorld();
  for (const q of [a.mesh, a.ink]) q.layers.enable(PORTRAET); renderer.setClearColor(farbe, 1); renderer.setViewport(0, 0, px / r, px / r); renderer.setScissor(0, 0, px / r, px / r); renderer.setScissorTest(true); renderer.render(scene, linse);
  const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(renderer.domElement, 0, h - px, px, px, 0, 0, px, px);
  for (const q of [a.mesh, a.ink]) q.layers.disable(PORTRAET); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.setClearColor(klar, alpha); m.copy(war[0]); b.copy(war[1]); a.edge.value = war[2]; VORM_GESICHT.forEach((i, n) => a.bones[i].matrixWorld.copy(arme[n])); flut.position.copy(sonne); flut.updateMatrixWorld(); return c.toDataURL('image/jpeg', 0.9);
}

// zweite: stellt beim Splitscreen die Kamera fuer die rechte Haelfte ein. Ohne sie gibt es ein Bild.
export function draw(athletes, zweite) {
  for (const a of athletes) { a.outline(camera); a.shadow.material.color.set(strandAn ? 0x33191f : 0x040c2c); a.spiegel.visible = !strandAn; }
  videowand(athletes);
  if (!zweite) { renderer.render(scene, camera); shown = { ...renderer.info.render }; return; }
  const w = innerWidth, h = innerHeight, m = Math.floor(w / 2), teil = (x, b) => { renderer.setViewport(x, 0, b, h); renderer.setScissor(x, 0, b, h); renderer.render(scene, camera); };
  lines.material.uniforms.r.value = camera.aspect; renderer.setScissorTest(true); teil(0, m); const eins = { ...renderer.info.render };
  zweite(); bewegt.rotation.y = Math.PI; netU.hitX.value *= -1; for (const a of athletes) a.outline(camera, -1);
  teil(m, w - m); shown = { calls: eins.calls + renderer.info.render.calls, triangles: eins.triangles + renderer.info.render.triangles };
  bewegt.rotation.y = 0; bewegt.updateMatrixWorld(true); netU.hitX.value *= -1; renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
}

// Alle Effekte vorab vorbereiten, damit der erste Schmetterball nicht ruckelt
export function warmUp() { renderer.compile(scene, camera); }
