import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { baueWelt, V, clamp, lerp, damp, smooth, rnd } from './world.js';
import { Bewohnerin, Geisterhand } from './people.js';
import { Einbrecher, NAME } from './einbrecher.js';
import { Ton } from './ton.js';
import LISTE from './audio/liste.json';
import './html.js';
/* global buehne, api */

// Kommt aus dem eigenstaendigen Prototyp Spuk. Hier spielt es auf der Konsole: Netz, QR-Code und Verbindung uebernimmt sie.
// Solange das Haus gebaut wird, gibt es nur die Titelseite.
let tot = false, H = null;
const laden = (datei) => new Promise((gut, schlecht) => { const e = document.createElement('script'); e.src = datei; e.onload = gut; e.onerror = schlecht; document.head.append(e); });
// Lampen, die einen Bildpunkt gar nicht erreichen, dort auch nicht berechnen. Sieht gleich aus und spart auf dem Handy viel Zeit.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(/(\n\s*)(RE_Direct\( directLight)/g, '$1if ( directLight.visible ) $2');
const uhr = window.SPUKUHR || (() => {});
async function haus() {
uhr('Anfang');

const $ = s => buehne.querySelector(s) || document.createElement('i'), spieler = () => api.spieler(), wer = id => spieler().find(p => p.id === id);
const ROLLEN = { polter: ['Poltergeist', 'Du hebst auch schwere Möbel allein. Der Kronleuchter hängt an einer alten Kette.'], schatten: ['Schatten', 'Halte den Daumen auf ein Licht und dreh das Handgelenk. Tipp auf einen Eindringling, und seine Taschenlampe stirbt.'], stimme: ['Flüsterer', 'Halte den Daumen auf einen Eindringling. Er wird dich hören.'], puppe: ['Puppenspieler', 'Halte den Daumen auf die Puppe oder das Gemälde und beweg die Hand.'] };
const TEILUNG = [[['polter', 'schatten', 'stimme', 'puppe']], [['polter', 'schatten'], ['stimme', 'puppe']], [['polter'], ['schatten'], ['stimme', 'puppe']], [['polter'], ['schatten'], ['stimme'], ['puppe']]];

/* ================= Bild ================= */
const cv = $('#spuk-bild'), ren = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020305); scene.fog = new THREE.FogExp2(0x05080c, .022);
const cam = new THREE.PerspectiveCamera(36, 16 / 9, .1, 40); const KAM = V(0, 2.15, 9.1), KZ = V(0, 1.42, -.8); cam.position.copy(KAM); cam.lookAt(KZ);
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }), comp = new EffectComposer(ren, rt); comp.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .55, .75, .8); comp.addPass(bloom);
const film = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, s: { value: 0 }, u: { value: 0 }, px: { value: new THREE.Vector2(1 / 1920, 1 / 1080) } }, vertexShader: 'varying vec2 u_;void main(){u_=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u_;uniform sampler2D tDiffuse;uniform float t,s,u;uniform vec2 px;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  // Kanten glaetten (FXAA): kostet auf dem Handy einen Bruchteil der Mehrfachabtastung
  vec3 T(vec2 p){return min(texture2D(tDiffuse,p).rgb,vec3(6.));}float L(vec3 c){float l=dot(c,vec3(.3,.59,.11));return sqrt(l/(l+.35));}
  vec3 glatt(vec2 p,vec3 m){float a=L(T(p+px*vec2(-1.,-1.))),b=L(T(p+px*vec2(1.,-1.))),c=L(T(p+px*vec2(-1.,1.))),d=L(T(p+px)),e=L(m),lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));if(hi-lo<max(.03,hi*.1))return m;
  vec2 r=vec2(-((a+b)-(c+d)),(a+c)-(b+d));r=clamp(r/(min(abs(r.x),abs(r.y))+max((a+b+c+d)*.03125,.0078)),-8.,8.)*px;vec3 x=.5*(T(p-r/6.)+T(p+r/6.)),y=x*.5+.25*(T(p-r*.5)+T(p+r*.5));float l=L(y);return l<lo||l>hi?x:y;}
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 c=u_-.5;float r=dot(c*vec2(1.,.8),c*vec2(1.,.8));vec2 p=u_-c*r*(.02+s*.05);vec2 d=c*(.0012+.006*s+.0016*u)*(1.+r*5.);
  vec3 m=T(p),o=max(glatt(p,m)+vec3(T(p+d).r-m.r,0.,T(p-d).b-m.b),0.);o=aces(o*1.38);float l=dot(o,vec3(.3,.59,.11));o=mix(vec3(l)*vec3(.93,.99,1.05),o,.93-.35*u);
  o*=smoothstep(.62+.1*(1.-u),.06,r*(1.35+.7*u+s*.6));o=pow(max(o,0.),vec3(1./2.2));o+=(h(u_*vec2(917.,731.)+fract(t)*13.)-.5)*(.045+.03*u);gl_FragColor=vec4(o,1.);}` }); film.renderToScreen = true; comp.addPass(film);
let qual = Math.min(devicePixelRatio || 1, 1.75, Math.max(1, 1920 / innerWidth));
function groesse() { const w = innerWidth, h = innerHeight; ren.setPixelRatio(qual); ren.setSize(w, h, false); comp.setPixelRatio(qual); comp.setSize(w, h); bloom.setSize(w * qual / 2, h * qual / 2); film.uniforms.px.value.set(1 / (w * qual), 1 / (h * qual)); cam.aspect = w / h; cam.fov = w / h > 1.7 ? 36 : clamp(2 * Math.atan(Math.tan(18 * Math.PI / 180) * 1.7778 / (w / h)) * 180 / Math.PI, 36, 78); cam.updateProjectionMatrix() } groesse();

/* ================= Netz ================= */
const senden = (id, m) => { if (!tot) api.handy({ type: 't', z: m }, id) };
const S = { phase: 'lobby', geister: new Map(), leute: [], zeit: 0, satzBis: 0, zeige: 0, u: 0, ruettel: 0, puppeLebt: 0, bildLebt: 0, best: null, schreckZahl: {}, nachher: [] };
const ton = S.ton = new Ton(senden); ton.sitze = () => [...S.geister.values()].filter(g => g.id !== 'ich' && g.verbunden)      // der Gastgeber hoert alles ueber den Fernseher: sein Handy spielt keinen eigenen Ton, solange AirPlay laeuft
 ;
uhr('Bild'); const W = S.W = await baueWelt(scene); uhr('Welt'); W.ton = (n, o, l, wer) => ton.spiel(n, wer || o, l); W.ereignis = (a, o, s, P) => S.leute.forEach(e => e.merkt(a, o, s, null, P));
const alte = new Bewohnerin(W);
function neuerGeist(id) { const p = wer(id); if (!p) return null; const g = { id, farbe: p.farbe, fname: p.name, x: 0, y: 0, sx: 0, sy: 0, roll: 0, sr: 0, unten: 0, tiefe: 0, ohr: 0, sitz: 0, rollen: [], hand: new Geisterhand(W, p.farbe), halt: null, brand: 0, licht: 0, pos: V(0, 1, 1), schreck: 0, denkT: 0, verbunden: true, drin: true, lade: 0, sperre: 0 }; S.geister.set(id, g); return g }
function empfang(id, m) { if (m[0] === 'p') return senden(id, ['P', m[1], performance.now()]); const g = S.geister.get(id); if (!g) return; if (m[0] === 'hallo') { g.sitz = clamp(+m[1] || 0, -1, 1); g.neu = false; return rolle(g) }
  if (m[0] === 's') { g.x = clamp(+m[1] || 0, -1, 1); g.y = clamp(+m[2] || 0, -1, 1); g.roll = +m[3] || 0; g.unten = m[4] ? 1 : 0; g.tiefe = clamp(+m[5] || 0, -3, 3); g.ohr = m[6] ? 1 : 0 } }
// Wer gehoert zur Runde? Die Konsole weiss es, hier bekommt jeder seine Geisterhand.
function runde() { let anders = false; for (const g of [...S.geister.values()]) { const p = wer(g.id); g.verbunden = !!p && !p.weg; if (!g.verbunden) g.unten = 0; if (!p) { entferne(g); anders = true } } for (const p of spieler()) if (!S.geister.has(p.id) && S.geister.size < 4 && neuerGeist(p.id)) anders = true; if (anders) verteile(); else lobbyText() }
function entferne(g) { loslassen(g); g.hand.weg(); S.geister.delete(g.id) }
function verteile() { const l = [...S.geister.values()], t = TEILUNG[clamp(l.length, 1, 4) - 1]; l.forEach((g, i) => { g.rollen = t[i % t.length]; rolle(g) }); lobbyText() }
function rolle(g) { const r = g.rollen.map(x => ROLLEN[x]); senden(g.id, ['rolle', g.farbe, r.length === 4 ? 'Alle Kräfte' : r.map(x => x[0]).join(' und '), r.length === 4 ? 'Pack alles, dreh am Licht, flüstere, beweg die Puppe. Handy ans Ohr: Du hörst, wovor sie Angst haben.' : r.map(x => x[1]).join(' ') + ' Handy ans Ohr: Du hörst eine ihrer Ängste.', 22000, S.phase]) }
function lobbyText() { const l = [...S.geister.values()]; $('#spuk-hin').classList.remove('wartet'); $('#spuk-geister').innerHTML = l.map(g => `<div style="color:${g.farbe};opacity:${g.verbunden ? 1 : .4}"></div>`).join(''); l.forEach((g, i) => { $('#spuk-geister').children[i].textContent = `${g.fname}: ${g.rollen.length === 4 ? 'ein Geist mit allen Kräften' : g.rollen.map(r => ROLLEN[r][0]).join(' und ')}` }); $('#spuk-hin').textContent = l.length > 1 ? 'Probiert eure Hände aus. Wenn alle gleichzeitig den Daumen halten, geht die Tür auf.' : 'Probier deine Hand aus. Halte dann den Daumen auf dem Handy gedrückt, und die Tür geht auf.' }

/* ================= Greifen ================= */
const ray = new THREE.Raycaster(), n2 = new THREE.Vector2(), t1 = V(), t2 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler();
const kann = (g, r) => g.rollen.includes(r);
function ziele(g) { const l = []; for (const P of W.props) if (!P.weg) { t1.copy(P.mitte).applyQuaternion(P.g.quaternion).add(P.g.position); l.push({ art: 'ding', P, p: t1.clone(), r: P.radius }) }
  if (kann(g, 'schatten')) for (const L of W.lichter) if (!L.kaputt) { L.p.getWorldPosition(t1); l.push({ art: 'licht', L, p: t1.clone(), r: L.radius * .75, bonus: .62 }) }
  if (kann(g, 'puppe')) { l.push({ art: 'puppe', p: W.puppenKopf.getWorldPosition(V()).add(V(0, .05, 0)), r: .3, bonus: .5 }, { art: 'bild', p: W.bild.position.clone(), r: .62, bonus: .8 }) }
  if (kann(g, 'stimme') || kann(g, 'schatten')) for (const e of S.leute) if (e.da && e.m.sicht) l.push({ art: 'mensch', e, p: e.p.clone().setY(1.25), r: .55, bonus: .55 });
  l.push({ art: 'tuer', p: V(3.25, 1.15, -3.95), r: .6, bonus: 1.25 }); return l }
function suche(g) { let b = null, bs = 1; for (const z of ziele(g)) { t2.copy(z.p).project(cam); const d = z.p.distanceTo(cam.position), rr = z.r / (d * Math.tan(cam.fov * Math.PI / 360)); const s = Math.hypot((t2.x - g.sx) * cam.aspect, t2.y - g.sy) / Math.max(rr, .045) * (z.bonus || 1) * (z.p.z < -3 ? 1 : .96); if (s < bs) { bs = s; b = z; b.d = d } } return b }
const gleich = (a, b) => a && b && a.art === b.art && a.P === b.P && a.L === b.L && a.e === b.e;
function strahl(g, d, o) { ray.setFromCamera(n2.set(g.sx, g.sy), cam); return o.copy(ray.ray.origin).addScaledVector(ray.ray.direction, d) }
function greife(g) { const z = g.ziel; g.start = { x: g.sx, y: g.sy, roll: g.sr, t: W.t }; if (!z) { ton.spiel('zisch', g.pos, .12); return } const h = g.halt = { ...z, d: z.d }; senden(g.id, ['v', 25, 'greif', .3]);
  if (z.art === 'ding') { const P = z.P; P.halter.push(g); P.letzterHalter = g; P.b.wakeUp(); h.q = P.g.quaternion.clone(); h.off = V().copy(P.mitte); P.b.setGravityScale(.0, true); ton.spiel('greif', P.g.position, .3) }
  if (z.art === 'licht') h.s0 = z.L.ziel; if (z.art === 'puppe') { S.puppeLebt = 1; h.y0 = W.puppenKopf.rotation.y; h.x0 = W.puppenKopf.rotation.x } if (z.art === 'tuer') h.w0 = W.tuerZiel; if (z.art === 'bild') h.b0 = W.bildBlick.clone() }
function loslassen(g) { const h = g.halt; if (!h) return; g.halt = null; const kurz = W.t - (g.start?.t || 0) < .32;
  if (h.art === 'ding') { const P = h.P, i = P.halter.indexOf(g); if (i >= 0) P.halter.splice(i, 1); if (!P.halter.length && !P.weg) { P.b.setGravityScale(1, true); const v = P.b.linvel(), l = Math.hypot(v.x, v.y, v.z); if (l > 2) { const k = kann(g, 'polter') ? 1.45 : 1.15; P.b.setLinvel({ x: v.x * k, y: v.y * k + .5, z: v.z * k }, true); ton.spiel('zisch', P.g.position, .5) } } }
  if (h.art === 'licht') { if (kurz) { h.L.zitter = 1.3; W.ereignis('licht', h.p, 1); if (h.L.elektrisch) ton.spiel('strom', h.p, .5) } else if (Math.abs(h.L.ziel - h.s0) > .3) W.ereignis('licht', h.p, 1) }
  if (h.art === 'puppe') S.puppeLebt = 0;
  if (h.art === 'mensch' && (kurz || !kann(g, 'stimme')) && kann(g, 'schatten')) { const e = h.e; if ((e.lampeSperre || 0) < W.t) { e.lampeSperre = W.t + 8; e.m.lampeStoer = 1.5; ton.spiel('strom', e.p, .5); e.unruhe += 9; e.schreck(11, 'dunkel', e.p.clone().addScaledVector(e.m.strahl, 1).setY(1.4), g) } } }
function fluestern(g, e) { if ((e.ohrSperre || 0) > W.t) return; e.ohrSperre = W.t + 5.5; g.fl = (g.fl || 0) + 1; const name = `g_${e.wer}${1 + (g.fl - 1) % 3}`, hinten = e.p.clone().add(V(-Math.sin(e.m.ry), 0, -Math.cos(e.m.ry)).multiplyScalar(.9)).setY(1.5); ton.spiel(name, hinten, .55); ton.handy(g.id, name, .7); S.satz('', ton.liste[name][2], 2); S.nachher.push([W.t + .85, () => { if (e.da) e.schreck(15, 'stimme', hinten, g) }]) }
S.naechsteHand = p => { let b = null, d = 9; for (const g of S.geister.values()) { if (g.ohr) continue; const q = g.pos.distanceTo(p); if (q < d) { d = q; b = g.pos } } return b };

function hand(g, dt) {
  g.sx = damp(g.sx, g.x, 42, dt); g.sy = damp(g.sy, g.y, 42, dt); g.sr = damp(g.sr, g.roll, 20, dt); g.brand = Math.max(0, g.brand - dt); g.hand.verbrannt = clamp(g.brand);
  const drueckt = g.unten && !g.ohr && !g.brand; if (!g.halt) { const z = suche(g); if (z && !gleich(z, g.ziel)) senden(g.id, ['v', 8, 'tick', .1]); g.ziel = z }
  if (drueckt && !g.vorher) greife(g); if (!drueckt && g.vorher) loslassen(g); g.vorher = drueckt;
  const h = g.halt;
  if (h) { const dr = g.sr - g.start.roll; let r = Math.atan2(Math.sin(dr), Math.cos(dr));
    if (h.art === 'ding') { const P = h.P; if (P.weg) { g.halt = null; g.pos.lerp(strahl(g, 8, t1), .2) } else ding(g, h, P, r, dt) }
    else if (h.art === 'licht') { h.L.p.getWorldPosition(t1); if (!h.L.kaputt) h.L.ziel = clamp(h.s0 + r / 1.15, 0, 1.0); if (Math.abs(r) > .1) S.letzterSchatten = g; h.p.copy(t1); g.pos.lerp(t1.add(V(0, 0, .18)), 1 - Math.exp(-dt * 14)) }
    else if (h.art === 'puppe') { const yo = h.y0 + (g.sx - g.start.x) * 4.2, a = W.puppenKopf.rotation.y; W.puppenKopf.rotation.y = damp(a, clamp(yo, -2.4, 2.4), 12, dt); W.puppenKopf.rotation.x = damp(W.puppenKopf.rotation.x, clamp(h.x0 - (g.sy - g.start.y) * 1.8, -.5, .5), 12, dt); W.puppenKopf.rotation.z = damp(W.puppenKopf.rotation.z, clamp(-r, -.6, .6), 10, dt); W.wippV = (W.wippV || 0) + (g.sr - (h.lr ?? g.sr)) * 1.1; if (Math.abs(g.sr - (h.lr ?? g.sr)) / dt > 5 && (S.kicherT || 0) < W.t) { S.kicherT = W.t + 7; ton.handy(g.id, 'kichern', .8); ton.spiel('kichern', V(3.9, 1, -1.7), g.id === 'ich' ? .7 : .3); S.leute.forEach(e => { e.unruhe += 9; if (e.frei()) { e.st = 'lausch'; e.zeit = 1.4; e.ziel = V(3.9, .9, -1.7); e.sag('noise') } }) } h.lr = g.sr; S.letztePuppe = g; g.pos.lerp(W.puppenKopf.getWorldPosition(t1).add(V(0, .3, .12)), 1 - Math.exp(-dt * 14)) }
    else if (h.art === 'bild') { const v = Math.hypot(g.sx - (h.lx ?? g.sx), g.sy - (h.ly ?? g.sy)); h.lx = g.sx; h.ly = g.sy; S.bildLebt = Math.min(1, S.bildLebt + v * 2.2); S.letztePuppe = g; W.bildBlick.set((g.sx - .0) * 4, (g.sy - .3) * 4, 0); for (const i of W.bildAugen) i.material.emissiveIntensity = damp(i.material.emissiveIntensity, 1.6, 4, dt); g.pos.lerp(t1.set(0, 2.98, -3.7), 1 - Math.exp(-dt * 14)) }
    else if (h.art === 'tuer') { const a = clamp(h.w0 + (g.sx - g.start.x) * 3.2 * 1, 0, 1); if (Math.abs(a - W.tuerZiel) > .1 && (S.tuerT || 0) < W.t) { S.tuerT = W.t + 2.4; ton.spiel('knarz' + (Math.random() * 3 | 0), h.p, .7); W.ereignis('krach', h.p, .35) } W.tuerZiel = a < .12 ? 0 : a; g.pos.lerp(t1.set(2.8 + Math.cos(W.tuerW * 1.75) * .95, 1.05, -3.85 - Math.sin(-W.tuerW * 1.75) * .95), .3) }
    else if (h.art === 'mensch') { h.p.copy(h.e.p).setY(1.62); if (kann(g, 'stimme')) { g.lade += dt; if (g.lade > .75 && !h.fertig) { h.fertig = true; fluestern(g, h.e) } } g.pos.lerp(t1.copy(h.p).add(V(-Math.sin(h.e.m.ry) * .3, .05, -Math.cos(h.e.m.ry) * .3 + .1)), 1 - Math.exp(-dt * 10)) } }
  else { g.lade = 0; const d = g.ziel ? g.ziel.d - .35 : clamp((9.1 - .9) / 1, 4, 9); g.dist = damp(g.dist ?? 8, d, 9, dt); strahl(g, g.dist, t1); t1.y = Math.max(.08, t1.y); g.pos.lerp(t1, 1 - Math.exp(-dt * 60)) }
  g.hand.g.position.copy(g.pos); g.hand.g.visible = !g.ohr && !(S.phase === 'nach'); g.hand.animiere(dt, drueckt, g.sr, W.t); leuchten(g);
  // Taschenlampe trifft die Hand: Kraft weg
  let an = false; for (const e of S.leute) if (e.da && e.m.lampeHell > .5 && e.m.muendung && e.st !== 'flucht') { t1.subVectors(g.pos, e.m.muendung); const l = t1.length(); if (l < 6.5 && l > .35 && t1.angleTo(e.m.strahl) < .15) { an = e; break } } g.licht = an && !g.ohr ? g.licht + dt : Math.max(0, g.licht - dt * 2); if (an && g.licht > .38 && !g.brand) { g.brand = 1.7; g.licht = 0; loslassen(g); g.vorher = false; senden(g.id, ['v', [60, 40, 90], 'zisch', .7, .7]); ton.spiel('zisch', g.pos, .7, { rate: .7 }); an.unruhe += 6 }
  // Ans Ohr: Gedanken
  if (g.ohr && S.phase === 'spiel') { if ((g.denkT -= dt) < 0) { const nah = S.leute.filter(e => e.da && e.st !== 'flucht'); const e = g.merk && nah.includes(g.merk) ? g.merk : nah[0]; if (e) { g.denkN = (g.denkN || 0) + 1; const i = [...S.geister.keys()].indexOf(g.id); const k = e.angst > 62 ? 'panik' : g.denkN % 3 === 0 ? 'ruhe' : e.aengste[S.geister.size === 1 ? (g.denkN >> 1) % 2 : i % 2], n = `${e.wer}_t_${k}`; g.denkT = (ton.liste[n]?.[1] || 3) + 1.6; if (g.id === 'ich') { ton.spiel(n, null, .8); senden(g.id, ['denk', ton.liste[n][2]]) } else { ton.handy(g.id, n, .9, { ohr: 1 }); senden(g.id, ['denk', ton.liste[n][2]]) } g.gehoert = n } else g.denkT = .5 } } else g.denkT = .15;
  if (!g.ohr && g.ziel?.art === 'mensch') g.merk = g.ziel.e; else if (!g.ohr) { for (const e of S.leute) { t2.copy(e.p).setY(1.2).project(cam); if (Math.abs(t2.x - g.sx) < .1 && Math.abs(t2.y - g.sy) < .35) g.merk = e } }
}
function ding(g, h, P, r, dt) {
  if (P.halter[0] !== g && P.halter.includes(g)) { t1.copy(P.mitte).applyQuaternion(P.g.quaternion).add(P.g.position); g.pos.lerp(t1.add(V(.2, 0, .25)), .3) ; h.zielp = strahl(g, clamp(h.d + g.tiefe * 2.6, 4.2, 13.2), V()); return }
  const kraft = P.halter.reduce((s, x) => s + (kann(x, 'polter') ? 2 : 1), 0), zu = P.schwer || P === W.kron; const d = clamp(h.d + g.tiefe * 2.6, 4.2, 13.2); strahl(g, d, t1); for (const o of P.halter) if (o !== g && o.halt?.zielp) t1.lerp(o.halt.zielp, .5); t1.x = clamp(t1.x, -4.7, 4.7); t1.y = clamp(t1.y, .08, 3.2); t1.z = clamp(t1.z, -3.75, 4.2);
  t2.copy(P.mitte).applyQuaternion(P.g.quaternion).add(P.g.position); g.pos.lerp(V().copy(t2).add(V(0, .1, .22)), 1 - Math.exp(-dt * 30));
  if (P === W.kron && W.kronJoint) { P.b.setGravityScale(1, true); t1.sub(t2).clampLength(0, 1.6); P.b.applyImpulse({ x: t1.x * .5, y: Math.min(0, t1.y) * .5, z: t1.z * .5 }, true); const zug = -t1.y; if (zug > .35 && kraft >= 2) { h.zug = (h.zug || 0) + dt * zug; if ((h.ks || 0) < W.t) { h.ks = W.t + .5; ton.spiel('kette', P.g.position, .5); W.ereignis('krach', P.g.position, .16, P) } if (h.zug > .9) { W.kronAb(); loslassen(g) } } return }
  if (zu && kraft < 2) { P.b.setGravityScale(1, true); const k = P.kg * .035; P.b.applyImpulse({ x: rnd(-k, k), y: k * .8, z: rnd(-k, k) }, true); if ((h.ks || 0) < W.t) { h.ks = W.t + .7; ton.spiel('knarz' + (Math.random() * 3 | 0), P.g.position, .6); senden(g.id, ['v', 60]); W.ereignis('krach', P.g.position, .22, P) } return }
  P.b.setGravityScale(0, true); const max = P.schwer ? 4.2 : 9.5; t1.sub(t2).multiplyScalar(P.schwer ? 5 : 11).clampLength(0, max); const v = P.b.linvel(), k = 1 - Math.exp(-dt * (P.schwer ? 7 : 20)); P.b.setLinvel({ x: lerp(v.x, t1.x, k), y: lerp(v.y, t1.y, k), z: lerp(v.z, t1.z, k) }, true);
  q1.setFromAxisAngle(V(0, 0, 1), -r * 1.25).multiply(h.q); q2.copy(P.g.quaternion).invert(); q1.multiply(q2); if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); const a = 2 * Math.acos(clamp(q1.w, -1, 1)), s = Math.sqrt(Math.max(1e-6, 1 - q1.w * q1.w)), f = a > .01 ? a / s * (P.schwer ? 4 : 9) : 0; P.b.setAngvel({ x: q1.x * f, y: q1.y * f, z: q1.z * f }, true);
  if (P === W.spieluhr) { const dr = Math.abs(g.sr - (h.lr ?? g.sr)); h.lr = g.sr; W.kurbel.rotation.x += dr * 3; h.auf = (h.auf || 0) + dr; if (h.auf > 2.2 && (S.uhrT || 0) < W.t) { S.uhrT = W.t + 14; ton.handy(g.id, 'spieluhr', .5); ton.spiel('spieluhr', P.g.position, .6); S.leute.forEach(e => { e.unruhe += 14; if (e.frei()) { e.st = 'lausch'; e.zeit = 2; e.ziel = P.g.position.clone(); e.sag('noise') } }) } }
}
/* Hervorheben: Material je Ding einmal klonen */
function leuchten(g) { const P = g.halt ? (g.halt.art === 'ding' ? g.halt.P : null) : g.ziel?.art === 'ding' ? g.ziel.P : null; if (P) P.hell = Math.max(P.hell, g.halt ? .5 : .32), P.hellF = g.hand.farbe; const z = g.halt || g.ziel; if (z?.art === 'licht') z.L.zitter = Math.max(z.L.zitter, .12) }
function leuchtenTick(dt) { for (const P of W.props) { if (P.hell < .005 && !P.hm) continue; if (!P.hm) { P.hm = []; P.g.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial && !W.puppenAugen.includes(o)) { const m = o.material.clone(); if (P.licht?.glueh.includes(o.material)) P.licht.glueh = [m]; o.material = m; P.hm.push([m, m.emissive.clone(), m.emissiveIntensity, P.licht?.glueh.includes(m)]) } }) } for (const [m, e, i, gl] of P.hm) { if (gl) continue; m.emissive.copy(e).multiplyScalar(i); if (P.hellF) m.emissive.add(new THREE.Color(P.hellF).multiplyScalar(P.hell * .13)); m.emissiveIntensity = 1 } P.hell = damp(P.hell, 0, 12, dt) } }

/* ================= Ereignisse, Regie ================= */
S.satz = (wer, text, d) => { const s = $('#spuk-satz'); s.textContent = (wer ? wer + ': ' : '') + text; s.style.opacity = 1; S.satzBis = performance.now() + d * 1000 + 350; clearTimeout(S.sz); S.sz = setTimeout(() => s.style.opacity = 0, d * 1000 + 700) };
S.schreckMoment = (e, s, art, g) => { S.zeige = Math.min(1, .25 + s / 32); S.ruettel = Math.min(1, s / 30); if (s > 9) ton.spiel('schreck' + (s > 24 ? 0 : 1 + Math.random() * 2 | 0), e.p, clamp(s / 42, .15, .75)); if (g && g.farbe) { S.schreckZahl[g.farbe] = (S.schreckZahl[g.farbe] || 0) + s; if (!S.best || s > S.best.s) S.best = { s, art, g, e } ; senden(g.id, ['v', [30, 30, 80]]) } if (s > 19) S.zeitlupe = .55; S.protokoll?.push([S.zeit.toFixed(1), e.wer, art, s.toFixed(0), e.angst.toFixed(0), e.unruhe.toFixed(0)]) };
S.geflohen = e => { S.zeige = 1; S.ruettel = 1; ton.spiel('schreck0', e.p, .6); for (const L of W.lichter) L.zitter = 1.5 };
function starte() { const n = S.geister.size >= 2 ? 2 : 1; S.leute.forEach(e => e.m.weg()); S.leute = [new Einbrecher(S, 'k', 0)]; if (n === 2) S.leute.push(new Einbrecher(S, 'j', 1.3)); S.phase = 'spiel'; $('#spuk-puls').style.opacity = 1; S.zeit = -3.5; S.regie = 0; S.best = null; S.schreckZahl = {}; S.fremd?.weg(); S.fremd = null; $('#spuk-lobby').style.opacity = 0; $('#spuk-ende').style.opacity = 0; $('#spuk-schwarz').style.opacity = 0; ton.spiel('glocke', V(-4, 1, -3), .5); pulsBau(); S.leute.forEach(e => e.warte += 3.5) }
function pulsBau() { $('#spuk-puls').innerHTML = S.leute.map(e => `<div><canvas width="340" height="100"></canvas>${NAME[e.wer]}</div>`).join(''); S.leute.forEach((e, i) => { e.cv = $('#spuk-puls').children[i].firstChild.getContext('2d'); e.ekg = new Array(85).fill(0); e.hp = 0 }) }
function puls(dt) { for (const e of S.leute) { if (!e.cv) continue; const f = e.da ? 1.0 + e.angst / 42 : 0; const vor = e.hp; e.hp += dt * f; if (e.da && Math.floor(vor) !== Math.floor(e.hp) && e.angst + e.unruhe > 50) ton.spiel('herz', null, clamp((e.angst + e.unruhe - 50) / 190, .05, .6)); e.et = (e.et || 0) + dt; if (e.et < 1 / 30) continue; e.et = 0; const u = e.hp % 1, w = u < .06 ? u / .06 * -.25 : u < .11 ? 1 : u < .17 ? -.55 : u > .32 && u < .45 ? .22 * Math.sin((u - .32) / .13 * Math.PI) : 0; e.ekg.push(f ? w * (.45 + e.angst / 130) : 0); e.ekg.shift(); const c = e.cv, a = e.angst / 100; c.clearRect(0, 0, 340, 100); c.strokeStyle = `rgb(${190 + 65 * a | 0},${205 - 165 * a | 0},${212 - 175 * a | 0})`; c.lineWidth = 3 + a * 2; c.lineJoin = 'round'; c.globalAlpha = e.da ? 1 : .3; c.beginPath(); e.ekg.forEach((v, i) => c.lineTo(i * 4 + 2, 54 - v * 42)); c.stroke() } }
function blitze(staerke = 1, verz) { W.b0 = W.t; W.bs = staerke; ton.spiel('donner' + (staerke > 1 ? 0 : Math.random() * 2 | 0), V(-3, 2, -4), .75 * Math.min(1, staerke), { vorlauf: (verz ?? rnd(.5, 1.8)) * 1000 }) }
function regie(dt) {
  const T = S.zeit; W.blitzT -= dt; if (W.blitzT < 0 && S.phase !== 'nach') { W.blitzT = rnd(11, 22); const figur = S.phase === 'spiel' && T > 24 && S.regie < 1; if (figur) { S.regie = 1; W.nacht.uniforms.s.value = 1; S.nachher.push([W.t + 1.3, () => W.nacht.uniforms.s.value = 0]) } blitze(figur ? 1.25 : rnd(.6, 1)) }
  { const a = W.t - (W.b0 ?? -9); W.blitz = a < 1.6 ? (W.bs || 1) * (smooth(0, .05, a) * Math.exp(-a * 5) + .55 * smooth(.32, .4, a) * Math.exp(-Math.max(0, a - .4) * 3.2)) : 0 }
  if (S.phase !== 'spiel') return; const s = ton.sitze(), eine = () => s[Math.random() * s.length | 0];
  if (S.regie < 2 && T > 40) { S.regie = 2; if (s.length) ton.handy(eine().id, 'h_a1', .9); else ton.spiel('h_a1', null, .45) }
  if (S.regie < 3 && T > 60) { S.regie = 3; if (W.tuerZiel < .5) { W.tuerZiel = 1; ton.spiel('tuer', V(3.2, 1, -4), .8) } S.steht = 1.9 }
  if (S.steht > 0 && (S.steht -= dt) <= 0) { alte.stelle(V(3.3, 0, -5.0), V(1, 0, 4), 3.4); blitze(.8, 1.2); S.leute.forEach(e => { if (e.da && e.sieht(V(3.3, 1.5, -4.6), 8, 1.1)) e.schreck(20, 'anblick', V(3.3, 1.5, -4.6), null) }) }
  if (S.regie < 4 && T > 82) { S.regie = 4; fremdeHand(); S.satz('', ton.liste.h_a5?.[2] || '', 4.5); ton.wandern('h_a5', .95) }
  if (S.regie < 5 && T > 108) { S.regie = 5; if (s.length) ton.handy(eine().id, 'h_a4', .95); else ton.spiel('h_a4', null, .4) } if (S.regie < 6 && T > 130) { S.regie = 6; fremdeHand(); ton.wandern('atem', .8) } if (S.regie < 7 && T > 160) { S.regie = 7; ton.wandern('h_a3', .9) }
  if (S.fremd) fremdTick(dt);
  if (!S.leute.some(e => e.da)) { S.phase = 'nach'; S.nach = 0; S.sieg = S.leute.filter(e => !e.beute).length; S.dauer = T; S.akt = 0 }
}
/* Eine Hand zu viel: grau, zu lang, gehört niemandem */
function fremdeHand() { if (S.fremd) return; const h = S.fremd = new Geisterhand(W, '#8d9688', true); const l = W.props.filter(P => !P.weg && !P.schwer && !P.haengt && !P.halter.length && P.kg < 6 && P.name !== 'Buch' && Math.abs(P.g.position.x) < 4.7); h.P = l[Math.random() * l.length | 0]; h.t = 0; h.g.position.set(h.P?.g.position.x > 0 ? 4.6 : -4.6, 2.9, 1.8); h.von = h.g.position.clone() }
function fremdTick(dt) { const h = S.fremd, P = h.P; h.t += dt; if (!P || P.weg || h.t > 11) { h.g.position.y -= dt * 1.4; h.animiere(dt, false, 0, W.t); if (h.t > 13 || h.g.position.y < -.6) { h.weg(); S.fremd = null } else if (h.t < 11) h.t = 11; return } t1.copy(P.mitte).applyQuaternion(P.g.quaternion).add(P.g.position);
  if (h.t < 5) h.g.position.lerpVectors(h.von, t2.copy(t1).add(V(0, .16, .2)), smooth(.3, 4.8, h.t)).add(V(Math.sin(h.t * 7) * .015, 0, 0)); else if (h.t < 8.4) { if (P.halter.length) { h.t = 11; return } P.letzterHalter = undefined; const z = V(h.von.x * .25, 2.1, .4); P.b.setGravityScale(0, true); t2.subVectors(z, t1).clampLength(0, 1.1); P.b.setLinvel(t2, true); h.g.position.copy(t1).add(V(0, .16, .2)) } else if (!h.los) { h.los = 1; P.b.setGravityScale(1, true); const e = S.leute.find(e => e.da); t2.subVectors(e ? e.p.clone().setY(1.2) : V(0, 1, -3), t1).normalize().multiplyScalar(6.5); P.b.setLinvel({ x: t2.x, y: t2.y + 1, z: t2.z }, true); ton.spiel('zisch', t1, .6) } else if (h.t > 9.4) h.t = 11; h.animiere(dt, h.t > 4.7 && h.t < 8.4, Math.sin(h.t) * .2, W.t) }
/* Nachspiel: Das Haus gehört doch jemand anderem */
function nachspiel(dt) { const t = S.nach += dt, s = ton.sitze(); if (S.akt < 1) { S.akt = 1; $('#spuk-puls').style.opacity = 0; if (S.sieg) $('#spuk-satz').style.opacity = 0; for (const g of S.geister.values()) loslassen(g) } if (!S.sieg) { if (S.akt < 9 && t > 2.2) { S.akt = 9; $('#spuk-schwarz').style.opacity = 1; ende() } return }
  const L = W.lichter; const i = Math.floor((t - 1.2) / .55); if (i >= 0 && i < L.length && L[i].ziel > 0) { L[i].ziel = 0; ton.spiel('zisch', L[i].p.getWorldPosition(V()), .25) }
  if (S.akt < 2 && t > 5) { S.akt = 2; alte.stelle(V(.35, 0, -1.9), V(0, 0, 9), 2.4); blitze(.55, .8) } if (S.akt < 3 && t > 7.6) { S.akt = 3; ton.wandern('h_a6', 1); if (s.length) ton.spiel('h_a6', null, .12) }
  if (S.akt < 4 && t > 10.4) { S.akt = 4; alte.stelle(V(.02, .1, 7.62), V(0, 0, 9.1), 9); alte.schrei = 1; blitze(1.2, 0); ton.spiel('schreck0', null, 1); ton.spiel('j_schrei', null, .5, { rate: .8 }); s.forEach(g => senden(g.id, ['v', [200, 40, 300], 'schreck1', .8])); S.ruettel = 1; S.zeige = 1 }
  if (S.akt < 5 && t > 11.3) { S.akt = 5; $('#spuk-schwarz').style.opacity = 1; alte.g.visible = false; ende() } }
const ART = { puppe: 'die Puppe', bild: 'das Gemälde', stimme: 'ein Flüstern', dunkel: 'die Dunkelheit', krach: 'ein Krachen', knall: 'die Tür', bewegt: 'schwebende Möbel', treffer: 'ein Treffer', anblick: 'die Frau im Flur' };
const sicher = t => String(t).replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;');
function ende() { if (S.sieg) api.bestwert('Vertrieben', S.sieg, 'Einbrecher', true); S.phase = 'ende'; S.endT = 0; const m = Math.floor(S.dauer / 60), z = `${m}:${String(Math.floor(S.dauer % 60)).padStart(2, '0')}`, alle = S.sieg === S.leute.length; $('#spuk-ende h2').textContent = alle ? (S.leute.length > 1 ? 'Beide sind weg.' : `${NAME[S.leute[0].wer]} ist weg.`) : S.sieg ? 'Einer kam davon.' : 'Der Tresor ist leer.';
  const b = S.best, z2 = []; if (S.sieg) z2.push(`Nach ${z} Minuten war es wieder still.`); else z2.push('Sie hatten nicht genug Angst.'); if (b) z2.push(`Größter Schreck: ${ART[b.art] || b.art}` + (S.geister.size > 1 ? `, von ${sicher(b.g.fname)}.` : '.')); for (const e of S.leute) z2.push(`${NAME[e.wer]} fürchtet vor allem ${{ puppe: 'Puppen', bild: 'das Gemälde', stimme: 'Stimmen', dunkel: 'die Dunkelheit' }[e.aengste[0]]}.`); z2.push('<br>Alle Daumen halten für die nächste Nacht.'); $('#spuk-ende p').innerHTML = z2.join('<br>'); setTimeout(() => $('#spuk-ende').style.opacity = 1, 1400); setTimeout(() => { $('#spuk-schwarz').style.opacity = 0; W.zurueck() }, 3000) }

/* ================= Schleife ================= */
let rest = 0; S.halten = 0;
function tick(roh) {
  const dt = Math.min(roh, .05); S.zeitlupe = Math.max(0, (S.zeitlupe || 0) - dt); const sp = dt * (S.zeitlupe ? .45 : 1);
  if (S.phase !== S.gemeldet) { S.gemeldet = S.phase; for (const g of S.geister.values()) senden(g.id, ['phase', S.phase]) }
  if (S.phase === 'spiel') S.zeit += sp;
  W.vorhangStoss = [...S.geister.values()].map(g => g.pos); for (const e of S.leute) if (e.da && e.m.sicht) W.vorhangStoss.push(e.p.clone().setY(1.2));
  for (const g of S.geister.values()) hand(g, dt);
  if (S.phase === 'spiel') for (const e of S.leute) e.tick(sp);
  if (S.phase === 'nach' || S.phase === 'ende') for (const e of S.leute) if (e.m.sicht) e.m.zeigen(false);
  rest += sp; let n = 0; while (rest >= 1 / 60 && n++ < 4) { W.schritt(1 / 60); rest -= 1 / 60 } if (n > 4) rest = 0; W.wippV = (W.wippV || 0) * Math.exp(-dt * .9) - (W.wippA || 0) * dt * 14; W.wippA = clamp((W.wippA || 0) + W.wippV * dt, -.22, .22); W.wipp.rotation.x = W.wippA; for (const a of W.puppenAugen) a.material.emissiveIntensity = damp(a.material.emissiveIntensity, S.puppeLebt ? 1.5 : 0, 5, dt); S.bildLebt = Math.max(0, S.bildLebt - dt * .25); if (![...S.geister.values()].some(g => g.halt?.art === 'bild')) for (const i of W.bildAugen) i.material.emissiveIntensity = damp(i.material.emissiveIntensity, 0, 3, dt);
  S.nachher = S.nachher.filter(([t, f]) => t > W.t || (f(), false));
  regie(sp); if (S.phase === 'nach') nachspiel(dt); alte.animiere(dt); W.bildUpdate(sp); leuchtenTick(dt); puls(dt);
  // Lobby und Neustart: alle halten den Daumen
  const l = [...S.geister.values()].filter(g => g.verbunden); if (S.phase === 'ende') S.endT += dt; const bereit = l.length && l.every(g => g.unten) && (S.phase === 'lobby' || S.phase === 'ende' && S.endT > 3.4); S.halten = bereit ? S.halten + dt : 0; $('#spuk-halten').style.width = S.phase === 'lobby' ? clamp(S.halten / 1.6) * 100 + '%' : 0; if (S.halten > 1.6) { S.halten = 0; starte() }
  // Stimmung
  const un = S.leute.length && S.phase === 'spiel' ? Math.max(...S.leute.map(e => e.da ? Math.max(e.unruhe * .8, e.angst) : 0)) / 100 : 0, still = S.phase === 'nach' ? 0 : S.phase === 'ende' ? .4 : 1; S.u = damp(S.u, un, 1, dt); if (ton.fertig) { ton.schleife('regen', .16 * (S.phase === 'nach' ? .35 : 1)); ton.schleife('wind', .13 * still); ton.schleife('drone', (.22 + .3 * S.u) * still); ton.schleife('streicher', .12 * smooth(.3, .95, S.u) * still) } ton.tick(performance.now());
  S.zeige = damp(S.zeige, 0, 3.2, dt); S.ruettel = damp(S.ruettel, 0, 5, dt); film.uniforms.t.value = W.t; film.uniforms.s.value = S.zeige; film.uniforms.u.value = S.u * .8; const t = W.t, r = S.ruettel * .05, zu = S.phase === 'nach' && S.sieg ? smooth(2, 9, S.nach) * .5 : S.u * .35; cam.position.set(KAM.x + Math.sin(t * .23) * .1 + Math.sin(t * 61) * r, KAM.y + Math.sin(t * .31) * .05 + Math.cos(t * 53) * r, KAM.z - zu); cam.lookAt(KZ.x + Math.sin(t * .19) * .04, KZ.y, KZ.z)
}
let mt = 0, mn = 0, langsam = 0; const mess = { fest: false, qual: q => { qual = q; groesse(); } };
function bild(dt) { tick(dt); comp.render(); mt += dt; mn++; if (mt > 1.5) { const f = mn / mt; langsam = f < 50 && f > 3 ? langsam + 1 : 0; if (langsam >= 2 && qual > .6 && !mess.fest) { qual = Math.max(.6, qual * .85); langsam = 0; groesse() } else if (langsam >= 3 && f < 45 && !mess.fest) bloom.enabled = false; mt = 0; mn = 0 } }      // wird es zu langsam, sinkt die Schaerfe
// Shader vorab bauen, damit der erste Auftritt nicht ruckelt
{ const a = new Einbrecher(S, 'k'), b = new Einbrecher(S, 'j'); for (const e of [a, b]) e.m.animiere(.016); alte.g.visible = true; ren.setRenderTarget(comp.readBuffer);
  await Promise.race([ren.compileAsync(scene, cam), new Promise(gut => setTimeout(gut, 12000))]); if (tot) return null; ren.setRenderTarget(null); uhr('Vorbereitet');      // im Hintergrund, solange lebt die Titelseite
  comp.render(); alte.g.visible = false; b.m.weg(); a.m.weg() } uhr('Shader');
runde(); ton.liste = LISTE; ton.an();
return { mess, bloom, film, THREE, S, W, ton, tick, bild, ren, cam, scene, comp, alte, starte, blitze, empfang, runde, groesse, V, qual: () => qual };
}
// Steht das Spiel (Pause, andere App), schweigt auch das Haus
let zuletzt = 0; const wache = setInterval(() => { const ac = H?.ton.ac; if (ac && performance.now() - zuletzt > 300 && ac.state === 'running') ac.suspend(); }, 200);
export default {
  zeiger() {}, tipp() {},
  bild(dt) { if (!H) return; zuletzt = performance.now(); if (H.ton.ac?.state === 'suspended') H.ton.ac.resume(); H.bild(Math.min(dt, 0.1)); },
  nachricht(m, von) { if (m.type === 's' && Array.isArray(m.z)) H?.empfang(von, m.z); },
  gast(id, m) { if (m.m) this.nachricht(m.m, id); },      // der schnelle Weg ohne Umweg ueber das Handy des Gastgebers
  runde() { H?.runde(); }, groesse() { H?.groesse(); },
  ende() { tot = true; clearInterval(wache); if (H) { H.ton.ende(); H.ren.dispose(); H.ren.forceContextLoss(); H.W.phys.free(); } H = null; buehne.innerHTML = ''; },
  get _pruef() { return H; },
};
// Erst die Titelseite zeichnen lassen, dann bauen: Das dauert einen Moment
setTimeout(async () => { try { await Promise.all([window.SPUKTOENE || laden('spiele/spuk/toene.js'), window.SPUKSCHLEIFEN || laden('spiele/spuk/toene-tv.js')]); if (tot) return; const h = await haus(); if (tot) { h?.ren.dispose(); return; } H = h; api.handy({ type: 'da' }); for (const p of api.spieler()) if (p.id !== 'ich') api.handy({ type: 'da' }, p.id); } catch (e) { console.error('Spuk', e); const t = buehne.querySelector('#spuk-hin'); if (t) t.textContent = 'Das Haus lässt sich gerade nicht öffnen.'; } }, 60);
