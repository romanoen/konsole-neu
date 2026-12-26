// Raum, Möbel, Licht und Physik. Einheit: Meter. x links/rechts, y hoch, z zum Publikum.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import RAPIER from './lib/rapier.mjs';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) };
let saat = 11; export const rnd = (a = 1, b) => { saat = (saat * 16807) % 2147483647; const r = (saat & 0xfffffff) / 0x10000000; return b === undefined ? r * a : a + r * (b - a) };

/* ================= Texturen (gemalt, keine Dateien) ================= */
function malen(w, h, f, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flecken(g, w, h, n, farbe, r0, r1, a) {
  for (let i = 0; i < n; i++) { const x = rnd(w), y = rnd(h), r = rnd(r0, r1), q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, `rgba(${farbe},${a * rnd(.4, 1)})`); q.addColorStop(1, `rgba(${farbe},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r) }
}
function tapete(bump) {
  return malen(1024, 1024, (g, w, h) => {
    g.fillStyle = bump ? '#808080' : '#33524c'; g.fillRect(0, 0, w, h);
    const motiv = (x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = g.strokeStyle = bump ? '#b4b4b4' : '#4d736a'; g.lineWidth = 3.4;
      for (const m of [1, -1]) { g.save(); g.scale(m, 1);
        g.beginPath(); g.moveTo(0, -58); g.bezierCurveTo(30, -40, 34, -8, 0, 12); g.bezierCurveTo(14, -10, 12, -32, 0, -58); g.fill();
        g.beginPath(); g.moveTo(0, 14); g.bezierCurveTo(36, 6, 56, -20, 40, -34); g.bezierCurveTo(30, -42, 20, -28, 30, -22); g.stroke();
        g.beginPath(); g.moveTo(0, 60); g.bezierCurveTo(34, 44, 42, 22, 22, 16); g.bezierCurveTo(10, 14, 10, 28, 20, 28); g.stroke();
        g.beginPath(); g.ellipse(30, 52, 5, 11, .7, 0, 7); g.fill(); g.restore() }
      g.beginPath(); g.arc(0, 30, 5, 0, 7); g.fill(); g.restore() };
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) motiv((c + (r % 2 ? .5 : 0)) * 256 - 0, r * 256, 1.35), motiv((c + (r % 2 ? 0 : .5)) * 256, r * 256 + 128, .62);
    if (!bump) { flecken(g, w, h, 34, '10,16,14', 60, 300, .5); flecken(g, w, h, 14, '96,82,48', 40, 170, .28);
      for (let i = 0; i < 40; i++) { const x = rnd(w), l = rnd(120, 600), y = rnd(h * .5), q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(10,14,12,.0)'); q.addColorStop(.3, 'rgba(10,14,12,.3)'); q.addColorStop(1, 'rgba(10,14,12,0)'); g.fillStyle = q; g.fillRect(x, y, rnd(3, 16), l) } }
  }, !bump);
}
function holz(basis, bump, dielen = 0) {
  return malen(1024, 1024, (g, w, h) => {
    g.fillStyle = bump ? '#999' : basis; g.fillRect(0, 0, w, h); const n = dielen || 1, b = w / n;
    for (let d = 0; d < n; d++) { const x0 = d * b, ton = rnd(-.16, .12);
      g.fillStyle = bump ? `rgba(0,0,0,${rnd(.1)})` : ton < 0 ? `rgba(0,0,0,${-ton * 2})` : `rgba(255,190,120,${ton})`; g.fillRect(x0, 0, b, h);
      for (let i = 0; i < 150 / Math.sqrt(n); i++) { const x = x0 + rnd(b), a = rnd(4), f = rnd(1, 3); g.strokeStyle = `rgba(${bump ? '0,0,0' : '14,7,3'},${rnd(.03, .22)})`; g.lineWidth = rnd(.5, 2.4);
        g.beginPath(); for (let y = 0; y <= h; y += 64) g.lineTo(clamp(x + Math.sin(y / h * Math.PI * 2 * Math.round(f) + a) * 5, x0, x0 + b), y); g.stroke() }
      if (dielen) { g.fillStyle = bump ? '#000' : 'rgba(4,2,1,.92)'; g.fillRect(x0, 0, 4, h); const y = rnd(h); g.fillRect(x0, y, b, 4); g.beginPath(); g.arc(x0 + 14, y + 14, 3, 0, 7); g.arc(x0 + b - 12, y + 14, 3, 0, 7); g.fill() } }
    if (dielen && !bump) { flecken(g, w, h, 26, '5,4,3', 60, 260, .5); flecken(g, w, h, 10, '150,140,120', 40, 140, .09) }
  }, !bump);
}
const teppich = () => malen(1024, 700, (g, w, h) => {
  g.fillStyle = '#3d1216'; g.fillRect(0, 0, w, h); const r = (i, c, l) => { g.strokeStyle = c; g.lineWidth = l; g.strokeRect(i, i, w - 2 * i, h - 2 * i) };
  r(16, '#8a6a3a', 6); r(58, '#17202b', 56); r(94, '#8a6a3a', 5); for (let i = 0; i < 40; i++) { for (const y of [58, h - 58]) { g.fillStyle = '#93713f'; g.beginPath(); g.ellipse(46 + i * 24, y, 6, 13, i % 2 ? .6 : -.6, 0, 7); g.fill() } }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { g.save(); g.translate(150 + i * 90.5, 150 + j * 100); g.rotate(.785); g.fillStyle = (i + j) % 2 ? '#5d2024' : '#1f2b38'; g.fillRect(-24, -24, 48, 48); g.strokeStyle = '#8a6a3a'; g.lineWidth = 3; g.strokeRect(-15, -15, 30, 30); g.restore() }
  flecken(g, w, h, 30, '8,5,5', 30, 170, .5); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,220,180' : '0,0,0'},.05)`; g.fillRect(rnd(w), rnd(h), 2, 5) }
});
const portraet = () => malen(512, 640, (g, w, h) => {
  let q = g.createRadialGradient(256, 250, 40, 256, 300, 430); q.addColorStop(0, '#4a3b26'); q.addColorStop(1, '#0b0806'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0c0b0d'; g.beginPath(); g.moveTo(40, 640); g.bezierCurveTo(60, 470, 170, 450, 200, 420); g.lineTo(312, 420); g.bezierCurveTo(345, 450, 455, 470, 472, 640); g.fill();
  g.fillStyle = '#b9b29c'; g.beginPath(); g.moveTo(204, 424); g.lineTo(256, 520); g.lineTo(308, 424); g.fill(); g.fillStyle = '#120d0d'; g.beginPath(); g.moveTo(256, 470); g.lineTo(226, 452); g.lineTo(230, 488); g.lineTo(256, 474); g.lineTo(282, 488); g.lineTo(286, 452); g.fill();
  q = g.createLinearGradient(170, 0, 345, 0); q.addColorStop(0, '#5f523d'); q.addColorStop(.45, '#b7a685'); q.addColorStop(1, '#3a3022'); g.fillStyle = q;
  g.beginPath(); g.moveTo(256, 112); g.bezierCurveTo(338, 112, 344, 210, 336, 280); g.bezierCurveTo(330, 350, 292, 424, 256, 426); g.bezierCurveTo(220, 424, 182, 350, 176, 280); g.bezierCurveTo(168, 210, 174, 112, 256, 112); g.fill();
  g.fillStyle = 'rgba(30,20,12,.62)'; for (const x of [216, 296]) { g.beginPath(); g.ellipse(x, 244, 29, 23, 0, 0, 7); g.fill() }
  g.fillStyle = 'rgba(40,26,16,.45)'; g.beginPath(); g.ellipse(200, 318, 15, 40, .25, 0, 7); g.ellipse(312, 318, 15, 40, -.25, 0, 7); g.fill();
  g.strokeStyle = 'rgba(45,30,18,.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(262, 236); g.quadraticCurveTo(276, 300, 270, 312); g.quadraticCurveTo(256, 322, 242, 312); g.stroke();
  g.strokeStyle = '#2b1511'; g.lineWidth = 5; g.beginPath(); g.moveTo(214, 366); g.quadraticCurveTo(236, 372, 256, 368); g.quadraticCurveTo(278, 372, 300, 360); g.stroke();
  g.strokeStyle = '#17110c'; g.lineWidth = 8; g.beginPath(); g.moveTo(190, 216); g.quadraticCurveTo(216, 202, 240, 220); g.moveTo(272, 220); g.quadraticCurveTo(298, 202, 324, 216); g.stroke();
  g.fillStyle = '#15100c'; g.beginPath(); g.moveTo(170, 250); g.bezierCurveTo(150, 90, 230, 78, 262, 84); g.bezierCurveTo(350, 80, 360, 170, 342, 250); g.bezierCurveTo(338, 180, 316, 148, 256, 146); g.bezierCurveTo(200, 148, 180, 180, 170, 250); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; for (let i = 0; i < 130; i++) { let x = rnd(w), y = rnd(h); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += rnd(-18, 18), y += rnd(-18, 18)); g.stroke() }
});
const landschaft = s => malen(256, 200, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2c3540'); q.addColorStop(.6, '#77705a'); q.addColorStop(1, '#1c1a12'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.fillStyle = '#12130e'; for (let i = 0; i < 16; i++) { const x = rnd(w), hh = rnd(30, 90); g.fillRect(x, 150 - hh, 3, hh); g.beginPath(); g.ellipse(x, 150 - hh, rnd(8, 18), rnd(14, 28), 0, 0, 7); g.fill() } g.fillRect(0, 145, w, 60) });
const lichtkegel = () => malen(256, 256, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); const q = g.createRadialGradient(128, 128, 0, 128, 128, 126);
  [[0, 255], [.16, 235], [.3, 170], [.42, 205], [.5, 120], [.74, 70], [.8, 92], [.92, 26], [1, 0]].forEach(([a, b]) => q.addColorStop(a, `rgb(${b},${b * .96 | 0},${b * .84 | 0})`)); g.fillStyle = q; g.fillRect(0, 0, w, w) });
export const glanz = malen(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128) });

/* Meshes mit gleichem Material zusammenfassen. Alles mit userData.dyn bleibt beweglich und wird eigene Wurzel. */
export function verschmelze(wurzel, tief = true) {
  const topf = new Map(), wurzeln = [], inv = new THREE.Matrix4(); wurzel.updateMatrixWorld(true); inv.copy(wurzel.matrixWorld).invert();
  const geh = o => { for (const c of [...o.children]) { if (c.userData.dyn || c.isLight || c.isPoints || c.isSprite || c.isInstancedMesh) { if (c.userData.dyn && !c.isMesh) wurzeln.push(c); continue } if (c.isMesh && c.material.isMeshStandardMaterial && c.frustumCulled && !c.children.length) { const k = c.material.uuid + c.castShadow; if (!topf.has(k)) topf.set(k, { m: c.material, s: c.castShadow, l: [] }); topf.get(k).l.push(c) } else if (tief || !c.isGroup) geh(c); else wurzeln.push(c) } };
  geh(wurzel); for (const { m, s, l } of topf.values()) { if (l.length < 2) continue; const g = mergeGeometries(l.map(c => { let q = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); q.clearGroups(); return q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, c.matrixWorld)) })); if (!g) continue; const n = new THREE.Mesh(g, m); n.castShadow = s; n.receiveShadow = true; for (const c of l) c.parent.remove(c); wurzel.add(n) }
  for (const c of wurzeln) verschmelze(c, tief) }

/* ================= Welt ================= */
export async function baueWelt(scene) {
  const uhr = window.SPUKUHR || (() => {}); await RAPIER.init(); uhr('Physik');
  const phys = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); phys.timestep = 1 / 60;
  const W = { scene, phys, RAPIER, props: [], lichter: [], hindernisse: [], kegelTextur: lichtkegel(), t: 0, blitz: 0, blitzT: 12, ereignis: () => {}, ton: () => {} };
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: .75, metalness: 0 }, o));
  const hN = holz('#4a2c1a', false), hB = holz('', true), hD = holz('#2c1a11', false);
  uhr('Holz'); const M = W.M = {
    holz: std({ map: hN, bumpMap: hB, bumpScale: .6, roughness: .5 }), dunkel: std({ map: hD, bumpMap: hB, bumpScale: .6, roughness: .42 }),
    messing: std({ color: 0xa07a3c, metalness: .85, roughness: .34 }), eisen: std({ color: 0x24262a, metalness: .7, roughness: .5 }),
    samt: std({ color: 0x5c1720, roughness: .95 }), samtD: std({ color: 0x3d0f16, roughness: .95 }), wachs: std({ color: 0xd8ccac, roughness: .55, emissive: 0x3a1c08, emissiveIntensity: .7 }),
    porzellan: std({ color: 0xcfd6d2, roughness: .18 }), blau: std({ color: 0x24435c, roughness: .22 }), papier: std({ color: 0xb8a988 }), stein: std({ color: 0x4b4744, roughness: .9 }),
    schwarz: std({ color: 0x060606, roughness: 1 }), schirm: std({ color: 0xb98a56, roughness: .9, side: THREE.DoubleSide, emissive: 0xff9a45, emissiveIntensity: .9 }), stahl: std({ color: 0x4a5258, metalness: .8, roughness: .38 }),
  };
  const mesh = (geo, mat, x = 0, y = 0, z = 0, p) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; if (p) p.add(m); return m };
  const box = (p, mat, w, h, d, x, y, z, r = .012) => mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat, x, y, z, p);
  const zyl = (p, mat, a, b, h, x, y, z, s = 20) => mesh(new THREE.CylinderGeometry(a, b, h, s), mat, x, y, z, p);
  const dreh = (p, mat, pts, x = 0, y = 0, z = 0, s = 28) => mesh(new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(a[0], a[1])), s), mat, x, y, z, p);
  Object.assign(W, { mesh, box, zyl, dreh, std });

  /* ---- Raumhülle ---- */
  const tp = tapete(false), tb = tapete(true); tp.repeat.set(.62, .62); tb.repeat.set(.62, .62);
  const wandM = std({ map: tp, bumpMap: tb, bumpScale: 1.2, roughness: .88 });
  const form = new THREE.Shape([[-5, 0], [2.7, 0], [2.7, 2.3], [3.8, 2.3], [3.8, 0], [5, 0], [5, 3.5], [-5, 3.5]].map(a => new THREE.Vector2(...a)));
  form.holes.push(new THREE.Path([[-3.9, .85], [-3.9, 2.95], [-2.1, 2.95], [-2.1, .85]].map(a => new THREE.Vector2(...a))));
  mesh(new THREE.ExtrudeGeometry(form, { depth: .28, bevelEnabled: false }), wandM, 0, 0, -4.28, scene);
  const seiteGeo = new THREE.PlaneGeometry(8.5, 3.5); { const u = seiteGeo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 8.5, u.getY(i) * 3.5) }
  const wl = mesh(seiteGeo, wandM, -5, 1.75, .25, scene); wl.rotation.y = Math.PI / 2; const wr = mesh(seiteGeo, wandM, 5, 1.75, .25, scene); wr.rotation.y = -Math.PI / 2;
  const dT = holz('#3b2417', false, 8), dB = holz('', true, 8); for (const t of [dT, dB]) { t.repeat.set(2.5, 2.2) }
  const boden = mesh(new THREE.PlaneGeometry(10, 9), std({ map: dT, bumpMap: dB, bumpScale: 1.5, roughness: .46 }), 0, 0, .5, scene); boden.rotation.x = -Math.PI / 2;
  const decke = mesh(new THREE.PlaneGeometry(10, 8.5), std({ color: 0x1b1a18, roughness: 1 }), 0, 3.5, .25, scene); decke.rotation.x = Math.PI / 2;
  for (const x of [-3.2, 0, 3.2]) box(scene, M.dunkel, .2, .2, 8.5, x, 3.42, .25);
  // Holzvertäfelung
  const leiste = (x0, x1, z, ry) => { const l = x1 - x0, g = new THREE.Group(); box(g, M.dunkel, l, .8, .04, 0, .4, 0); box(g, M.holz, l, .07, .08, 0, .82, .02); box(g, M.holz, l, .14, .07, 0, .07, .015); for (let x = -l / 2 + .32; x < l / 2 - .2; x += .62) box(g, M.holz, .46, .46, .03, x, .46, .02, .02); g.rotation.y = ry; g.position.set(...(ry ? [z, 0, (x0 + x1) / 2] : [(x0 + x1) / 2, 0, z])); scene.add(g) };
  leiste(-5, -1.05, -3.98, 0); leiste(1.05, 2.58, -3.98, 0); leiste(3.92, 5, -3.98, 0); leiste(-4, 4.2, -4.98, Math.PI / 2); leiste(-4, 4.2, 4.98, -Math.PI / 2);
  box(scene, M.dunkel, 10, .14, .1, 0, 3.4, -3.95);
  const wand = (x, y, z, w, h, d) => phys.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setFriction(.8));
  wand(0, -.5, 0, 14, 1, 14); wand(0, 2, -4.5, 12, 6, 1); wand(-5.5, 2, 0, 1, 6, 12); wand(5.5, 2, 0, 1, 6, 12); wand(0, 4, 0, 12, 1, 12); wand(0, 2, 5.1, 12, 6, 1);

  /* ---- Fenster, Nacht, Regen ---- */
  W.nacht = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, b: { value: 0 }, s: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t,b,s;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 p=u;float r=0.;for(int i=0;i<3;i++){float k=float(i);vec2 q=vec2(u.x*(22.+k*13.),u.y*3.+t*(.5+k*.35)+h(vec2(floor(u.x*(22.+k*13.)),k))*9.);float d=h(floor(q)+k);vec2 f=fract(q);r+=step(.72,d)*smoothstep(.18,0.,abs(f.x-.5))*smoothstep(0.,.9,f.y)*smoothstep(1.,.92,f.y);}
    p.x+=r*.03;float wol=n(p*vec2(3.,5.)+t*.05)+.5*n(p*9.+t*.08);vec3 c=mix(vec3(.05,.085,.13),vec3(.012,.02,.036),p.y)*(.5+wol*.6);c+=vec3(.55,.68,.9)*b*(.35+wol*.55);
    float baum=0.;for(int i=0;i<5;i++){float k=float(i);float x=.08+k*.21+.02*sin(t*.7+k)*p.y;float w=.017*(1.1-p.y);baum=max(baum,step(abs(p.x-x+.05*sin(p.y*9.+k*2.)),w)*step(p.y,.62+.2*h(vec2(k,3.))));baum=max(baum,step(abs(p.x-x-(p.y-.35-k*.03)*(mod(k,2.)*2.-1.)*.5),.006)*step(.35+k*.03,p.y)*step(p.y,.6+k*.03));}
    c*=1.-baum*.93;
    vec2 e=(p-vec2(.62,.40))*vec2(1.8,2.1);float kopf=smoothstep(.135,.12,length(e*vec2(1.25,.95)-vec2(0.,.27)));float haar=smoothstep(.17,.15,abs(e.x)+.05*smoothstep(.0,.5,-e.y))*step(e.y,.3);float leib=max(kopf,haar*step(-1.,e.y));vec3 fig=vec3(.004);float ge=smoothstep(.085,.06,length((e-vec2(0.,.25))*vec2(1.35,.85)));fig+=vec3(.34,.38,.4)*ge*(.15+b);float au=smoothstep(.026,.016,length((vec2(abs(e.x),e.y)-vec2(.03,.27))*vec2(1.,.8)));fig*=1.-au;c=mix(c,fig,leib*s);
    c+=r*vec3(.10,.13,.17)*(.5+b*2.);gl_FragColor=vec4(c,1.);}` });
  mesh(new THREE.PlaneGeometry(2.1, 2.4), W.nacht, -3, 1.9, -4.27, scene).castShadow = false;
  const rahmen = new THREE.Group(); scene.add(rahmen); for (const x of [-3.9, -3.3, -2.7, -2.1]) box(rahmen, M.holz, x === -3.9 || x === -2.1 ? .12 : .05, 2.2, .1, x, 1.9, -4.1); for (const y of [.85, 1.55, 2.25, 2.95]) box(rahmen, M.holz, 1.9, y === .85 || y === 2.95 ? .12 : .05, .1, -3, y, -4.1); box(rahmen, M.holz, 2.2, .06, .34, -3, .82, -3.95);
  const mond = W.mond = new THREE.SpotLight(0x7fa6d8, 0, 26, .42, .35, 1.2); mond.position.set(-7.6, 6.4, -11.5); mond.target.position.set(-1.7, 0, .2); mond.castShadow = true; mond.shadow.mapSize.set(1024, 1024); mond.shadow.camera.near = 4; mond.shadow.camera.far = 22; mond.shadow.bias = -.0006; mond.shadow.radius = 4; scene.add(mond, mond.target);
  const strahlM = W.strahlM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { a: { value: .05 }, t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float a,t;void main(){float k=smoothstep(0.,.3,u.x)*smoothstep(1.,.7,u.x)*pow(u.y,1.4)*(.75+.25*sin(u.x*30.+t*.3)*sin(u.y*7.-t*.2));gl_FragColor=vec4(.42,.6,.92,k*a);}' });
  for (let i = 0; i < 4; i++) { const g = new THREE.BufferGeometry(), x = -3.75 + i * .5, dx = 2.1, w = .42; g.setAttribute('position', new THREE.Float32BufferAttribute([x, 2.85, -4, x + w, 2.85, -4, x + dx + w * 1.4, .02, -.4 + i * .12, x + dx, .02, -.4 + i * .12], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); g.setIndex([0, 2, 1, 0, 3, 2]); scene.add(new THREE.Mesh(g, strahlM)) }

  /* ---- Flur und Tür ---- */
  const flurM = std({ color: 0x11110f, roughness: 1 }), flur = new THREE.Group(); scene.add(flur); box(flur, flurM, .1, 2.6, 2.6, 2.6, 1.3, -5.6); box(flur, flurM, .1, 2.6, 2.6, 3.9, 1.3, -5.6); box(flur, flurM, 1.4, 2.6, .1, 3.25, 1.3, -6.9); box(flur, flurM, 1.4, .1, 2.6, 3.25, 2.4, -5.6); box(flur, M.dunkel, 1.4, .02, 2.8, 3.25, -.012, -5.5);
  for (const x of [2.63, 3.87]) box(scene, M.holz, .14, 2.42, .12, x, 1.21, -3.98); box(scene, M.holz, 1.4, .16, .12, 3.25, 2.36, -3.98);
  const tuer = W.tuer = new THREE.Group(); tuer.position.set(2.72, 0, -4.02); scene.add(tuer); box(tuer, M.dunkel, 1.06, 2.26, .07, .53, 1.14, 0); for (const [y, h] of [[.6, .8], [1.62, .95]]) for (const x of [.29, .77]) for (const z of [.035, -.035]) box(tuer, M.holz, .36, h, .02, x, y, z, .02); mesh(new THREE.SphereGeometry(.035, 14, 10), M.messing, .97, 1.05, .08, tuer); mesh(new THREE.SphereGeometry(.035, 14, 10), M.messing, .97, 1.05, -.08, tuer);
  W.tuerW = 0; W.tuerZiel = 0; W.tuerV = 0;

  /* ---- Kamin ---- */
  const kamin = new THREE.Group(); scene.add(kamin); box(kamin, M.stein, .34, 1.25, .5, -.82, .625, -3.75, .03); box(kamin, M.stein, .34, 1.25, .5, .82, .625, -3.75, .03); box(kamin, M.stein, 1.98, .34, .5, 0, 1.1, -3.75, .03); box(kamin, M.dunkel, 2.3, .09, .66, 0, 1.315, -3.7, .02); box(kamin, M.schwarz, 1.3, .95, .05, 0, .47, -3.97); box(kamin, M.stein, 2.1, .06, .5, 0, .03, -3.35, .02);
  for (const [x, r, a] of [[-.16, .06, .2], [.17, .055, -.25], [0, .05, .08]]) { const s = zyl(kamin, W.glutM ||= std({ color: 0x120a07, emissive: 0xff3a0a, emissiveIntensity: .9 }), r, r, .62, x * .6, .12 + Math.abs(x) * .4, -3.72); s.rotation.z = Math.PI / 2 + a }
  wand(-.0, .65, -3.75, 2.05, 1.32, .55);
  // Flammen als kleine Billboard-Shader
  const flammenM = (n) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, l: { value: 1 }, n: { value: n } }, vertexShader: 'varying vec2 u;void main(){u=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);vec2 s=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));p.xy+=position.xy*s;gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec2 u;uniform float t,l,n;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 p=u*2.-1.;p.x*=n;float w=(ns(vec2(p.x*2.5,u.y*3.-t*2.6))-.5)*u.y;p.x+=w*.9;float zun=n>1.5?.55+.45*ns(vec2(p.x*2.2+3.,t*1.1)):1.;float y=u.y/max(l*zun,.02);float b=(n>1.5?n*.82:.34)*sqrt(max(0.,1.-y))*smoothstep(0.,.16,y);float d=smoothstep(b,b*.2,abs(p.x))*step(y,1.);vec3 c=mix(vec3(1.,.22,.03),vec3(1.,.78,.38),d*d);gl_FragColor=vec4(c*d*(1.8-u.y),d*min(1.,l*3.));}` });
  const licht = (name, farbe, staerke, weite, ort, eltern, o = {}) => { const p = new THREE.PointLight(farbe, staerke, weite, 1.7); p.position.copy(ort); (eltern || scene).add(p);
    const L = Object.assign({ name, p, basis: staerke, stufe: 1, ziel: 1, flammen: [], glueh: [], kaputt: false, flacker: rnd(99), zitter: 0, radius: .5 }, o); W.lichter.push(L); return L };
  const flamme = (eltern, x, y, z, s, L, breit = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flammenM(breit)); m.scale.set(s * breit * .62, s, 1); m.position.set(x, y + s * .42, z); eltern.add(m); L.flammen.push(m); return m };
  const feuer = licht('Kamin', 0xff6a24, 9, 7, V(0, .5, -3.25), null, { ziel: .55, stufe: .55, radius: .8 }); flamme(kamin, 0, .12, -3.62, .72, feuer, 2);

  /* ---- Porträt: Augen folgen ---- */
  const bild = W.bild = new THREE.Group(); bild.position.set(0, 2.25, -3.93); scene.add(bild); const bm = mesh(new THREE.PlaneGeometry(.92, 1.15), std({ map: portraet(), roughness: .5 }), 0, 0, .035, bild); bm.castShadow = false;
  for (const [w, h, x, y] of [[1.12, .11, 0, .62], [1.12, .11, 0, -.62], [.11, 1.32, .5, 0], [.11, 1.32, -.5, 0]]) box(bild, M.messing, w, h, .09, x, y, .04, .035);
  W.bildAugen = [-.0719, .0719].map(x => { const g = new THREE.Group(); g.position.set(x, .137, .038); bild.add(g); const w = new THREE.Mesh(new THREE.CircleGeometry(.034, 20), std({ color: 0xb8ad93, roughness: .3 })); w.scale.y = .62; g.add(w); const i = new THREE.Mesh(new THREE.CircleGeometry(.0165, 18), std({ color: 0x0c0a08, roughness: .1, emissive: 0xff5522, emissiveIntensity: 0 })); i.position.z = .002; g.add(i); return i });
  W.bildBlick = V(0, 0, 1);

  /* ---- Tresor hinter kleinem Bild ---- */
  const tr = W.tresor = new THREE.Group(); tr.position.set(1.72, 1.55, -3.99); scene.add(tr); box(tr, M.eisen, .5, .42, .06, 0, 0, 0); box(tr, M.stahl, .42, .34, .05, 0, 0, .03, .02); const rad = W.tresorRad = new THREE.Group(); rad.position.set(-.05, 0, .07); tr.add(rad); zyl(rad, M.messing, .06, .06, .03, 0, 0, 0).rotation.x = Math.PI / 2; for (let i = 0; i < 3; i++) { const s = box(rad, M.messing, .19, .016, .016, 0, 0, .012); s.rotation.z = i * Math.PI / 3 } W.rahmenKlein = new THREE.Group(); W.rahmenKlein.position.set(-.34, 0, .06); tr.add(W.rahmenKlein); mesh(new THREE.PlaneGeometry(.6, .46), std({ map: landschaft() }), .34, 0, .03, W.rahmenKlein); for (const [w, h, x, y] of [[.72, .06, .34, .25], [.72, .06, .34, -.25], [.06, .56, .02, 0], [.06, .56, .66, 0]]) box(W.rahmenKlein, M.dunkel, w, h, .05, x, y, .02, .02);

  /* ---- Teppich ---- */
  const tm = mesh(new THREE.PlaneGeometry(4.6, 3.1), std({ map: teppich(), roughness: 1 }), -.1, .006, .35, scene); tm.rotation.x = -Math.PI / 2; tm.castShadow = false;

  /* ---- Bewegliche Gegenstände ---- */
  const prop = (name, gruppe, kol, o) => {
    const [x, y, z] = o.pos, b = phys.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, o.ry || 0, 0))).setLinearDamping(.25).setAngularDamping(.9).setCcdEnabled(o.kg < 6));
    let vol = 0; for (const k of kol) vol += k[0] === 'z' ? k[1] * k[1] * Math.PI * k[2] : k[1] * k[2] * k[3];
    for (const k of kol) { const d = k[0] === 'z' ? RAPIER.ColliderDesc.cylinder(k[2] / 2, k[1]).setTranslation(k[3] || 0, k[4] || 0, k[5] || 0) : RAPIER.ColliderDesc.cuboid(k[1] / 2, k[2] / 2, k[3] / 2).setTranslation(k[4] || 0, k[5] || 0, k[6] || 0); phys.createCollider(d.setDensity(o.kg / vol).setFriction(.75).setRestitution(.12), b) }
    b.sleep(); scene.add(gruppe); gruppe.position.set(x, y, z); if (o.ry) gruppe.rotation.y = o.ry;
    const P = Object.assign({ name, g: gruppe, b, mitte: V(0, o.my || 0, 0), radius: .3, halter: [], v: V(), klang: 'klopf', heil: true, start: { p: [x, y, z], q: { ...b.rotation() } }, hell: 0 }, o); W.props.push(P); return P };
  W.prop = prop; const G = () => new THREE.Group(); let g;

  // Sessel
  const sessel = (x, z, ry) => { g = G(); box(g, M.samt, .86, .26, .8, 0, .34, .02, .1); box(g, M.samtD, .7, .17, .64, 0, .52, .06, .07); const l = box(g, M.samt, .86, .84, .22, 0, .83, -.33, .1); l.rotation.x = -.12; for (const s of [-1, 1]) { box(g, M.samt, .2, .42, .78, s * .4, .56, .03, .09); zyl(g, M.dunkel, .03, .02, .22, s * .33, .11, .33); zyl(g, M.dunkel, .03, .02, .22, s * .33, .11, -.33); const o = mesh(new THREE.SphereGeometry(.17, 16, 12), M.samt, s * .37, 1.02, -.32, g); o.scale.set(.75, 1.1, .7) } for (let i = 0; i < 6; i++) mesh(new THREE.SphereGeometry(.014, 8, 6), M.messing, -.22 + (i % 3) * .22, .8 + (i / 3 | 0) * .18, -.215, g);
    return prop('Sessel', g, [['b', .9, .5, .8, 0, .37, 0], ['b', .86, .7, .22, 0, .85, -.34]], { pos: [x, .01, z], ry, kg: 26, schwer: true, my: .6, radius: .55, klang: 'rums', hoehe: 1.2 }) };
  W.sessel = sessel(-1.75, .15, 1.15); sessel(1.75, .35, -1.0);
  // Couchtisch
  g = G(); box(g, M.dunkel, 1.3, .06, .72, 0, .43, 0, .025); box(g, M.holz, 1.16, .09, .58, 0, .37, 0); for (const x of [-.56, .56]) for (const z of [-.28, .28]) dreh(g, M.dunkel, [[.02, 0], [.034, .03], [.02, .08], [.036, .2], [.024, .3], [.03, .37]], x, 0, z, 12);
  prop('Tisch', g, [['b', 1.3, .09, .72, 0, .415, 0], ['b', 1.1, .06, .5, 0, .03, 0]], { pos: [-.05, .005, .7], kg: 16, schwer: true, my: .4, radius: .6, klang: 'rums', hoehe: .5 });
  // Leuchter
  const leuchter = (x, y, z, name) => { g = G(); dreh(g, M.messing, [[0, 0], [.1, 0], [.095, .02], [.03, .045], [.016, .1], [.028, .16], [.014, .22], [.02, .3], [.045, .32], [.045, .335], [0, .335]]); for (const s of [-1, 1]) { const a = mesh(new THREE.TorusGeometry(.075, .009, 8, 16, Math.PI), M.messing, s * .075, .27, 0, g); a.rotation.z = Math.PI; dreh(g, M.messing, [[0, 0], [.03, .01], [.032, .03], [0, .03]], s * .15, .265, 0, 14) }
    const L = licht(name, 0xffa04a, 3.4, 5.5, V(0, .62, .05), g, { radius: .3 }); for (const [cx, cy, h] of [[-.15, .29, .13], [0, .33, .17], [.15, .29, .1]]) { zyl(g, M.wachs, .017, .019, h, cx, cy + h / 2, 0, 12); flamme(g, cx, cy + h - .015, 0, .115, L) }
    const P = prop('Leuchter', g, [['z', .1, .04, 0, .02, 0], ['z', .03, .3, 0, .18, 0], ['b', .34, .12, .05, 0, .36, 0]], { pos: [x, y, z], kg: 1.6, my: .28, radius: .24, licht: L, klang: 'klopf' }); L.prop = P; return P };
  leuchter(.32, .47, .62, 'Kerzen'); leuchter(-.72, 1.37, -3.62, 'Kaminkerzen'); leuchter(4.5, .925, 1.12, 'Kerzen am Fenster');
  // Vasen, Flaschen, Bücher
  const vase = (x, y, z, m, s = 1) => { g = G(); dreh(g, m, [[0, 0], [.055, 0], [.06, .015], [.1, .11], [.105, .17], [.06, .27], [.038, .32], [.055, .36], [.048, .36], [.03, .32]].map(a => [a[0] * s, a[1] * s])); if (m === M.blau) dreh(g, M.messing, [[.106 * s, .15 * s], [.109 * s, .16 * s], [.106 * s, .17 * s]]); return prop('Vase', g, [['z', .085 * s, .34 * s, 0, .17 * s, 0]], { pos: [x, y, z], kg: 1.2 * s, my: .17 * s, radius: .22 * s, bruch: 3.1, klang: 'vase', farbe: m.color }) };
  vase(-.38, .47, .84, M.blau); vase(.74, 1.37, -3.62, M.porzellan, .95); vase(4.6, .93, 1.52, M.porzellan, 1.0); vase(-4.62, 2.05, -1.9, M.blau, .8);
  const flasche = (x, y, z) => { g = G(); dreh(g, std({ color: 0x1d3a22, roughness: .08, transparent: true, opacity: .8 }), [[0, 0], [.04, 0], [.042, .15], [.016, .21], [.015, .28], [.019, .285], [0, .285]], 0, 0, 0, 16); return prop('Flasche', g, [['z', .04, .28, 0, .14, 0]], { pos: [x, y, z], kg: .7, my: .14, radius: .18, bruch: 3.4, klang: 'glas', farbe: new THREE.Color(0x2f6b3a) }) };
  flasche(4.5, .93, .45); flasche(4.62, .93, .28);
  const buchF = [0x4a1a1c, 0x1d3540, 0x3d3a1c, 0x2d2030, 0x5a3b1c, 0x1f3626].map(c => std({ color: c, roughness: .7 }));
  const buch = (x, y, z, i, h) => { g = G(); box(g, buchF[i % 6], .2, h, .05, 0, h / 2, 0, .006); box(g, M.papier, .19, h - .02, .036, .008, h / 2, 0, .002); for (const q of [.18, .82]) box(g, M.messing, .012, .012, .052, -.097, h * q, 0, .003); return prop('Buch', g, [['b', .2, h, .05, 0, h / 2, 0]], { pos: [x, y, z], ry: Math.PI + rnd(-.04, .04), kg: .8, my: h / 2, radius: .15, klang: 'klopf' }) };

  // Regal links (fest), Bücher darin beweglich
  const reg = G(); reg.position.set(-4.72, 0, -1.55); scene.add(reg); for (const z of [-.95, .95]) box(reg, M.dunkel, .36, 2.5, .06, 0, 1.25, z); for (const y of [.12, .62, 1.12, 1.62, 2.02, 2.47]) { box(reg, M.dunkel, .36, .045, 1.9, 0, y, 0); wand(-4.72, y, -1.55, .36, .045, 1.9) } box(reg, M.schwarz, .02, 2.4, 1.9, -.17, 1.25, 0); wand(-4.72, 1.25, -2.5, .36, 2.5, .06); wand(-4.72, 1.25, -.6, .36, 2.5, .06); wand(-4.93, 1.25, -1.55, .05, 2.5, 1.9);
  { let n = 0; for (const [y, von, bis] of [[1.148, -2.35, -1.35], [.648, -1.9, -.75], [1.648, -1.65, -.75]]) for (let z = von; z < bis; z += .062) buch(-4.66, y, z, n++, rnd(.25, .33)) }
  // Totes Buchregal-Füllmaterial (instanziert, nicht greifbar)
  { const im = new THREE.InstancedMesh(new RoundedBoxGeometry(.2, .3, .05, 1, .006), std({ roughness: .8 }), 60), o = new THREE.Object3D(); let n = 0; for (const [y, a, b] of [[.143, -2.4, -.7], [.648, -2.42, -1.98], [1.648, -2.42, -1.75]]) for (let z = a; z < b && n < 60; z += .058) { o.position.set(-4.74, y + .14, z); o.scale.set(1, rnd(.75, 1), 1); o.updateMatrix(); im.setMatrixAt(n, o.matrix); im.setColorAt(n++, buchF[rnd(6) | 0].color) } im.count = n; im.castShadow = im.receiveShadow = true; scene.add(im) }

  // Sideboard rechts vorn mit Spieluhr und Lampe
  g = G(); g.position.set(4.6, 0, .85); scene.add(g); box(g, M.dunkel, .62, .72, 1.7, 0, .5, 0, .02); box(g, M.holz, .7, .05, 1.8, 0, .895, 0, .02); for (const z of [-.55, 0, .55]) { box(g, M.holz, .02, .54, .48, -.315, .52, z, .01); mesh(new THREE.SphereGeometry(.02, 10, 8), M.messing, -.34, .55, z, g) } for (const x of [-.25, .25]) for (const z of [-.78, .78]) zyl(g, M.dunkel, .035, .025, .15, x, .075, z); wand(4.6, .46, .85, .7, .92, 1.8);
  g = G(); box(g, M.holz, .24, .11, .17, 0, .055, 0, .01); const deck = box(g, M.holz, .24, .02, .17, 0, .16, -.08, .006); deck.rotation.x = -1.15; zyl(g, M.messing, .02, .02, .16, 0, .115, 0, 12).rotation.z = Math.PI / 2; const kurbel = W.kurbel = G(); kurbel.position.set(-.13, .06, 0); g.add(kurbel); box(kurbel, M.messing, .01, .07, .01, 0, .03, 0); mesh(new THREE.SphereGeometry(.012, 8, 6), M.messing, -.01, .065, 0, kurbel);
  W.spieluhr = prop('Spieluhr', g, [['b', .24, .12, .17, 0, .06, 0]], { pos: [4.42, .925, .85], ry: -1.1, kg: 1, my: .08, radius: .24, klang: 'klopf' });
  // Stehlampe
  g = G(); dreh(g, M.messing, [[0, 0], [.17, 0], [.165, .025], [.03, .05], [.015, .1], [.015, 1.32], [0, 1.32]]); const sch = dreh(g, M.schirm.clone(), [[.22, 1.2], [.13, 1.5]]); sch.castShadow = false; const lampe = licht('Lampe', 0xffb266, 7, 6.5, V(0, 1.33, 0), g, { ziel: .8, stufe: .8, elektrisch: true, radius: .4 }); lampe.glueh.push(sch.material);
  lampe.prop = prop('Lampe', g, [['z', .17, .05, 0, .025, 0], ['z', .03, 1.2, 0, .65, 0], ['z', .17, .3, 0, 1.35, 0]], { pos: [-3.0, .005, .35], kg: 4, my: .9, radius: .42, licht: lampe, bruch: 5, klang: 'glas', bleibt: true, farbe: new THREE.Color(0xc99a62) });
  // Standuhr
  g = G(); box(g, M.dunkel, .5, .5, .34, 0, .25, 0, .02); box(g, M.holz, .38, 1.05, .26, 0, 1.0, 0, .015); box(g, M.schwarz, .24, .85, .02, 0, 1.0, .125); box(g, M.dunkel, .5, .52, .34, 0, 1.76, 0, .02); dreh(g, M.dunkel, [[0, .22], [.05, .2], [.16, .1], [.27, 0], [0, 0]], 0, 2.02, 0, 4).rotation.y = Math.PI / 4; const zb = zyl(g, M.papier, .19, .19, .015, 0, 1.78, .175, 32); zb.rotation.x = Math.PI / 2; for (let i = 0; i < 12; i++) box(g, M.schwarz, .01, i % 3 ? .02 : .036, .004, Math.sin(i * .5236) * .16, 1.78 + Math.cos(i * .5236) * .16, .185, .001);
  W.zeiger = [.09, .135].map(l => { const z = G(); z.position.set(0, 1.78, .19); box(z, M.schwarz, .012, l, .004, 0, l / 2, 0, .001); g.add(z); return z }); const pd = W.pendel = G(); pd.position.set(0, 1.4, .145); g.add(pd); box(pd, M.messing, .01, .6, .005, 0, -.3, 0, .002); zyl(pd, M.messing, .06, .06, .012, 0, -.62, 0).rotation.x = Math.PI / 2;
  W.uhr = prop('Standuhr', g, [['b', .5, 2.15, .34, 0, 1.075, 0]], { pos: [-4.45, .005, -3.45], ry: .5, kg: 34, schwer: true, my: 1.2, radius: .6, klang: 'rums', hoehe: 2.2 });
  // Truhe vorn links, Hocker vorn rechts
  g = G(); box(g, M.holz, .95, .4, .5, 0, .2, 0, .02); const dk = W.truhe = G(); dk.position.set(0, .4, -.25); g.add(dk); const dm = mesh(new THREE.CylinderGeometry(.25, .25, .95, 20, 1, false, 0, Math.PI), M.holz, 0, 0, .25, dk); dm.rotation.z = Math.PI / 2; dm.scale.x = .55; for (const x of [-.36, 0, .36]) { box(g, M.eisen, .05, .41, .515, x, .2, 0, .004); } box(g, M.messing, .09, .1, .02, 0, .33, .255);
  prop('Truhe', g, [['b', .95, .5, .5, 0, .25, 0]], { pos: [-2.9, .005, 2.35], ry: .25, kg: 24, schwer: true, my: .3, radius: .5, klang: 'rums', hoehe: .6 });
  g = G(); zyl(g, M.samt, .2, .2, .09, 0, .43, 0); zyl(g, M.holz, .2, .18, .04, 0, .37, 0); for (let i = 0; i < 3; i++) { const s = zyl(g, M.dunkel, .02, .015, .4, Math.sin(i * 2.09) * .15, .19, Math.cos(i * 2.09) * .15); s.rotation.set(Math.cos(i * 2.09) * -.15, 0, Math.sin(i * 2.09) * .15) } prop('Hocker', g, [['z', .2, .13, 0, .41, 0], ['z', .16, .05, 0, .03, 0]], { pos: [2.55, .005, 2.2], kg: 5, my: .35, radius: .3, klang: 'klopf' });
  // Schädel und Globus
  g = G(); const sk = mesh(new THREE.SphereGeometry(.085, 20, 16), M.papier, 0, .1, 0, g); sk.scale.set(.88, 1, 1.1); box(g, M.papier, .09, .06, .08, 0, .03, .045, .025); for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.024, 12, 8), M.schwarz, s * .034, .092, .075, g); mesh(new THREE.ConeGeometry(.012, .025, 3), M.schwarz, 0, .062, .09, g); prop('Schädel', g, [['z', .08, .17, 0, .09, 0]], { pos: [.2, 1.37, -3.6], ry: .2, kg: 1, my: .09, radius: .17, klang: 'klopf' });
  g = G(); dreh(g, M.messing, [[0, 0], [.11, 0], [.1, .02], [.015, .04], [.015, .1], [0, .1]]); mesh(new THREE.SphereGeometry(.14, 24, 18), std({ map: malen(256, 128, (c) => { c.fillStyle = '#274048'; c.fillRect(0, 0, 256, 128); flecken(c, 256, 128, 26, '150,120,70', 8, 34, .95) }), roughness: .4 }), 0, .24, 0, g); const ri = mesh(new THREE.TorusGeometry(.155, .006, 8, 40), M.messing, 0, .24, 0, g); ri.rotation.z = .4; prop('Globus', g, [['z', .11, .05, 0, .025, 0], ['z', .13, .26, 0, .24, 0]], { pos: [4.55, .925, 1.05 - .5 + .55 + .0], kg: 1.4, my: .22, radius: .22, klang: 'klopf' }).start; W.props.at(-1).b.setTranslation({ x: 4.6, y: .925, z: .62 }, false); W.props.at(-1).start.p = [4.6, .925, .62];

  // Kronleuchter an der Kette
  g = G(); dreh(g, M.messing, [[0, -.2], [.03, -.17], [.05, -.1], [.02, 0], [.035, .12], [.012, .3], [0, .3]]); mesh(new THREE.TorusGeometry(.42, .018, 10, 40), M.messing, 0, -.02, 0, g).rotation.x = Math.PI / 2; const kl = licht('Kronleuchter', 0xffa658, 0, 9, V(0, -.75, 0), g, { ziel: 0, stufe: 0, voll: 8, radius: .5 });
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a) * .42, z = Math.sin(a) * .42, s = box(g, M.messing, .42, .014, .014, x / 2, -.02, z / 2); s.rotation.y = -a; dreh(g, M.messing, [[0, 0], [.04, .012], [.035, .03], [0, .03]], x, 0, z, 12); zyl(g, M.wachs, .015, .017, .12, x, .08, z, 10); flamme(g, x, .13, z, .11, kl); for (let k = 0; k < 2; k++) { const t = mesh(new THREE.OctahedronGeometry(.022), M.porzellan, x * (1 - k * .4), -.09 - k * .04, z * (1 - k * .4), g); t.scale.y = 1.9 } }
  W.kron = prop('Kronleuchter', g, [['z', .44, .1, 0, 0, 0], ['z', .06, .4, 0, .05, 0]], { pos: [.1, 2.78, .5], kg: 14, my: 0, radius: .5, licht: kl, bruch: 3.2, bleibt: true, klang: 'kronleuchter', farbe: new THREE.Color(0xffe2ac), haengt: true }); kl.prop = W.kron;
  const anker = phys.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(.1, 3.42, .5)); W.kronAnker = anker; W.haengen = () => { W.kronJoint = phys.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: -.32, z: 0 }, { x: 0, y: .32, z: 0 }), anker, W.kron.b, true) }; W.haengen(); W.kron.b.setAngularDamping(1.6);
  W.kette = zyl(scene, M.eisen, .012, .012, 1, 0, 3, 0, 6);

  /* ---- Schaukelstuhl mit Puppe ---- */
  g = G(); const wipp = W.wipp = G(); g.add(wipp); box(wipp, M.dunkel, .5, .04, .46, 0, .4, 0); for (const s of [-1, 1]) { const k = mesh(new THREE.TorusGeometry(.95, .018, 8, 26, .95), M.dunkel, s * .22, .95 + .015, 0, wipp); k.rotation.set(0, Math.PI / 2, 0); k.geometry.rotateZ(-Math.PI / 2 - .475); for (const z of [-.2, .2]) zyl(wipp, M.dunkel, .017, .017, .4, s * .22, .21, z, 10); zyl(wipp, M.dunkel, .017, .017, .85, s * .22, .8, -.24, 10).rotation.x = -.14; box(wipp, M.dunkel, .05, .03, .46, s * .25, .63, -.01); zyl(wipp, M.dunkel, .014, .014, .23, s * .25, .52, .18, 8) } for (let i = 0; i < 5; i++) zyl(wipp, M.dunkel, .009, .009, .72, -.15 + i * .075, .78, -.24, 8).rotation.x = -.14; box(wipp, M.dunkel, .5, .11, .03, 0, 1.18, -.295, .012).rotation.x = -.14;
  const pu = W.puppe = G(); pu.position.set(0, .42, .02); wipp.add(pu); const kleid = std({ color: 0x9d9a90, roughness: 1 }), haut = std({ color: 0xd9cdbf, roughness: .28 }), haarM = std({ color: 0x17100c, roughness: .8 });
  dreh(pu, kleid, [[0, 0], [.17, 0], [.16, .02], [.085, .13], [.07, .2], [.05, .29], [0, .3]]); dreh(pu, std({ color: 0x5c1720, roughness: 1 }), [[.086, .125], [.092, .14], [.08, .155]]); for (const s of [-1, 1]) { const b = zyl(pu, haut, .02, .022, .2, s * .06, .0, .18, 10); b.rotation.x = 1.35; mesh(new THREE.SphereGeometry(.032, 10, 8), M.schwarz, s * .06, -.02, .29, pu); const a = zyl(pu, kleid, .02, .03, .19, s * .1, .2, .04, 10); a.rotation.set(-.6, 0, s * .45); mesh(new THREE.SphereGeometry(.02, 10, 8), haut, s * .14, .12, .1, pu) }
  const pk = W.puppenKopf = G(); pk.position.set(0, .33, 0); pu.add(pk); const kp = mesh(new THREE.SphereGeometry(.105, 28, 22), haut, 0, .09, 0, pk); kp.scale.set(.95, 1.06, .95); const hh = mesh(new THREE.SphereGeometry(.113, 24, 18, 0, 7, 0, 1.75), haarM, 0, .1, -.014, pk); hh.rotation.x = -.42; for (const s of [-1, 1]) { const z = mesh(new THREE.CapsuleGeometry(.024, .15, 5, 10), haarM, s * .108, .02, -.01, pk); z.rotation.z = s * .12; mesh(new THREE.SphereGeometry(.022, 8, 6), M.samt, s * .1, .105, 0, pk);
    mesh(new THREE.SphereGeometry(.024, 16, 12), std({ color: 0xe8e6e0, roughness: .06 }), s * .038, .098, .079, pk); const ir = mesh(new THREE.SphereGeometry(.0125, 12, 10), std({ color: 0x05070a, roughness: .03, emissive: 0x9fc8ff, emissiveIntensity: 0 }), s * .038, .098, .0955, pk); (W.puppenAugen ||= []).push(ir) } const mu = mesh(new THREE.SphereGeometry(.013, 10, 8), std({ color: 0x5b1218, roughness: .4 }), 0, .045, .096, pk); mu.scale.set(1.2, .55, .5);
  for (const [x, y, l, r] of [[.05, .16, .05, .5], [.066, .13, .035, -.7], [.04, .135, .03, 1.3]]) { const k = box(pk, M.schwarz, .0025, l, .002, x, y - .02, .083, .0008); k.rotation.z = r }
  W.stuhl = prop('Schaukelstuhl', g, [['b', .5, .1, .7, 0, .06, 0], ['b', .5, .3, .46, 0, .5, 0], ['b', .5, .7, .08, 0, .85, -.28]], { pos: [3.95, .005, -1.7], ry: -.75, kg: 9, my: .6, radius: .45, klang: 'rums', hoehe: 1.2 });

  /* ---- Vorhänge (Verlet) ---- */
  const vh = W.vorhaenge = [-4.12, -1.88].map((x0, k) => { const n = 11, m = 13, geo = new THREE.PlaneGeometry(1, 1, n - 1, m - 1), p = [], o = [], a = []; const s = k ? 1 : -1; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = V(x0 - s * .24 + s * i * .045 * 1.0, 3.1 - j * .235, -3.82 + (i % 2) * .09); p.push(q); o.push(q.clone()); a.push(q.clone()) } const ms = mesh(geo, std({ color: 0x4a1119, roughness: .95, side: THREE.DoubleSide }), 0, 0, 0, scene); ms.frustumCulled = false; return { n, m, p, o, a, geo } }); const st = zyl(scene, M.messing, .022, .022, 3.1, -3, 3.13, -3.78, 10); st.rotation.z = Math.PI / 2;
  W.vorhangStoss = [];
  const abst = [[1, 0, .05], [0, 1, .236]], tmp = V();
  function stoff(dt) { const wind = .5 + .5 * Math.sin(W.t * .7) + W.blitz; for (const c of vh) { const { n, m, p, o, a } = c;
      for (let i = n; i < p.length; i++) { const q = p[i], vx = (q.x - o[i].x) * .985, vy = (q.y - o[i].y) * .985, vz = (q.z - o[i].z) * .985; o[i].copy(q); q.x += vx; q.y += vy - 9.8 * dt * dt * .6; q.z += vz + wind * dt * dt * (1.1 + Math.sin(W.t * 2.3 + q.y * 3 + i) * 1.3);
        for (const s of W.vorhangStoss) { tmp.subVectors(q, s); const d = tmp.length(); if (d < .34) q.addScaledVector(tmp, (.34 - d) / d * .3) } if (q.z < -3.9) q.z = -3.9 }
      for (let r = 0; r < 3; r++) { for (const [ix, iy, L] of abst) for (let j = 0; j < m - iy; j++) for (let i = 0; i < n - ix; i++) { const A = j * n + i, B = A + ix + iy * n, u = p[A], v = p[B]; tmp.subVectors(v, u); const d = tmp.length(), l = ix ? L * 1.7 : L; if (ix && d < l) continue; const f = (d - l) / d * .5; if (A >= n) u.addScaledVector(tmp, f); if (B >= n) v.addScaledVector(tmp, -f) } for (let i = 0; i < n; i++) p[i].copy(a[i]) }
      const at = c.geo.attributes.position; for (let i = 0; i < p.length; i++) at.setXYZ(i, p[i].x, p[i].y, p[i].z); at.needsUpdate = true; c.geo.computeVertexNormals() } }

  /* ---- Staub ---- */
  { const n = 260, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([rnd(-4.8, 4.8), rnd(.1, 3.3), rnd(-3.8, 3.4)], i * 3); const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(a, 3)); W.staub = new THREE.Points(ge, new THREE.PointsMaterial({ size: .017, map: glanz, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xbfd0e6 })); W.staub.frustumCulled = false; scene.add(W.staub) }
  /* ---- Scherben ---- */
  const NS = 170, sI = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.035), std({ roughness: .2, side: THREE.DoubleSide }), NS), sch_ = [], ob = new THREE.Object3D(); sI.castShadow = true; sI.frustumCulled = false; scene.add(sI); for (let i = 0; i < NS; i++) { sch_.push({ p: V(0, -9, 0), v: V(), r: V(), w: V(), s: 1, an: false }); sI.setColorAt(i, new THREE.Color(1, 1, 1)); ob.position.y = -9; ob.updateMatrix(); sI.setMatrixAt(i, ob.matrix) } let sn = 0;
  W.scherben = (p, farbe, n = 24, v0 = V()) => { for (let i = 0; i < n; i++) { const s = sch_[sn], k = sn; sn = (sn + 1) % NS; s.p.copy(p).add(V(rnd(-.08, .08), rnd(0, .1), rnd(-.08, .08))); s.v.set(rnd(-2, 2), rnd(.4, 3), rnd(-2, 2)).addScaledVector(v0, .3); s.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)); s.s = rnd(.4, 1.5); s.an = true; sI.setColorAt(k, farbe) } sI.instanceColor.needsUpdate = true };

  /* ---- Grundlicht ---- */
  W.hemi = new THREE.HemisphereLight(0x5a7291, 0x20150e, .32); scene.add(W.hemi); const rand = W.rand = new THREE.DirectionalLight(0x6f93c4, .34); rand.position.set(-4, 5, 7); scene.add(rand);
  // Zwei Taschenlampen haengen von Anfang an in der Szene. Kaeme eine erst mit dem Einbrecher dazu, muesste das Handy mitten im Spiel alle Materialien neu vorbereiten.
  W.taschenlampen = [0, 1].map(() => { const sp = new THREE.SpotLight(0xfff0d2, 0, 13, .4, .5, 1.35); sp.map = W.kegelTextur; sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.camera.near = .25; sp.shadow.camera.far = 12; sp.shadow.bias = -.0008; sp.shadow.radius = 3; sp.shadow.autoUpdate = false; sp.shadow.needsUpdate = true; scene.add(sp, sp.target); return sp });
  W.handLichter = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xffffff, 0, 1.7, 1.6); scene.add(l); return l });

  for (const o of [W.kurbel, W.truhe, W.wipp, W.puppe, W.puppenKopf, W.pendel, ...W.zeiger, W.tuer, W.bild, W.tresorRad, W.rahmenKlein, W.kette, ...W.puppenAugen, ...W.bildAugen]) o.userData.dyn = true; for (const P of W.props) P.g.userData.dyn = true;
  uhr('Moebel'); verschmelze(scene); uhr('Zusammengefasst');

  W.zerbrich = P => { if (!P.heil) return; P.heil = false; const p = V().copy(P.b.translation()).add(V(0, P.my || 0, 0)); W.scherben(p, P.farbe || new THREE.Color(1, 1, 1), P === W.kron ? 60 : 24, P.v); W.ton(P.klang, p, 1); if (P.licht) { P.licht.kaputt = true; P.licht.ziel = 0; if (P.licht.elektrisch) W.ton('strom', p, .8) } if (!P.bleibt) { P.weg = true; P.g.visible = false; P.b.setEnabled(false); P.halter.length = 0 } };
  W.kronAb = () => { if (W.kronJoint) { phys.removeImpulseJoint(W.kronJoint, true); W.kronJoint = null; W.kron.b.setLinvel({ x: 0, y: -1.5, z: 0 }, true); W.ton('kette', W.kron.g.position, 1) } };

  /* ---- Ein Physikschritt ---- */
  const q = V(), vv = V();
  W.schritt = dt => {
    for (const P of W.props) P.v.copy(P.b.linvel());
    phys.step();
    for (const P of W.props) { if (P.weg) continue; vv.copy(P.b.linvel()); const stoss = q.subVectors(vv, P.v).length();
      if (stoss > 1.5 && W.t > 1 && (P.ruhe || 0) < W.t) { P.ruhe = W.t + .16; const laut = clamp(stoss / 7) * (P.schwer ? 1.3 : P.kg > 3 ? 1 : .8); const ort = V().copy(P.b.translation());
        if (P.bruch && stoss > P.bruch && !(P.halter.length && stoss < P.bruch * 1.6)) W.zerbrich(P); else W.ton(P.klang === 'glas' || P.klang === 'vase' || P.klang === 'kronleuchter' ? 'klopf' : P.klang, ort, clamp(laut, .12, 1)); W.ereignis('krach', ort, P.heil ? laut : Math.max(laut, .9), P) }
      const t = P.b.translation(), r = P.b.rotation(); P.g.position.set(t.x, t.y, t.z); P.g.quaternion.set(r.x, r.y, r.z, r.w);
      if (t.y < -2 || Math.abs(t.x) > 7 || t.z > 6) { P.b.setTranslation({ x: 0, y: 1.5, z: 2.4 }, true); P.b.setLinvel({ x: 0, y: 0, z: 0 }, true) } }
    if (W.kron.g.position.y < .8 && W.kron.heil && !W.kronJoint) W.zerbrich(W.kron);
    for (let i = 0; i < NS; i++) { const s = sch_[i]; if (!s.an) continue; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); s.r.addScaledVector(s.w, dt); if (s.p.y < .015) { s.p.y = .015; s.v.y *= -.32; s.v.x *= .6; s.v.z *= .6; s.w.multiplyScalar(.5); if (s.v.lengthSq() < .05) s.an = false } ob.position.copy(s.p); ob.rotation.set(s.r.x, s.r.y, s.r.z); ob.scale.setScalar(s.s); ob.updateMatrix(); sI.setMatrixAt(i, ob.matrix) } sI.instanceMatrix.needsUpdate = true;
    stoff(dt);
  };
  /* ---- Ein Bild ---- */
  W.bildUpdate = dt => { W.t += dt; const t = W.t; W.nacht.uniforms.t.value = t; W.nacht.uniforms.b.value = W.blitz; W.strahlM.uniforms.t.value = t; W.strahlM.uniforms.a.value = .1 + W.blitz * .5; mond.intensity = 210 + W.blitz * 1900;
    W.hemi.intensity = .42 + W.blitz * .8; W.rand.intensity = .6 + W.blitz * .5; let hell = 0;
    for (const L of W.lichter) { if (L.kaputt) L.ziel = 0; L.stufe = damp(L.stufe, L.ziel, 5, dt); L.zitter = damp(L.zitter, 0, 2.5, dt); const n = Math.sin(t * 9 + L.flacker) * .5 + Math.sin(t * 23.7 + L.flacker * 2) * .3 + Math.sin(t * 3.1 + L.flacker) * .4; let f = L.elektrisch ? 1 - (L.zitter > .08 && Math.sin(t * 61 + L.flacker) > .1 ? .85 * L.zitter : 0) : 1 + n * (.09 + L.zitter * .35); if (L.prop && L.prop.g.visible && !L.kaputt && !L.elektrisch) { const auf = V(0, 1, 0).applyQuaternion(L.prop.g.quaternion).y; if (auf < .35 && L.ziel > 0) { L.ziel = 0; W.ton('zisch', L.prop.g.position, .5) } }
      const s = Math.max(0, L.stufe * f); L.p.intensity = (L.voll || L.basis) * s; L.hell = s; hell += (L.voll || L.basis) * L.stufe; for (const m of L.flammen) { m.material.uniforms.t.value = t + L.flacker; m.material.uniforms.l.value = clamp(s, 0, 1.15); m.visible = s > .03 } for (const m of L.glueh) m.emissiveIntensity = .95 * s }
    W.helligkeit = hell; W.glutM.emissiveIntensity = .05 + W.lichter[0].stufe * 1.5;
    // Tür
    const vor = W.tuerW; W.tuerV = damp(W.tuerV, (W.tuerZiel - W.tuerW) * 7, 9, dt); W.tuerW += W.tuerV * dt; tuer.rotation.y = -W.tuerW * 1.75; if (vor > .02 && W.tuerW <= .02 && W.tuerZiel === 0) { W.tuerW = 0; W.tuerV = 0; const p = V(3.25, 1, -3.9); W.ton('rums', p, 1); W.ereignis('knall', p, 1.1) }
    // Porträtaugen und Puppe
    for (const i of W.bildAugen) { i.position.x = damp(i.position.x, clamp(W.bildBlick.x * .5, -1, 1) * .015, 14, dt); i.position.y = damp(i.position.y, clamp(W.bildBlick.y * .5, -1, 1) * .007, 14, dt) }
    W.pendel.rotation.z = Math.sin(t * Math.PI) * .11; W.zeiger[0].rotation.z = -Math.PI * 2 * (0 + t / 43200); W.zeiger[1].rotation.z = -Math.PI * 2 * (t / 600);
    const a = V(.1, 3.45, .5), b = W.kronJoint ? V(0, .3, 0).applyQuaternion(W.kron.g.quaternion).add(W.kron.g.position) : V(.1, 3.2, .5); W.kette.position.addVectors(a, b).multiplyScalar(.5); W.kette.scale.y = a.distanceTo(b); W.kette.quaternion.setFromUnitVectors(V(0, 1, 0), a.clone().sub(b).normalize());
    const sp = W.staub.geometry.attributes.position; for (let i = 0; i < sp.count; i++) { let y = sp.getY(i) - dt * .02; if (y < .05) y = 3.2; sp.setY(i, y); sp.setX(i, sp.getX(i) + Math.sin(t * .3 + i) * dt * .02) } sp.needsUpdate = true;
  };
  W.zurueck = () => { for (const P of W.props) { P.weg = false; P.heil = true; P.g.visible = true; P.halter.length = 0; P.b.setEnabled(true); const [x, y, z] = P.start.p; P.b.setTranslation({ x, y, z }, true); P.b.setRotation(P.start.q, true); P.b.setLinvel({ x: 0, y: 0, z: 0 }, true); P.b.setAngvel({ x: 0, y: 0, z: 0 }, true); P.ruhe = W.t + 1.2 } if (!W.kronJoint) W.haengen(); const z = { Kamin: .55, Lampe: .8, Kronleuchter: 0 }; for (const L of W.lichter) { L.kaputt = false; L.ziel = z[L.name] ?? 1 } W.rahmenKlein.rotation.y = 0; W.truhe.rotation.x = 0; W.nacht.uniforms.s.value = 0; W.tuerZiel = 0; W.bildBlick.set(0, 0, 1); for (const s of sch_) { s.an = false; s.p.y = -9 } for (let i = 0; i < NS; i++) { ob.position.set(0, -9, 0); ob.updateMatrix(); sI.setMatrixAt(i, ob.matrix) } };
  return W;
}
