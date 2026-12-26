import './html.js';
const THREE = window.THREE;
import { setzeOrt, portraet, bodenGlut, verdunkle, bewegt, renderer, scene, camera, clamp, lerp, Athlete, ball, setTrail, updateBall, updateSmear, updateStage, burst, spark, dust, confetti, fontaene, impact, bounceMark, speedLines, netHit, board, tafel, adapt, spare, stats, draw, warmUp, resize } from './grafik.js';
import { aussehen } from './figuren/typen.js';
import { Regie, FOE, Kombo } from './regie.js';
import { Stand } from './regeln.js';
import { Vorspann } from './vorspann.js';
import { Menue } from './menue.js';
import { playerShot, AimScale, LEVELS, LINE, FREE, FREI_ZEIT, zeitZiel } from './schlag.js';

const $ = (id) => buehne.querySelector('#' + id);
// Klaenge macht das Handy. Beim Spiegeln kommen sie aus dem Fernseher.
const sounds = new Proxy({}, { get: (_, name) => (...a) => api.klang('spiel', { name, a }) });

/* ---------- Figuren ----------
   Zwei Mannschaften: NAH steht vorne (Kamera dahinter), FERN gegenueber. Jeder Platz gehoert einem Menschen (`spieler` ist seine
   Kennung, 'ich' ist der Gastgeber) oder dem Computer (null). `me` und `foe` sind immer die beiden, die gerade am Ball sind. */
const HEIM = 2.8, Z_ME = 11.6, Z_FOE = -11.6;
const NAH = [], FERN = []; let alle = [], me, foe, ich;
const runde = () => api.spieler?.() ?? [{ id: 'ich', name: 'Du', farbe: '#41c8ff' }], wer = (id) => runde().find((q) => q.id === id);
const mensch = (p) => !!p?.spieler && (p.spieler === 'ich' || !!wer(p.spieler) && !wer(p.spieler).weg);
function wegMit(p) { p.fein?.mittel.dispose(); p.fein?.dispose(); for (const m of [p.g, p.mesh, p.ink, p.spiegel, p.shadow, p.strings, p.smear?.mesh]) if (m) { m.removeFromParent(); m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.druck?.dispose(); m.material?.dispose(); } p.schild.remove(); }
// belegung: { nah: [Kennung oder null, …], fern: […] }. Neu gebaut wird nur, wer sich geaendert hat.
let stufe = 'normal';      // danach richtet sich, welche Rivalen antreten
function stelleAuf({ nah, fern }) {
  for (const [team, plan, vorn] of [[NAH, nah, true], [FERN, fern, false]]) {
    while (team.length > plan.length) wegMit(team.pop());
    plan.forEach((id, i) => {
      const o = aussehen(vorn, i, id && wer(id), stufe, setup.typ[(vorn ? 'n' : 'f') + i]), bau = JSON.stringify(o); let p = team[i];
      if (p?.bau !== bau) { const alt = p?.g.position.clone(); if (p) wegMit(p); p = team[i] = new Athlete(bewegt, o); p.bau = bau; p.nah = vorn; p.rufname = o.name; p.g.position.copy(alt || new THREE.Vector3((i ? 1 : -1) * (plan.length > 1 ? 2.2 : 0), 0, vorn ? Z_ME : Z_FOE)); p.schild = document.createElement('div'); p.schild.className = 'schild'; $('tennis').append(p.schild); }
      p.spieler = id; p.heim = plan.length > 1 ? (i ? 1 : -1) : 0; benenne(p);
    });
  }
  alle = [...NAH, ...FERN]; me = NAH[0]; foe = FERN[0]; ich = alle.find((p) => p.spieler === 'ich');
}
function benenne(p) { const w = p.spieler && wer(p.spieler); p.name = w ? w.name : 'Computer'; p.schild.textContent = w ? w.name : p.rufname; p.schild.classList.toggle('cpu', !w); p.schild.style.setProperty('--f', w?.farbe || '#5b6b8c');
  for (const [q, team] of [['links', NAH], ['rechts', FERN]]) { const e = document.querySelector('#tennis .' + q); e.textContent = teamName(team); e.style.setProperty('--f', wer(team.find((x) => x.spieler)?.spieler)?.farbe || '#fff'); } }
// Wer nimmt den Ball? Jeder deckt seine Seite, in der Mitte der Naehere.
const nimmt = (team, x) => (team.length < 2 ? team[0] : Math.abs(x) > 0.5 ? team.find((p) => Math.sign(x) === p.heim) : [...team].sort((a, b) => Math.abs(a.g.position.x - x) - Math.abs(b.g.position.x - x))[0]);
const empf = (q) => (q.dir > 0 ? me : foe), menschen = () => alle.filter((p) => p.spieler), duell = () => FERN.some((p) => p.spieler);      // duell: Menschen auf beiden Seiten
const geteilt = () => !menue.offen && duell();      // gegeneinander: jede Mannschaft sieht den Platz von hinter ihren Figuren
const teamName = (team) => { const m = team.filter((p) => p.spieler).map((p) => p.name); return m.length ? m.join(' & ') : ''; };
let cheer = 0;
/* ---------- Stimmung im Stadion ----------
   blau und rot sind die beiden Fanlager (blau haelt zu NAH, rot zu FERN), cheer gilt fuer alle. grafik.js macht daraus Bewegung und
   Licht, schwung.js den Ton. */
const stimmung = { cheer: 0, blau: 0, rot: 0, takt: -1, welle: -1, meer: 0, show: 0, farbe: 0x4a90ff, klatscht: 0, bis: 0, naechste: 0, hoert: 0 };
const juble = (nah, k) => { const q = nah ? 'blau' : 'rot'; stimmung[q] = Math.max(stimmung[q], k); };
const laOla = () => { if (stimmung.welle < 0) stimmung.welle = -0.1; };
function klatscht(n) { stimmung.klatscht = performance.now() + 60; stimmung.bis = stimmung.klatscht + n * 420; sounds.klatschen(n, 0.42); }      // das Stadion klatscht im Takt
function fuehle(dt) {
  const st = stimmung, now = performance.now(), s = game.shot, sieger = game.feier && game.feier.p.nah, spielt = game.state === 'play', wurf = spielt && s && (s.type === 'halten' || s.type === 'wurf');
  st.cheer = cheer; for (const q of ['blau', 'rot']) st[q] = Math.max(0, st[q] - dt * 0.45); if (game.feier) { juble(sieger, 1); st.farbe = sieger ? 0x3f86ff : 0xff3a4a; } else st.farbe = 0x4a90ff;
  if (st.welle > -1) { st.welle += dt / 2.7; if (st.welle > 1.12) st.welle = -1; }
  st.takt = now > st.klatscht && now < st.bis ? (now - st.klatscht) / 420 : -1; st.meer = game.feier || vorspann?.dunkel || (spielt && matchPoint()) ? 1 : 0; st.show = menue.offen || game.feier || game.flug ? 1 : 0;
  if (menue.offen && !vorspann && now > st.naechste) { st.naechste = now + 9000; laOla(); }
  // Vor dem Aufschlag wird es still, im langen Ballwechsel immer unruhiger
  if (now > st.hoert && game.state !== 'wait' || menue.offen && now > st.hoert) { st.hoert = now + 450; sounds.publikum(menue.offen ? (vorspann ? 0.5 : 0.22) : wurf ? 0.16 : spielt ? Math.min(0.95, 0.3 + 0.06 * game.rally) : 0.6, setup.ort); }
  musik(now); return st;
}
/* ---------- Musik ----------
   Laut im Vorspann und beim Feiern, leiser und dumpfer im Menue, in der Pause zwischen zwei Spielen von vorn, im Ballwechsel aus.
   Gespielt wird sie auf dem Handy (musik.js), das hier alle halbe Sekunde hoert, dass wir noch da sind. */
let spielpause = null, musikNeu = false; const klingt = { was: '', T: 0 };
function musik(now) {
  const f = game.feier, siegt = f ? now - f.T : 0; let m = [0, 1, 2.2];                                      // Pegel, Helligkeit, Uebergang in s
  if (vorspann) m = [vorspann.musik ? 1 : 0, 1, 0.3]; else if (!$('kalib').hidden) m = [menue.offen ? 0.14 : 0, 0.3, 0.6];
  else if (menue.offen) m = [menue.titel ? 0.85 : 0.75, menue.titel ? 0.9 : 0.75, 1.4];
  else if (game.state === 'pause' && game.vorbei) m = game.gewonnen ? [siegt > 700 || !f ? 1 : 0, 1, 0.3] : [siegt > 1200 || !f ? 0.4 : 0, 0.3, 1];
  else if (game.state === 'pause' && spielpause) m = now > spielpause.von && now < spielpause.bis ? [0.9, 1, 0.3] : [0, 1, 1.1];
  const an = m[0] > 0, war = klingt.an; if (an && !war && !menue.offen) musikNeu = true; klingt.an = an; const was = m.join(); if (was === klingt.was && !musikNeu && now - klingt.T < 500) return;
  klingt.was = was; klingt.T = now; sounds.musik(m[0], m[1], musikNeu && an, m[2]); if (an) musikNeu = false;
}
/* ---------- Vorspann und Einblendung ---------- */
let vorspann = null;
// Unten im Bild, wie im Fernsehen: wer gegen wen, zwischen den Spielen mit dem Stand
function karte(mitte, ms, ab = 0) {
  clearTimeout(karte.a); clearTimeout(karte.t); const e = $('karte'), name = (team) => teamName(team) || (team.length > 1 ? 'Computer-Team' : team[0].rufname), farbe = (team, ersatz) => wer(team.find((p) => p.spieler)?.spieler)?.farbe || ersatz;
  karte.a = setTimeout(() => { if (menue.offen) return; e.children[0].textContent = name(NAH); e.children[1].textContent = mitte; e.children[2].textContent = name(FERN); e.style.setProperty('--l', farbe(NAH, '#2f74ff')); e.style.setProperty('--r', farbe(FERN, '#ff3d55')); e.classList.add('an'); karte.t = setTimeout(() => e.classList.remove('an'), ms); }, ab);
}

// Laeuft so schnell, dass die Figur rechtzeitig da ist. left: Sekunden bis zum Treffer.
// Sie hat Schwung: laeuft an, sprintet, bremst und dreht um. hoechst: Lauftempo auf dem Rueckweg, wer weit draussen war, laesst also kurz eine Luecke.
const ZURUECK = 6.6, RAND = 9;
function movePlayer(p, x, z, left, dt, hoechst = 24) {
  x = clamp(x, -RAND, RAND);
  if (hoechst === ZURUECK && p.fiel && game.T - p.fiel.T < 1.5) hoechst = 4;      // nach dem Hechtsprung kommt er erst wieder in Tritt
  const pos = p.g.position, dx = x - pos.x, dz = z - pos.z, dist = Math.hypot(dx, dz);
  const speed = Math.min(hoechst, clamp(dist / Math.max(left, 0.05) * (p.act?.kind === 'satz' || p.act?.kind === 'dive' ? 1.03 : 1.14), Math.min(3.5, dist * 9), 24)), k = speed / Math.max(dist, 1e-6);
  p.gx ??= 0; p.gz ??= 0; const ax = dx * k - p.gx, az = dz * k - p.gz, a0 = Math.hypot(ax, az), griff = Math.min(1, (dist < 0.6 || left < 0.12 ? 190 : 62) * dt / Math.max(a0, 1e-6));
  const wendet = p.act?.kind !== 'dive' && game.state === 'play' && dist > 0.8 && p.gx * dx + p.gz * dz < 0 && Math.hypot(p.gx, p.gz) > 3.2;
  // Nach dem Hechtsprung rutscht er aus und liegt kurz, erst dann laeuft er wieder
  const rutscht = p.act?.kind === 'dive' && p.act.done !== null && game.T - p.act.done < p.act.liegt;
  if (rutscht) { if (!p.act.rutscht) { p.act.rutscht = true; p.gx = p.act.dir * 5.2; } const b = Math.exp(-dt * 6.5); p.gx *= Math.abs(pos.x + p.gx * dt) > RAND + 0.6 ? 0 : b; p.gz *= b; }
  else { p.gx += ax * griff; p.gz += az * griff; } pos.x += p.gx * dt; pos.z += p.gz * dt;
  const moving = Math.hypot(p.gx, p.gz); if (dt && ((wendet && Math.random() < 0.7) || (moving > 6 && Math.random() < dt * 9))) dust(pos);      // bremst und dreht um, oder sprintet
  p.vx = lerp(p.vx, p.gx, 0.25); p.vz = lerp(p.vz, p.gz, 0.25);
  const run = clamp(moving / 5, 0, 1);
  p.phase += dt * (6 + moving * 1.35) * (run > 0.05 ? 1 : 0);
  // Hechten, Rutschen, Springen: Hoehepunkt genau beim Treffer, wartet auf dich.
  let lean = clamp(-p.vx * 0.045, -0.4, 0.4), up = 0, kind = null, power = 0, flug = 0, duckt = 0, liegt = 0;
  const a = p.act;
  if (a) {
    let tau = game.T - a.T;
    if (a.done !== null) tau = game.T - a.done; else if (tau > 0) tau = 0;
    const before = clamp(1 + tau / a.lead, 0, 1), after = clamp(1 - tau / a.tail, 0, 1);
    let e = tau < 0 ? before * before * (3 - 2 * before) : after * after * (3 - 2 * after);
    if (a.kind === 'dive' && tau > 0) { const k = clamp((tau - a.liegt) / (a.tail - a.liegt), 0, 1); e = 1 - k * k * (3 - 2 * k); }
    kind = a.kind; power = e;
    if (a.kind === 'dive') {
      // Hechtsprung: ducken, flach durch die Luft, aufkommen und rutschen, mit der Hand wieder hochdruecken
      const vor = (tau + a.lead + 0.12) / 0.12, k = clamp((tau - 0.1) / 0.14, 0, 1), auf = clamp((tau - a.liegt) / (a.tail - a.liegt), 0, 1); liegt = k * k * (3 - 2 * k) * (1 - auf);
      lean = lerp(lean, -a.dir * (1.12 + 0.24 * liegt), e); up += Math.max(0, 0.36 * (1 - (tau / (tau < 0 ? a.lead : 0.22)) ** 2));
      duckt = vor > 0 && vor < 1 ? Math.sin(vor * Math.PI) : 1.5 * Math.sin(auf * Math.PI);
      if (tau > 0.2 && !a.lag) { a.lag = true; p.fiel = { T: game.T, dir: a.dir }; dust(pos, 5); spuere(p, 'aufprall', 0.75, 40, false); } if (rutscht && tau > 0.2 && Math.random() < 0.55) dust(pos);
    }
    if (a.kind === 'slide') { lean = lerp(lean, a.dir * 0.36, e); if (e > 0.5 && Math.random() < 0.6) dust(pos); }
    if (a.kind === 'leap') { up += 1.15 * Math.sin(e * Math.PI / 2); lean *= 0.4; }
    // Spruenge folgen einer echten Wurfbahn um den Treffpunkt herum: Absprung davor, Landung danach, auch wenn der Schwung spaeter kommt
    if (a.h) { flug = game.T - a.T; const w = flug < 0 ? flug / a.ab : flug / a.auf; up += Math.max(0, a.h * (1 - w * w)); const vor = (flug + a.ab + 0.13) / 0.13; if (vor > 0 && vor < 1) duckt = Math.sin(vor * Math.PI); if (flug > -a.ab && !a.weg) { a.weg = true; dust(pos, 2); } }
    if (a.kind === 'satz') lean = lerp(lean, a.dir * (flug < a.auf * 0.8 ? -0.5 : 0.2), e);
    if (a.kind === 'satz' && flug > a.auf && flug < a.auf + 0.16 && Math.random() < 0.5) dust(pos);      // rutscht nach der Landung aus
    if (a.kind === 'serve') { up = 0.44 * Math.exp(-(((tau - 0.03) / (tau < 0.03 ? 0.13 : 0.19)) ** 2)); lean = 0; power = tau; }      // Aufschlag: die Figur bekommt die Zeit bis zum Treffer
    if (tau > a.tail) { p.act = p.danach || null; p.danach = null; }
    if (a.kind !== 'serve' && power < 0.01) kind = null;      // der Ball ist noch weit weg: weiter laufen und taenzeln
  }
  // Kleiner Hopser, wenn der andere schlaegt: so machen sich alle Tennisspieler bereit
  const seit = game.T - (p.hopp ?? -9); if (seit < 0.32 && !a) up += 0.24 * Math.sin(seit / 0.32 * Math.PI);
  // Volle Kraft: Er springt in den Schlag, beim Feuerball dreht es ihn einmal ganz herum. Wer einen abbekommt, rutscht zurueck.
  const S = p.schwung; let dehn = 0;
  if (S) {
    const t = clamp((game.T - S.T) / S.dauer, 0, 1), bogen = Math.sin(t * Math.PI); if (!a || a.kind === 'slide' || a.kind === 'tief') up += S.k * 0.6 * bogen; else if (a.h) up = Math.max(up, S.k * 0.75 * bogen); dehn = S.k * (t < 0.3 ? 0.16 * Math.sin(t / 0.3 * Math.PI) : t > 0.8 ? -0.13 * Math.sin((t - 0.8) / 0.2 * Math.PI) : 0);
    const e = 1 - (1 - t) ** 2.4; p.g.rotation.y = (p.nah ? 0 : Math.PI) + (t < 1 ? S.dreh * 6.2832 * e : 0); if (t >= 1) { p.schwung = null; if (S.k > 0.6) dust(pos, 4); }
  }
  // Im Flug streckt er sich, bei der Landung drueckt es ihn kurz zusammen
  if (dt) { const vy = (up - (p.hoehe || 0)) / dt, seitL = game.T - (p.landung ?? -9); p.dehnt = lerp(p.dehnt || 0, clamp(Math.abs(vy) * 0.02, 0, 0.07) - (seitL < 0.16 ? 0.09 * Math.sin(seitL / 0.16 * Math.PI) : 0), 1 - Math.exp(-dt * 30)); } dehn += p.dehnt || 0;
  p.g.scale.set(1 - dehn * 0.5, 1 + dehn, 1 - dehn * 0.5);
  if (p.stoss > 0.05) { pos.z += (p.nah ? 1 : -1) * p.stoss * dt; p.stoss *= Math.exp(-dt * 7); if (Math.random() < 0.7) dust(pos); }
  const L = p.laune; let laune = null; if (L) { const t = game.T - L.T, k = clamp(t / 0.25, 0, 1) * clamp((L.dauer - t) / 0.3, 0, 1); if (t > L.dauer) p.laune = null; else { laune = { art: L.art, k, t, gross: L.gross }; if (L.art === 'jubel' && L.gross) up += 0.34 * k * Math.abs(Math.sin(t * 5.2)); } }
  if ((p.hoehe || 0) > 0.1 && up < 0.03) { p.landung = game.T; dust(pos, 2); } p.hoehe = up;
  pos.y = up;
  // Rund um den Treffer geht der Schlaegerkopf zum Ball.
  const s = game.shot, mine = p.nah || mensch(p);
  const coming = s && !s.fault && p === empf(s) && game.state === 'play';
  p.next = coming ? Math.max(s.tHit, mine ? game.T : s.tHit) : null;
  if (coming) p.high = s.end.y > (p.nah ? 2.5 : 1.7) && kind !== 'dive';
  let near = Math.exp(-(((game.T - p.last) / 0.07) ** 2));
  let where = p.lastPos || ball.position;
  if (coming && s.tHit - game.T < 0.14 && !s.winner) { near = Math.max(near, 1 - (s.tHit - game.T) / 0.14); where = ball.position; }
  p.animate(dt, { lean, run, kind, e: power, zu: a?.dir || 1, flach: a?.flach || 0, flug, gelandet: a?.h ? flug > a.auf : false, seitLand: game.T - (p.landung ?? -9), duckt, liegt, wach: game.state === 'play', T: game.T, ball: where, near: clamp(near, 0, 1) * 0.95, laune, dient: p.dient || null }); p.dient = null;
}
function struck(p) { p.last = game.T; p.next = null; p.lastPos = ball.position.clone(); }

/* Schlaeger folgt dem Handy, bei jedem, der mit der App schwingt */
const posen = new Map();
function setPose(q, von) {
  if (!Array.isArray(q) || q.length !== 4 || !q.every(Number.isFinite)) return;
  let p = posen.get(von); if (!p) posen.set(von, p = { soll: new THREE.Quaternion(...q).normalize(), ist: new THREE.Quaternion(...q).normalize(), dir: new THREE.Vector3() }); p.soll.set(...q).normalize();
}
function updateRacket(dt) {
  for (const p of alle) {
    const h = p.spieler && posen.get(p.spieler); if (!h) { p.liveQ = null; continue; }
    h.ist.slerp(h.soll, 1 - Math.exp(-dt * 110)); h.dir.set(0, 1, 0).applyQuaternion(h.ist);
    // Du fuehrst den Schlaeger. Rund um den Treffer hilft das Spiel nach, damit der Schlag gut aussieht.
    const before = p.next !== null ? clamp(1 + (game.T - p.next) / (p.high ? 0.3 : 0.09), 0, 1) : 0;
    const after = p.next === null ? clamp(1 - (game.T - p.last - 0.05) / 0.12, 0, 1) : 0;
    p.liveQ = h.ist; p.liveK = 1 - Math.max(before * (p.high ? 0.8 : 0.45), after * 0.55);
  }
}
// Schlaeger rechts gehalten: Vorhandseite, links: Rueckhand
function dreheSeite(p) { const h = p.spieler && posen.get(p.spieler); if (h && Math.abs(h.dir.x) > 0.4) p.side = h.dir.x > 0 ? 1 : -1; return !!h; }

const ringGeo = new THREE.RingGeometry(0.42, 0.56, 32);
const makeRing = () => {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.04; bewegt.add(m); return m;
};
const target = makeRing();
// Der Schlagring: schrumpft auf den festen Kreis und wird gruen, wenn du schwingen sollst.
const FLAMMENFORM = 'M12 1.5c.6 4-4.8 6.2-6.3 10.6C4 17 7.2 22.3 12 22.300s8.300-4.300 7.300-9.300c-.5-2.500-1.900-3.700-2.600-5.700-.5 1.500-1.200 2.300-2.200 2.800C15 6.800 14.200 3.500 12 1.500z';
const cueGeo = new THREE.RingGeometry(0.5, 0.585, 48), cueFixedGeo = new THREE.RingGeometry(0.46, 0.5, 48);
const makeCue = (geo) => {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 5; bewegt.add(m); return m;
};
const cue = makeCue(cueGeo), cueFixed = makeCue(cueFixedGeo), cuePop = makeCue(cueGeo);
cuePop.material.color.set(0x22d65f);
// Aussen am Ring drei Boegen: So voll ist der Kraftspeicher. Innen leuchtet eine Scheibe auf, solange Gruen gilt.
const boegen = [0, 1, 2].map((i) => makeCue(new THREE.RingGeometry(0.66, 0.79, 20, 1, Math.PI / 2 - (i + 1) * 2.0944 + 0.12, 2.0944 - 0.24))), scheibe = makeCue(new THREE.CircleGeometry(0.46, 40)); scheibe.renderOrder = 4;
const flamme = makeCue(new THREE.PlaneGeometry(0.62, 0.62)); { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.scale(128 / 24, 128 / 24); for (const [f, k] of [['#0c1440', 1], ['#ff6a1f', 0.84], ['#ffd24a', 0.46]]) { g.save(); g.translate(12, 21.5); g.scale(k, k); g.translate(-12, -21.5); g.fillStyle = f; g.fill(new Path2D(FLAMMENFORM)); g.restore(); } const t = flamme.material.map = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; }
const GREEN = new THREE.Color(0x22d65f), WHITE = new THREE.Color(0xffffff), YELLOW = new THREE.Color(0xffc02e), GOLD = new THREE.Color(0xffb01f), LEER = new THREE.Color(0x0c2a54);
const funke = new THREE.Vector3();
function updateCue(dt) {
  const s = game.shot, on = game.state === 'play' && s && !game.queued && !s.ace && !s.winner && !s.fault && mensch(empf(s));
  const base = tempo * (1 + Math.min(0.25, game.rally * 0.025));
  const span = ringMode === 2 ? 0.75 : 0.48;
  const left = on ? s.tHit - game.T - lead() * game.rate : 9;       // so viel frueher, wie das System hinterherhinkt
  const k = left / (span * base), real = left / game.rate;
  const show = on && ringMode && k < 1 && real > -0.2;
  cue.visible = cueFixed.visible = scheibe.visible = !!show; for (const b of boegen) b.visible = !!show; flamme.visible = !!show && (empf(s).ladung || 0) >= VOLL;
  if (show) {
    const size = (s.type === 'high' ? 1.35 : s.type === 'wurf' ? 1.05 : 1) * (s.dir > 0 || geteilt() ? 1 : 2.1), hot = Math.abs(real) < green() + 0.01, soft = ringMode === 2 ? 1 : 0.6; if (hot && !s.gruen) { s.gruen = true; spuere(empf(s), 'jetzt', 1, 0, false); }
    cue.position.copy(s.end); cueFixed.position.copy(s.end);
    cue.quaternion.copy(camera.quaternion); cueFixed.quaternion.copy(camera.quaternion);
    cue.scale.setScalar(size * (1 + (ringMode === 2 ? 2.4 : 1.5) * Math.max(0, k))); cueFixed.scale.setScalar(size * (hot ? 1.12 : 1));
    cue.material.color.copy(hot ? GREEN : ringMode === 2 && k < 0.4 && k > 0 ? YELLOW : WHITE);
    cueFixed.material.color.copy(hot ? GREEN : WHITE);
    cue.material.opacity = clamp((1 - k) * 2.5, 0, hot ? 1 : 0.85 * soft) * (real < 0 ? clamp(1 + real / 0.25, 0, 1) : 1);
    cueFixed.material.opacity = cue.material.opacity * (ringMode === 2 ? 0.8 : 0.4);
    const l = empf(s).ladung || 0, voll = l >= VOLL, puls = voll ? 1 + 0.05 * Math.sin(performance.now() / 70) : 1, da = clamp((1 - k) * 4, 0, 1) * (real < 0 ? clamp(1 + real / 0.25, 0, 1) : 1);
    if (voll && !hot) { cue.material.color.copy(GOLD); cue.material.opacity = 0.9 * da; }
    boegen.forEach((b, i) => { b.position.copy(s.end); b.quaternion.copy(camera.quaternion); b.scale.setScalar(size * puls * (hot && voll ? 1.15 : 1)); b.material.color.copy(i < l ? GOLD : LEER); b.material.opacity = da * (i < l ? 1 : 0.55); });
    scheibe.position.copy(s.end); scheibe.quaternion.copy(camera.quaternion); scheibe.scale.setScalar(size); scheibe.material.color.copy(hot ? GREEN : GOLD); scheibe.material.opacity = hot ? 0.45 : voll ? 0.18 * da : 0;
    if (voll) { flamme.position.set(0, 1.12 * size * puls, 0).applyQuaternion(camera.quaternion).add(s.end); flamme.quaternion.copy(camera.quaternion); flamme.scale.setScalar(size * puls); flamme.material.opacity = da; }
    if (voll && Math.random() < 0.5) { const w = Math.random() * 6.283; funke.set(Math.cos(w), Math.sin(w), 0).multiplyScalar(0.8 * size).applyQuaternion(camera.quaternion).add(s.end); spark(funke, 0xffb01f, 0.4, 0, 1.2, 0, 0.16, 0, 0); }
  }
  cuePop.material.opacity = Math.max(0, cuePop.material.opacity - dt * 2.6);
  cuePop.visible = cuePop.material.opacity > 0;
  cuePop.scale.multiplyScalar(1 + dt * 5); cuePop.quaternion.copy(camera.quaternion);
}
function mark(pos, color, strong) {
  bounceMark(pos, color, strong);
  target.position.set(pos.x, 0.04, pos.z); target.material.color.set(color); target.material.opacity = 1; target.scale.setScalar(1.9);
}
/* ---------- Spiel ----------
   Spielzeit T in Sekunden (laeuft bei Zeitlupe langsamer).
   Ein Schlag ist eine feste Kurve: Abschlag, Aufsprung, Treffpunkt.
   Was passiert, entscheidet die Regie (regie.js). */
const G = 9.8;
let stand = new Stand();      // Punkte, Spiele und wer aufschlaegt, siehe regeln.js
const game = { get pts() { return stand.pts; }, set pts(v) { stand.pts = v; }, get spiele() { return stand.spiele; }, set spiele(v) { stand.spiele = v; }, T: 0, state: 'wait', shot: null, rally: 0, queued: null, tried: null, warm: 0,
  rate: 1, slow: 1, freeze: 0, kick: 0, shake: 0, next: 0, replay: 0, aufschlag: 1, erster: 1, auf: null, vorbei: false };
const regie = new Regie();
// Was das Spiel ueber deinen Schwung gelernt hat, bleibt im Browser gespeichert.
let saved = {};
try { saved = JSON.parse(localStorage.getItem('tennis3') || '{}'); } catch {}
const aiming = new AimScale(saved);
// eingespielt: einmal eingeschlagen, das reicht fuer immer (bis zum naechsten Kalibrieren). Wer vor diesem Merker schon gespielt hat, gilt auch als eingespielt.
let eingespielt = saved.eingespielt ?? Number.isFinite(saved.a);
const remember = () => { try { localStorage.setItem('tennis3', JSON.stringify({ ...aiming.stand, eingespielt, learned: Math.round(gelernt('ich').learned) })); } catch {} };
let tempo = 1.25, level = LEVELS.normal, ringMode = 1;
let WARM = 10;             // so viele Schlaege wird eingeschlagen, zu zweit mehr
let delay = 0, comp = true;
// Wie spaet Schwuenge ankommen, lernt das Spiel fuer jeden Mitspieler einzeln
const lern = new Map(), gelernt = (id) => { if (!lern.has(id)) lern.set(id, { learned: id === 'ich' ? clamp(Number(saved.learned) || 0, 0, 260) : 0, timings: [], n: 0, ziel: id === 'ich' ? aiming : new AimScale() }); return lern.get(id); };
const jetzt = () => gelernt((game.shot && empf(game.shot)?.spieler) || 'ich');

// Schwuenge in diesem Bereich zaehlen (echte Sekunden). Was der Ball dann macht, steht in schlag.js.
// Gemessen wird am schnellsten Punkt des Schwungs, dort trifft der Schlaeger den Ball.
const EARLY = 0.36, LATE = 0.25, ZIEHT = 0.46;      // ZIEHT: so lange kann ein begonnener Schwung bis zum Treffpunkt brauchen
const win = () => level.win * tight(), nachZeit = () => setup.zielen === 'zeit', frei = () => (nachZeit() ? FREI_ZEIT : FREE), green = () => frei() * win();
const tight = () => game.shot?.tight ?? 1;

function makeShot(from, toX, dir, type, c) {
  const end = new THREE.Vector3(toX, c.high, dir * c.reach);
  const landZ = c.air ? end.z : dir * c.land;
  const bounce = c.air ? end.clone()
    : new THREE.Vector3(lerp(from.x, toX, (landZ - from.z) / (end.z - from.z)), 0.13, landZ);
  // Bogen notfalls anheben: Kein Ball bleibt im Netz haengen.
  const k = -from.z / (landZ - from.z), tn = k * c.t1;
  const need = (1.12 - lerp(from.y, bounce.y, k)) / (0.5 * G * tn * (c.t1 - tn));
  const bow = k > 0.02 && k < 0.98 ? Math.max(c.bow, need) : c.bow;
  const t2 = c.air ? 0 : c.t2;
  // Geschwindigkeit am Treffpunkt, fuer alles, was danach weiterfliegt
  const v = c.air ? end.clone().sub(from).divideScalar(c.t1) : end.clone().sub(bounce).divideScalar(t2);
  v.y = c.air ? 0 : v.y - 0.5 * G * t2;
  return { from: from.clone(), bounce, end, v, t0: game.T, t1: c.t1, t2, bow, dir, type, air: !!c.air,
    wartet: dir > 0 || mensch(foe), curve: (c.curve || 0) * (Math.sign(from.x - toX) || 1), tHit: game.T + c.t1 + t2, bounced: false, missT: null };
}
// Weite Baelle ziehen nach dem Aufsprung noch weiter nach aussen: So muss man auch neben den Platz
function zieht(s, m) {
  const k = clamp((Math.abs(s.bounce.x) - 2.6) / 1.8, 0, 1); if (!m || !k || s.air || !(s.t2 > 0)) return;
  s.end.x = clamp(s.end.x + Math.sign(s.bounce.x) * m * k, -RAND + 0.6, RAND - 0.6); s.v.x = (s.end.x - s.bounce.x) / s.t2;
}
// Netzroller: tippt auf die Netzkante und kullert rueber
function makeRoller(from, dir) {
  const s = makeShot(from, clamp(from.x * 0.4, -2, 2), dir, 'netzroller', { t1: 0.75, t2: 0.95, bow: 1, land: 0.02, reach: 1.3, high: 0.13 });
  s.bounce.y = 1.06; s.bow = 1; s.v.set(0, 0, 0.6 * dir);
  return s;
}
// Ball bleibt im Netz haengen und faellt auf meiner Seite runter
function makeNetted(from, x, dir) {
  const s = makeShot(from, lerp(from.x, x, 0.45), dir, 'netz', { t1: 0.42, t2: 0.45, bow: 0.4, land: -0.16, reach: -0.5, high: 0.13 });
  s.bounce.y = 0.68; s.bow = 0.4; s.net = false; s.v.set(0, 0, 0);
  return s;
}
function ballAt(s, T) {
  let t = T - s.t0;
  const out = new THREE.Vector3();
  if (s.type === 'halten') return out.copy(ball.position);
  // Aufschlag: erst begleitet ihn die Hand nach oben, dann steigt er frei bis zum hoechsten Punkt
  if (s.type === 'wurf') {
    const k = Math.min(2, t / s.t1), h = HANDZEIT, y0 = s.from.y, yr = LOSLASSEN, V = 2 * (s.end.y - yr) / (1 - h); out.lerpVectors(s.from, s.end, Math.min(1, k));
    if (k < h) { const u = k / h, u2 = u * u, u3 = u2 * u; out.y = y0 + (yr - y0) * (3 * u2 - 2 * u3) + V * h * (u3 - u2) - 0.3 * (u3 - 2 * u2 + u); }
    else { const w = (k - h) / (1 - h); out.y = yr + (s.end.y - yr) * (2 * w - w * w); }
    return out;
  }
  if (t < s.t1) {
    const k = t / s.t1;
    out.lerpVectors(s.from, s.bounce, k);
    out.y += 0.5 * G * s.bow * t * (s.t1 - t);
    out.x += s.curve * Math.sin(k * Math.PI);
    return out;
  }
  t -= s.t1;
  if (t < s.t2) {
    out.lerpVectors(s.bounce, s.end, t / s.t2);
    out.y = Math.max(0.13, out.y + 0.5 * G * t * (s.t2 - t));
    return out;
  }
  t -= s.t2;
  let f = t;
  // Zu mir: etwas gebremst, damit auch ein spaeter Schlag den Ball noch sichtbar trifft.
  if (s.wartet) f = 0.7 * (s.missT === null ? t - (s.halt || 0) : s.missT - s.tHit - (s.halt || 0)) + (s.missT !== null ? T - s.missT : 0);
  out.copy(s.end).addScaledVector(s.v, f);
  out.y = s.wartet && s.missT === null ? s.end.y - f * 0.6 : Math.max(0.13, s.end.y + s.v.y * f - 0.5 * G * f * f);
  if (s.type !== 'smash') out.z = Math.max(out.z, -17.8);
  if (s.net) out.z = Math.max(out.z, 0.16);
  return out;
}

const FLAME = '<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M21 2c2 9 14 14 14 30a15 17 0 0 1-30 1c0-8 5-11 6-18 4 2 5 5 5 9 4-5 7-12 5-22z" fill="#ff6a1f" stroke="#0c2a54" stroke-width="3" stroke-linejoin="round"/><path d="M21 24c1 5 7 8 7 15a8 9 0 0 1-16 0c0-5 3-6 4-10 2 1 3 2 3 4 2-2 3-5 2-9z" fill="#ffd84a"/></svg>';
function showCall(text, ms = 700, sub = '', kind = '') {
  const line = (t, c) => `<span class="${c}" data-t="${t}">${t}</span>`, el = $('call');
  el.className = kind; el.innerHTML = text.split('|').map((t, i) => line(t, i ? 'b' : '')).join('') + (sub ? line(sub, 's') : '') + (kind === 'low' ? FLAME : '');
  void el.offsetWidth; el.classList.add('on');
  clearTimeout(showCall.t); showCall.t = setTimeout(() => el.classList.remove('on'), ms);
}
function tag(text) { if (tag.last !== text) { $('tagText').textContent = tag.last = text; $('tag').hidden = text === 'Tennis'; } }
// Der Feuerball-Speicher unten links: drei Felder, dieselben wie die drei Boegen am Ring. Im Splitscreen hat jede Haelfte ihren.
function zeigeSpeicher(zwei) {
  const aus = menue.offen || !$('kalib').hidden || game.state === 'wait' || !!game.feier || !!game.flug;
  [ich, zwei ? FERN.find((p) => p.spieler) : null].forEach((p, i) => {
    const e = $(i ? 'speicher2' : 'speicher'), l = Math.min(VOLL, p?.ladung || 0), weg = aus || !p; if (e.hidden !== weg) e.hidden = weg; if (weg || e.l === l) return;
    const war = e.l || 0; e.l = l; e.className = 'speicher' + (l === VOLL ? ' voll' : '') + (l < war ? (p.gezuendet ? ' los' : ' leer') : ''); p.gezuendet = false; [...e.querySelectorAll('i')].forEach((f, k) => { f.classList.toggle('an', k < l); f.classList.toggle('neu', k >= war && k < l); });
  });
}
// Ist er voll, brennt der Schlaeger
let glimmt = 0; function lodert() { if (game.state !== 'play') return; const jetztMs = performance.now(); if (jetztMs - glimmt > 1250) { glimmt = jetztMs; for (const p of alle) if ((p.ladung || 0) >= VOLL && !game.queued) spuere(p, 'glut'); } for (const p of alle) if (p.spieler && (p.ladung || 0) >= VOLL && p.tip && p.root) for (let i = 0; i < 2; i++) { funke.copy(p.tip).lerp(p.root, Math.random() * 0.6); spark(funke, 0xffffff, 0.22 + Math.random() * 0.22, (Math.random() - 0.5) * 0.6, 1.0 + Math.random() * 1.4, (Math.random() - 0.5) * 0.6, 0.5, 3, -1); } }
const toPhone = (msg, p = ich) => { if (p?.spieler) api.handy(msg, p.spieler); };
const NAMES = ['0', '15', '30', '40'];
function drawScore() {
  const [a, b] = game.pts, deuce = a >= 3 && b >= 3, n = (p) => NAMES[Math.min(p, 3)];
  const x = teamName(NAH), y = teamName(FERN), links = menschen().length < 2 ? (NAH.length > 1 ? 'Dein Team' : 'Du') : x, auf = game.warm < WARM ? -1 : stand.aufschlag, rechts = y || (FERN.length > 1 ? 'Computer-Team' : FERN[0].rufname), el = $('score');
  el.innerHTML = `<b></b><i>${n(a)} - ${n(b)}</i><b></b><em></em>`; const [l, q] = el.querySelectorAll('b'); l.textContent = links; q.textContent = rechts; l.classList.toggle('auf', auf === 0); q.classList.toggle('auf', auf === 1); tafel({ links: { name: links, punkte: n(a), auf: auf === 0 }, rechts: { name: rechts, punkte: n(b), auf: auf === 1 } });
  el.querySelector('em').textContent = [setup.laenge > 1 ? `Spiele ${game.spiele[0]} : ${game.spiele[1]}` : '', !deuce ? '' : a === b ? 'Einstand' : 'Vorteil ' + (a > b ? (links === 'Du' ? 'für dich' : links) : rechts), auf >= 0 && stand.versuch === 2 ? 'Zweiter Aufschlag' : ''].filter(Boolean).join(', ');
  namen = [links, rechts]; board(matchPoint() ? 'MATCHBALL' : 'BALL IM SPIEL');
}
const matchPoint = () => stand.matchball;
/* ---------- Der Stand nach jedem Punkt: gross in der Mitte und von der Stadionsprecherin ---------- */
let namen = ['', ''];
// Sie sagt nur Spielstaende, sonst nichts. Der Name der Aufnahme: 15-0, einstand, vorteil, nach einem Spiel spiele-1-0
const ansageText = (s) => { const [a, b] = s.pts; return a >= 3 && b >= 3 ? (a === b ? 'einstand' : 'vorteil') : `${NAMES[Math.min(a, 3)]}-${NAMES[Math.min(b, 3)]}`; };
function grosserStand(ansage, spiel, ab, ms) {
  clearTimeout(grosserStand.a); clearTimeout(grosserStand.t); const [a, b] = stand.pts, e = $('gross'), vor = a >= 3 && b >= 3, [l, m, r] = e.children; let L = '', M = '', R = '', A = '', B = '';
  if (spiel) M = spiel; else if (vor && a === b) M = 'Einstand'; else if (vor) M = 'Vorteil ' + (a > b ? (namen[0] === 'Du' ? 'für dich' : namen[0]) : namen[1]); else { L = NAMES[Math.min(a, 3)]; M = ':'; R = NAMES[Math.min(b, 3)]; [A, B] = namen; }
  grosserStand.a = setTimeout(() => { if (menue.offen) return; l.firstChild.textContent = L; l.lastChild.textContent = A; m.textContent = M; r.firstChild.textContent = R; r.lastChild.textContent = B; l.hidden = r.hidden = !L; e.classList.toggle('wort', !L); e.classList.add('an'); if (ansage) sounds.ansage(ansage); grosserStand.t = setTimeout(() => e.classList.remove('an'), ms); }, ab);
}

function serve() {
  Object.assign(game, { schwebt: null, rally: 0, queued: null, tried: null, state: 'play', slow: 1, auf: null }); const warm = game.warm < WARM;
  const ballIn = regie.start(game.pts[0] - game.pts[1], level.foe * (FERN.length > 1 ? 0.86 : 1));
  for (const p of alle) { p.act = null; p.laune = null; if (p.schwung) { p.schwung = null; p.g.rotation.y = p.nah ? 0 : Math.PI; } }
  komboHinten.neu();
  // Ein Match eroeffnet immer der Spieler, auch beim Einschlagen. Danach spielt dort der Computer an.
  const eroeffnet = !game.eroeffnet; game.eroeffnet = true; game.geduld = eroeffnet ? 15 : 4;
  if (warm && !duell() && !eroeffnet) {
    game.aufschlag = 1; Object.assign(ballIn, { kind: 'drive', x: 1.6, fast: 0 }); foe = FERN[0];
    foeShoots(ballIn, new THREE.Vector3(foe.g.position.x + 0.6, 1.9, Math.min(foe.g.position.z + 0.4, -8)));
  } else {
    // Aufschlaeger hinter der Grundlinie neben der Mitte, der Ball muss schraeg gegenueber ins Aufschlagfeld
    const t = warm ? (duell() ? ((game.aufschlag *= -1) < 0 ? 0 : 1) : 0) : stand.aufschlag, d = t ? -1 : 1, seite = warm ? 1 : stand.seite, hier = seite * d, auf = t ? FERN : NAH, rueck = t ? NAH : FERN;
    const p = auf[(game.spiele[0] + game.spiele[1] >> 1) % auf.length]; if (auf.length > 1) for (const q of auf) q.heim = q === p ? hier : -hier;
    const r = rueck.find((q) => q.heim === -hier) || rueck[0]; if (t) { foe = p; me = r; } else { me = p; foe = r; }
    game.auf = { p, r, d, seite, hier, ziel: -hier, versuch: warm ? 1 : stand.versuch }; drawScore(); halte(p); if (eroeffnet && p.spieler === 'ich') showCall('Dein Aufschlag', 2600); if (!warm && (matchPoint() || game.pts[0] + game.pts[1] === 0)) klatscht(5); if (matchPoint()) showCall('Matchball!', 1000); return;
  }
  sounds.gegen(0.3);
  if (matchPoint()) showCall('Matchball!', 1000);
  tag(game.warm < WARM ? 'Einschlagen' : matchPoint() ? 'Matchball' : 'Tennis');
}

// Eigener Aufschlag: Du haeltst den Ball, bis du das Handy hebst. Dann fliegt er hoch, und am hoechsten Punkt
// getroffen wird er eine Rakete. Ein Fehlversuch kostet nichts, dann haeltst du ihn wieder.
const WURF = 0.92, HANDZEIT = 0.36, LOSLASSEN = 1.98;      // so lange steigt er, so lange davon in der Hand, und dort laesst sie los
// Wo steht wer beim Aufschlag?
function aufPlatz(p) {
  const { p: auf, r, d, hier } = game.auf; if (p === auf) return [hier * 1.05, 12.25 * d]; if (p === r) return [-hier * 3.2, -12 * d];
  return p.nah === auf.nah ? [-hier * 2.4, 5 * d] : [hier * 2.4, -8 * d];
}
function halte(p, nochmal = false) {
  const d = p.nah ? 1 : -1, [x, z] = aufPlatz(p), ort = new THREE.Vector3(x, 1.2, z);
  Object.assign(game, { queued: null, tried: null, state: 'play' }); hit = null; p.act = null;
  game.shot = { type: 'halten', wer: p, dir: d, from: ort, bounce: ort, end: ort, v: new THREE.Vector3(), t0: game.T, t1: 1e9, t2: 0, tHit: 1e9, bow: 0, curve: 0, air: true, wartet: true, bounced: false, missT: null, seit: game.T, hoch: 0, tipp: nochmal ? 2 : 0, tippt: nochmal ? -9 : 0, faengt: nochmal ? ball.position.clone() : null };
  setTrail('matt', 0); for (const q of alle) q.schild.classList.toggle('dran', q === p && mensch(p)); toPhone({ type: 'wurf', versuch: game.auf.versuch }, p);
}
const TIPP = 0.66, OBEN = 1.0, UNTEN = 0.8;      // so lange dauert einmal Auftippen, zwischen diesen Hoehen fuehrt die Hand
function warteWurf(s, dt) {
  const p = s.wer, d = s.dir, h = posen.get(p.spieler), t = (game.T - s.seit) / game.rate, da = Math.hypot(p.g.position.x - s.end.x, p.g.position.z - s.end.z) < 0.35;
  if (!da && t < 2 && s.tippt >= 0) s.tippt = t + 0.18; const tau = t - s.tippt, tippt = da && tau >= 0 && tau < 2 * TIPP, f = tippt ? tau / TIPP % 1 : 0, frei = tippt && f > 0.22 && f < 0.78, n = Math.floor(tau / TIPP + 0.5);
  if (tippt && n > s.tipp) { s.tipp = n; sounds.bounce(); spuere(p, 'aufprall', 0.4); }
  if (matchPoint() && game.state === 'play' && performance.now() - (s.herz || 0) > 880) { s.herz = performance.now(); for (const q of alle) spuere(q, 'herz', 1, 0, false); }      // zweimal auftippen, wie es alle machen
  // Die Hand drueckt den Ball nach unten, wartet und faengt ihn wieder. Liegt er in der Hand, haengt er wirklich an ihr.
  const y = !tippt ? OBEN : f < 0.22 ? lerp(OBEN, UNTEN, (f / 0.22) ** 2) : frei ? UNTEN + 0.03 * Math.sin((f - 0.22) / 0.56 * Math.PI) : lerp(UNTEN, OBEN, 1 - ((1 - f) / 0.22) ** 2);
  s.druck = lerp(s.druck || 0, tippt && tau < 2 * TIPP - 0.1 ? 1 : 0, 1 - Math.exp(-dt * 13));
  p.dient = { x: -0.36, y, z: -0.54, druck: s.druck * (y < OBEN - 0.02 ? 1 : 0.5) }; movePlayer(p, s.end.x, s.end.z, 0.5, dt);
  if (frei) { const x = 1 - Math.abs(f - 0.5) / 0.28; ball.position.y = lerp(s.los ?? 0.75, 0.125, 0.62 * x + 0.38 * x * x); }
  else {
    ort.copy(p.palm); ort.y += lerp(0.085, -0.09, s.druck); const w = s.faengt ? clamp(t / 0.24, 0, 1) : 1;
    if (w < 1) ball.position.lerpVectors(s.faengt, ort, w * w * (3 - 2 * w)); else { ball.position.copy(ort); s.faengt = null; } s.los = ball.position.y;
  }
  s.hoch = h && h.dir.y > 0.45 ? s.hoch + dt : 0; const cpu = !mensch(p);
  if (!da || t < 0.5 || (cpu ? tau < 2 * TIPP + 0.3 : s.hoch < 0.1 && t < (h ? game.geduld : 2.3)) || (tippt && f > 0.04)) return;
  const w = makeShot(ball.position.clone(), p.g.position.x + 0.3 * d, d, 'wurf', { air: true, t1: WURF * tempo, bow: 0, reach: Math.abs(p.g.position.z) - 0.55, high: 3 });
  w.wartet = true; w.tight = 1.05; w.wer = p; game.shot = w; p.act = { kind: 'serve', dir: 1, lead: 1.15, tail: 0.9, T: w.tHit, done: null }; p.side = 1; w.druck = s.druck; sounds.wurf(); spuere(p, 'wurf', 1, 0, false);
}
// Der Computer schlaegt auf: diagonal, je nach Staerke schneller. Auch ihm misslingt mal einer.
function cpuAufschlag(p) {
  const A = game.auf, d = -A.d, zwei = A.versuch === 2, staerke = clamp((level.foe - 0.8) / 0.3, 0, 1), fast = zwei ? 0.05 : lerp(0.05, 0.6, staerke) + Math.random() * 0.25, warm = game.warm < WARM;
  const from = ball.position.clone(), x = A.ziel * [0.9, 2.1, 3.3][Math.random() * 3 | 0] + (Math.random() - 0.5) * 0.5, fault = !warm && Math.random() < (zwei ? 0.05 : 0.12) ? (Math.random() < 0.5 ? 'netz' : 'lang') : null;
  const c = { t1: 0.84 - 0.2 * fast, t2: 0.44 - 0.08 * fast, bow: 1, land: fault ? LINE.t + 0.4 + Math.random() * 0.8 : 5 + Math.random() * 1.1, reach: 11.8, high: 1.05 + 0.25 * fast }, k = (Math.abs(from.z) + c.land) / (Math.abs(from.z) + c.reach);
  const s = fault === 'netz' ? makeNetted(from, x, d) : makeShot(from, from.x + (x - from.x) / k, d, 'drive', c);
  Object.assign(s, { fault, wer: p, aufschlag: true, power: 0.35 + 0.5 * fast, winner: false, ace: false, stretch: 0.3, tight: 1.15, shift0: 0, recover: 0 }); game.shot = s; hit = null; if (p.act) p.act.done = game.T; struck(p);
  setTrail(fast > 0.6 ? 'fire' : 'topspin', 1 + fast * 0.6); sounds.gegen(0.6 + 0.4 * fast); tempoZeigt(95 + 90 * fast); game.shake = Math.max(game.shake, 0.12); burst(from, 6, 0xfff27a);
  if (fault) return; empf(s).hopp = game.T; if (d > 0) anlauf(s, 'drive'); rufe();
}
// Aufschlag daneben: Beim ersten Mal gibt es noch einen Versuch, beim zweiten ist der Punkt weg
function aufFehler(s) {
  const p = s.wer, wo = WHY[s.fault]; mark(s.bounce, 0xff3d3d); if (s.fault === 'netz') { netHit(s.bounce.x); spuere(s.wer, 'netz'); } toPhone({ type: 'miss', label: wo }, p);
  if (stand.fehler()) return endPoint(!p.nah, 'Doppelfehler');
  drawScore(); showCall(wo, 1000, 'Zweiter Aufschlag'); game.state = 'pause'; game.next = performance.now() + 900;
}
// Der Schmetterball schlaegt ein: Glut, Staub und ein Brandfleck, der langsam verglimmt
const brand = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28), new THREE.MeshBasicMaterial({ color: 0x2a1208, transparent: true, opacity: 0, depthWrite: false })); brand.rotation.x = -Math.PI / 2; brand.position.y = 0.032; bewegt.add(brand);
function einschlag(s) { brand.position.x = s.bounce.x; brand.position.z = s.bounce.z; brand.material.opacity = 0.75; burst(s.bounce, 26, 0xff6a12, 1.9); dust(s.bounce, 6); bodenGlut(s.bounce); spuere(s.wer, 'einschlag'); if (mensch(empf(s))) spuere(empf(s), 'heran'); impact(s.bounce, 0.5, 0xff8a2a); game.shake = Math.max(game.shake, 0.7); }
// Muede Gegner schwitzen: Gleich kommt ein hoher Ball
let kraftZeigt = 1, komboZeigt = 0; function zeigeKraft(zwei) {
  const e = $('kraft'), an = !zwei && !menue.offen && game.warm >= WARM && game.state === 'play' && foe && !foe.spieler; e.hidden = !an; if (!an) { kraftZeigt = 1; return; }
  kraftZeigt = lerp(kraftZeigt, regie.kraft, 0.12); kopf.copy(foe.g.position); kopf.y += 2.35; kopf.project(camera);
  e.style.transform = `translate(${((kopf.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - kopf.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%)`; $('kraftbalken').style.transform = `scaleX(${kraftZeigt.toFixed(3)})`; const n = regie.kombo.n > 1 ? regie.kombo.n : 0; if (n !== komboZeigt) { komboZeigt = n; const b = $('kombo'); b.textContent = n ? `×${n}` : ''; b.classList.remove('neu'); void b.offsetWidth; b.classList.toggle('neu', n > 0); } e.classList.toggle('leer', kraftZeigt < 0.35);
}
const kopf = new THREE.Vector3(); function schwitze(dt) { if (regie.druck < 0.75 || game.state !== 'play' || Math.random() > dt * 14) return; for (const p of FERN) if (!p.spieler) { kopf.copy(p.g.position); kopf.y += 2; spark(kopf, 0x8fe3ff, 0.55, (Math.random() - 0.5) * 3, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 2, 0.17); } }
// Sagt dem Handy, dass der Ball zu ihm kommt
function rufe() { const p = empf(game.shot); for (const q of alle) q.schild.classList.toggle('dran', q === p && mensch(p)); if (mensch(p) && p.spieler !== 'ich') toPhone({ type: 'dran' }, p); }
// Ein Feuerball kommt an: Funken am Schlaeger, und es schiebt ihn nach hinten
function getroffen(p) { p.stoss = 7; burst(ball.position, 16, 0xff8a1f, 1.2); impact(ball.position, 0.55, 0xff9a2a); game.shake = Math.max(game.shake, 0.35); }
// Der Gegner spielt den Ball, den die Regie vorgibt.
function foeShoots(b, from) {
  if (game.shot?.heiss) getroffen(foe);
  if (b.fehler) return foeFehler(b, from);
  const c = FOE[b.kind](b.fast || 0), way = -from.z + (c.air ? c.reach : c.land);
  if (b.kind === 'volley') c.t1 = Math.max(0.42, way * 0.052 * (1 - 0.2 * (b.fast || 0)));
  else if (!['high', 'ueber', 'short'].includes(b.kind)) c.t1 *= clamp(way / 18, 0.62, 1.1);
  me = nimmt(NAH, b.x);
  const k = c.air ? 1 : (c.land - from.z) / (c.reach - from.z), s = makeShot(from, from.x + (b.x - from.x) / k, 1, b.kind, c);      // b.x ist der Aufsprung
  // Aus ist Aus, auch fuer ihn: Seine Baelle springen immer im Feld auf
  if (!s.air && Math.abs(s.bounce.x) > LINE.x - 0.05) { const zu = Math.sign(s.bounce.x) * (LINE.x - 0.05) - s.bounce.x; s.bounce.x += zu; s.end.x += zu; }
  zieht(s, { winkel: 1.5, topspin: 1.0, slice: 1.1, drive: 0.6, tief: 0.4 }[b.kind] || 0);
  s.tight = b.tight; s.lahm = regie.focus === 'alles' && game.warm >= WARM && lahm(me, s) > 1; s.ace = !!b.ace || s.lahm; me.hopp = game.T;
  s.shift0 = Math.random() * 1.6 - 0.6;           // steht nie ganz gleich
  s.recover = foe.g.position.x * 0.45 + b.x * 0.12;           // der Gegner schafft es nicht ganz zurueck in die Mitte
  game.shot = s; hit = null;
  setTrail(b.kind === 'attack' ? 'fire' : b.kind, b.kind === 'attack' ? 1.7 : 1);
  if (b.kind === 'attack') { sounds.smash(); game.shake = 0.25; foe.act = { kind: 'leap', dir: 1, T: game.T, done: game.T, lead: 0.2, tail: 0.35 }; }
  spuere(me, b.kind === 'attack' ? 'heran' : 'fern', 0.3 + 0.4 * (b.fast || 0)); anlauf(s, b.kind); rufe();
}
// Er verschlaegt: ins Netz oder ueber die Grundlinie
function foeFehler(b, from) {
  const lang = b.fehler === 'lang' ? { ...FOE.drive(0.3), land: LINE.z + 0.4 + Math.random() * 0.9, reach: 14.5, high: 0.9 } : null; if (lang) lang.t1 *= clamp((lang.land - from.z) / 18, 0.7, 1.15);
  const s = lang ? makeShot(from, clamp(b.x, -4.4, 4.4), 1, 'drive', lang) : makeNetted(from, b.x, 1); Object.assign(s, { fault: b.fehler, wer: foe, shift0: 0, recover: foe.g.position.x * 0.5, tight: 1 });
  me = nimmt(NAH, s.end.x); me.act = null; game.shot = s; hit = null; setTrail('matt', 0.8);
}
// Wie kommt die vordere Figur hin?
// Jeder Schlag bekommt Bewegung: weite Baelle im Flugsprung, tiefe im Ausfallschritt, der Rest gesprungen. Nur fuers Auge, Reichweite und Zeit bleiben gleich.
function aktion(s, p, weit) {
  const dir = Math.sign(s.end.x - p.g.position.x) || 1, y = s.end.y, A = { dir, T: s.tHit, done: null };
  if (weit > 2.8) return { ...A, kind: 'satz', h: clamp((y - 0.5) * 0.75, 0.14, 0.75), flach: clamp(Math.max((1.15 - y) / 0.6, (weit - 3.2) / 2), 0, 1), ab: 0.24, auf: 0.25, lead: 0.3, tail: 0.6 };
  if (y < 0.75 || (y < 1.05 && s.type === 'slice')) return { ...A, kind: 'tief', lead: 0.36, tail: 0.42 };
  return { ...A, kind: 'sprung', h: clamp(0.2 + (y - 0.75) * 0.6, 0.2, 0.65), ab: 0.2, auf: 0.24, lead: 0.26, tail: 0.46 };
}
// Echter Hechtsprung nur bei wirklich weiten Baellen, und direkt nach einem nur, wenn es gar nicht anders geht. So bleibt er etwas Besonderes.
const hecht = (s, p, ende) => { p.hechtete = game.T; return { kind: 'dive', dir: Math.sign(s.end.x - p.g.position.x) || 1, T: s.tHit, done: null, lead: 0.3, liegt: ende ? 1.3 : 0.58, tail: ende ? 1.8 : 1.0 }; };
// Ein Hechtsprung kostet Zeit: aufstehen, umdrehen, anlaufen. Geht der naechste Ball direkt auf die andere Seite, reicht es nicht mehr.
// Ueber 1: er kommt nicht hin. Baelle zur Mitte, auf dieselbe Seite oder hohe Baelle holt er weiter. Gilt fuer alle Figuren gleich.
const HOCH_NACH = 0.85, SCHWERE_BEINE = 5.5;
const lahm = (p, s) => { const f = p.fiel, dx = s.end.x - p.g.position.x; if (!f || game.T - f.T > 2 || dx * f.dir > 0) return 0; return Math.max(0, Math.abs(dx) - 1.3) / SCHWERE_BEINE / Math.max(0.1, s.tHit - Math.max(game.T, f.T + HOCH_NACH)); };
// Naechste Bewegung. Liegt er noch, steht er erst fertig auf.
const bewege = (p, a) => { const l = p.act; p.danach = null; if (a && l?.kind === 'dive' && l.done !== null && l.done + l.tail < a.T - a.lead) p.danach = a; else p.act = a; };
const ebenGehechtet = (p) => game.T - (p.hechtete ?? -9) < 4;
function anlauf(s, art) {
  me.side = s.end.x >= me.g.position.x - 0.2 ? 1 : -1;
  const far = Math.abs(s.end.x - me.g.position.x);
  let a = null; s.gap = 1.1; s.weit = far;
  if (s.lahm) { /* rappelt sich auf und rennt los, kommt aber zu spaet */ }
  else if (art === 'high') { a = { kind: 'leap', dir: 1, lead: 0.34, tail: 0.42 }; s.gap = 0.45; }
  else if ((art !== 'ueber' && far > (ebenGehechtet(me) ? 6.9 : 5)) || (art === 'attack' && far > 3.8) || (art === 'volley' && far > 2.6)) {
    a = hecht(s, me); s.gap = 2; s.locked = true;
  } else a = aktion(s, me, far);
  if (a) { a.T = s.tHit; a.done = null; bewege(me, a); } else if (!(me.act?.kind === 'dive' && me.act.done !== null)) me.act = null;
}

const PAUSE = 6400;      // ms zwischen zwei Spielen
function endPoint(iWin, text, sub = '') {
  const zuZweit = duell(), sieger = iWin ? NAH : FERN, wessen = teamName(sieger) || (sieger.length > 1 ? 'Computer' : sieger[0].rufname), schlecht = iWin || zuZweit ? '' : 'bad'; for (const p of alle) p.schild.classList.remove('dran');
  if (game.warm >= WARM && game.rally > 1) api.bestwert?.('Längster Ballwechsel', game.rally, 'Schläge');
  game.state = 'pause';
  if (regie.focus !== 'alles' || game.warm < WARM) { showCall(text, 700, sub, schlecht); game.next = performance.now() + 650; return; }
  const { spiel: over, match: aus } = stand.punkt(iWin ? 0 : 1); for (const p of alle) p.laune = { art: p.nah === iWin ? 'jubel' : 'frust', T: game.T, gross: over, dauer: aus ? 9 : over ? 2.6 : 1.5 };
  for (const p of alle) if (p.spieler && !aus) spuere(p, p.nah === iWin ? (over ? 'jubel' : 'punkt') : 'dumpf', 1, 260);
  drawScore();
  board(text.toUpperCase(), true); clearTimeout(endPoint.t); if (!aus) endPoint.t = setTimeout(drawScore, over ? 2600 : 1000);
  if (over) confetti(sieger[0].g.position.x, sieger[0].g.position.z);
  juble(iWin, over ? 1.9 : game.rally > 5 ? 1.5 : 1.15); cheer = Math.max(cheer, aus ? 0.7 : over ? 0.4 : 0.1); if (over && !aus || game.rally > 9) setTimeout(laOla, 500);
  if (iWin || zuZweit) sounds.cheer(aus || over ? 2 : game.rally > 3 || game.shot?.power > 0.7 ? 1 : 0); else sounds.sad();
  if (iWin || zuZweit) { game.slow = 0.25; game.replay = performance.now() + 320; }      // Zeitlupe zum Geniessen
  if (over) {
    const was = aus ? (setup.laenge > 1 ? 'Match' : 'Spiel') : 'Spiel'; game.ergebnis = menschen().length > 1 ? `${wessen} gewinn${sieger.filter((p) => p.spieler).length > 1 ? 'en' : 't'}!` : iWin ? was + ' gewonnen!' : was + ' verloren';
    $('call').classList.remove('on'); game.vorbei = aus; game.feier = aus && !zuZweit ? { p: sieger.find((p) => p.spieler) || sieger[0], T: performance.now() } : null;
    if (aus) for (const p of alle) if (mensch(p)) { const g = p.nah === iWin; if (p.spieler === 'ich') api.haptik(g ? 'sieg' : 'nein'); else toPhone({ type: 'ergebnis', sieg: g }, p); }
  } else showCall(zuZweit ? 'Punkt für ' + wessen : text, 900, zuZweit ? '' : sub, schlecht);
  // Erst sieht man, wie der Punkt faellt, dann kommt der Stand
  grosserStand(aus ? '' : over ? 'spiele-' + stand.spiele.join('-') : ansageText(stand), over ? game.ergebnis : '', 550, over ? 2100 : 1700);
  game.next = performance.now() + (aus ? 5200 : over ? PAUSE : 2900); game.gewonnen = iWin || zuZweit;
  // Zwischen zwei Spielen: erst jubeln, dann der Stand mit Musik und ein Flug zurueck an die Grundlinie
  spielpause = null; if (over && !aus) { const T = performance.now(); spielpause = { von: T + 900, bis: T + PAUSE - 1300 }; karte(`${game.spiele[0]} : ${game.spiele[1]}`, PAUSE - 3300, 2300); clearTimeout(endPoint.f); endPoint.f = setTimeout(() => { if (game.state === 'pause' && !menue.offen) game.flug = performance.now(); }, PAUSE - 2700); }
}

// learned: so spaet kommen deine Schwuenge an (Fernseher, WLAN, Reaktion zusammen), in ms.
// Einen Teil davon wird der Ring einfach frueher gruen, der Rest verschiebt das Fenster.
// Alles, was im Bild passiert, spuert man auch in der Hand. Der eigene Treffer geht vor: Kurz danach schweigt der Rest.
// ab: Millisekunden, die es warten soll. bild: so lange warten, bis der Fernseher es zeigt.
function spuere(p, stufe, kraft = 1, ab = 0, bild = true) {
  if (!p?.spieler) return; const los = () => { const nun = performance.now(); if (nun < (p.still || 0) || (stufe === 'glut' && nun - (p.fuehlte || 0) < 450)) return; p.fuehlte = nun; if (p === ich) api.haptik(stufe, kraft); else toPhone({ type: 'haptik', stufe, kraft }, p); }, ms = ab + (bild ? Math.min(150, lead() * 1000) : 0); if (ms > 4) setTimeout(los, ms); else los();
}
function lead() { return comp ? Math.min(jetzt().learned, 220) / 1000 : 0; }
function autoComp() { return comp ? jetzt().learned - lead() * 1000 : 0; }
function recordTiming(ms) {
  const L = jetzt(); L.n++; L.timings.push(ms); if (L.timings.length > 9) L.timings.shift();
  const sorted = [...L.timings].sort((a, b) => a - b);
  const med = sorted[Math.floor(sorted.length / 2)];
  // Bei den ersten Schlaegen schnell lernen, danach nur noch langsam, damit sich nichts unter dir verschiebt.
  if (L.timings.length >= 3) L.learned = lerp(L.learned, clamp(med, 0, 260), L.n <= 6 ? 0.7 : 0.08);
}
// Meldungen vom Handy, inklusive der kuenstlichen Verzoegerung.
const later = (fn) => (...a) => { if (delay) setTimeout(fn, delay, ...a); else fn(...a); };
const onSwing = later(applySwing), onShape = later(applyShape);
// Kuenstliche Verzoegerung gibt es hier nicht mehr, gelernt wird die echte (siehe lead)
const NAME = { aufschlag: 'Aufschlag', drive: 'Drive', topspin: 'Topspin', slice: 'Slice', lob: 'Lob', stopp: 'Stopp', smash: 'Schmetterball' };
const WHY = { seite: 'Aus!', lang: 'Zu lang!', netz: 'Netz!' };
let hit = null;            // letzter eigener Treffer

const dran = (von) => { const s = game.shot; return game.state === 'play' && !game.schwebt && s && !s.ace && !s.winner && !s.fault && mensch(empf(s)) && empf(s).spieler === von; };
// Der Schwung geht los. Ob er passt, entscheidet erst sein schnellster Punkt (applyShape).
function applySwing(id, von = 'ich') {
  if (!dran(von)) return;      // nur wer dran ist
  const raw = (game.T - game.shot.tHit) / game.rate;   // echte Sekunden, < 0 zu frueh, > 0 zu spaet
  if (raw < -EARLY - ZIEHT) return;
  if (raw - autoComp() / 1000 > LATE * Math.max(0.8, win())) { game.tried = 'late'; return; }
  if (game.queued?.shape && game.queued.dt > -0.16) return;      // der Schlag steht schon, ein Nachwackeln aendert nichts mehr
  game.queued = { id, von, start: game.T, dt: raw - autoComp() / 1000, raw, shape: null };
}
// Jetzt ist klar, wann und wie der Schlaeger am schnellsten war.
function applyShape(id, shape, von = 'ich') {
  const q = game.queued; if (!shape || !NAME[shape.type] || q?.id !== id) return;                // Luftschlag
  if (!dran(von)) { game.queued = null; return; }
  if (Number.isFinite(shape.seit)) q.raw = (game.T - game.shot.tHit) / game.rate - clamp(shape.seit, 0, 200) / 1000;      // Finger im Browser: der Beginn zaehlt
  q.dt = q.raw - autoComp() / 1000; const w = Math.max(0.8, win());
  if (q.dt < -EARLY * w || q.dt > LATE * w) { game.tried = q.dt < 0 ? 'early' : 'late'; game.queued = null; return; }
  if (q.dt > -0.25) recordTiming((q.raw + lead()) * 1000);
  const hoch = game.shot.type === 'high';
  q.shape = { ...shape, power: clamp(Number(shape.power) || 0, 0.03, 1), aim: clamp(Number(shape.aim) || 0, -1, 1) };
  q.wartet = Number.isFinite(shape.heading);      // wohin, sagt gleich zielt()
  if (q.wartet && nachZeit()) { q.wartet = false; q.shape.aim = zeitZiel(q.dt, level.win, game.shot.type === 'wurf' ? 1 : shape.ccw === true ? 1 : shape.ccw === false ? -1 : empf(game.shot).side); }      // oder schon der Zeitpunkt
  if (von !== 'ich' && hoch && shape.type === 'topspin') q.shape.type = 'smash';
  if (game.T >= game.shot.tHit) strike();      // sonst trifft er, wenn der Ball da ist
}
// Der Schwung klingt aus: Jetzt steht fest, wohin er ging. Der Ball ist da meist gerade erst vom Schlaeger weg.
function zielt(id, bahn, von = 'ich') {
  const e = game.queued?.id === id ? game.queued : hit?.id === id && game.schwebt ? hit : null; if (!e?.wartet || !e.shape) return;
  e.wartet = false; e.bahn = Number.isFinite(bahn?.von + bahn?.bis) ? bahn : null; ziele(e, von);
  if (e === hit) launch();
}
function ziele(e, von) {
  const hoch = (e === hit ? hit.high : game.shot.type === 'high'), Z = gelernt(von).ziel;
  e.shape.aim = Z.rate(e.shape, e.bahn);
}
function strike() {
  const q = game.queued, s = game.shot, p = empf(s), drueben = p.nah ? foe : me; game.queued = null;
  hit = { id: q.id, dt: q.dt, shape: q.shape || { type: 'drive', power: 0.45, aim: 0 }, from: ball.position.clone(), T: game.T, high: s.type === 'high', wurf: s.type === 'wurf' ? { ziel: -game.auf.seite, versuch: game.auf.versuch } : null, wer: p, dir: -s.dir,
    volley: Math.abs(drueben.g.position.z) < 6.5, side: p.side, weit: s.weit || 0, win: win(), shot: null, wartet: q.wartet && !!q.shape };
  if (p.act) p.act.done = game.T;
  struck(p);
  game.rally++; game.tried = null;
  regie.rally = game.rally;
  const probe = schlag(); contact(probe);      // Klang und Vibration sofort
  if (hit.wartet) game.schwebt = { T: game.T, von: hit.from.clone(), v: Math.min(26, (Math.abs(hit.from.z) + (probe.c.air ? probe.c.reach : probe.c.land)) / probe.c.t1), hoch: probe.look === 'smash' ? -1 : 1.6 }; else launch();
}
// Der Computer als Partner schlaegt wie ein ordentlicher Freizeitspieler: meist sauber, ab und zu daneben
function partnerSchlag() {
  const patzer = Math.random() < 0.08, weg = foe.g.position.x > 0 ? -1 : 1;
  game.queued = { id: 'auto', dt: patzer ? (Math.random() < 0.5 ? -0.15 : 0.13) : (Math.random() - 0.5) * 0.07, shape: { type: Math.random() < 0.6 ? 'topspin' : 'drive', power: 0.3 + Math.random() * 0.4, aim: weg * Math.random() * 0.8 } };
  strike();
}
// Wie sehr muss sich jemand strecken? Fuer Menschen zaehlt ein festes Lauftempo, damit niemand benachteiligt ist.
const weite = (p, s, look) => { const q = p.g.position; return regie.stretch({ x: q.x, z: -Math.abs(q.z) }, { x: s.end.x, z: -Math.abs(s.end.z) }, s.tHit - game.T, look, p.nah || mensch(p) ? 12.2 : undefined); };
// Ballkontakt: Das Handy klingt und vibriert genau jetzt, der Fernseher klingt leiser mit.
function contact(shot) {
  // Wie gut getroffen? Das entscheidet allein dein Timing, und genau das spuerst du in der Hand.
  const innen = Math.abs(hit.dt) < frei() * hit.win * (nachZeit() ? 0.75 : 0.55), smash = hit.high && shot.err === 0 && shot.power > 0.5;
  const wucht = glut() && !hit.wurf && shot.err === 0 && !['lob', 'stopp'].includes(shot.look), guete = smash || shot.rakete ? 'schmetter' : wucht ? 'power' : hit.wurf && !shot.fault ? 'gut' : shot.err === 0 ? (innen ? 'perfekt' : 'gut') : shot.err < 0.45 ? 'knapp' : shot.err < 1 ? 'schlecht' : 'rahmen';
  hit.wer.still = performance.now() + 240; hit.guete = guete; const m = { type: 'hit', power: shot.raw ?? shot.power, dull: shot.err > 0, ms: Math.round(hit.dt * 1000), perfect: shot.err === 0, smash, guete, kombo: shot.err === 0 ? kombo().n : 0, frueh: hit.dt < 0 };
  if (hit.wer === ich) api.haptik(guete === 'power' ? 'feuer' : guete, Math.max(0.6, m.power)); toPhone(m, hit.wer); sounds.contact({ ...m, ich: hit.wer === ich }, 1);      // Vibration zuerst, sie geht ohne Umweg an iOS
  // Ein sauberer harter Schlag drueckt gleich noch einmal nach
  if (hit.wer.spieler && shot.err === 0 && m.power > 0.6) { const w = hit.wer; setTimeout(() => (w === ich ? api.haptik('nachdruck', m.power) : toPhone({ type: 'nachdruck', kraft: m.power }, w)), 90); }
}
// Kombos: vorne zaehlt die Regie mit, hinten (ein Mensch gegenueber) ein eigener Zaehler. Der Ring speichert Kraft: Jeder gruene Treffer laedt ihn, ein Kombo-Schritt doppelt. Ist er voll, wird der naechste gruene Treffer ein Powerschlag.
const VOLL = 3, komboHinten = new Kombo(), kombo = () => (hit.wer.nah ? regie.kombo : komboHinten), glut = () => (hit.wer.ladung || 0) >= VOLL;
const schlag = () => playerShot({ type: hit.shape.type, power: hit.shape.power, dt: hit.dt, aim: hit.shape.aim, side: hit.side, high: hit.high, volley: hit.volley, fire: glut(), win: hit.win, handgelenk: hit.shape.handgelenk, zeit: nachZeit(), wurf: hit.wurf, kombo: kombo().n });
function launch() {
  if (hit.wartet) { hit.wartet = false; ziele(hit, hit.wer.spieler); } if (game.schwebt) { hit.from = ball.position.clone(); game.schwebt = null; }
  const shape = hit.shape, shot = schlag();
  if (!hit.wer.nah) { shot.x *= -1; shot.side *= -1; }      // gerechnet wird aus Sicht der Figur, hinten ist rechts links
  const warm = game.warm < WARM, wucht = glut() && !hit.wurf && shot.err === 0 && !shot.fault && !['lob', 'stopp'].includes(shot.look);
  hit.wucht = wucht; if (wucht) shot.c = { ...shot.c, t1: shot.c.t1 * 0.86 };
  if (warm && hit.wurf) { shot.err = 0; shot.c.land = Math.min(shot.c.land, 6); }
  if (warm) { shot.fault = null; shot.roller = false; shot.x = clamp(shot.x, -5.2, 5.2); if (!shot.c.air) shot.c.land = Math.min(shot.c.land, 10.5); }
  const { look, power, fault } = shot, off = shot.err > 0, fire = !off && (look === 'smash' || (power > 0.3 && glut()) || power > 0.8);
  let s;
  if (shot.roller) s = makeRoller(hit.from, hit.dir);
  else if (fault === 'netz') s = makeNetted(hit.from, shot.x, hit.dir);
  else {
    // Ziel ist der Aufsprung. Danach fliegt der Ball geradeaus weiter.
    let c = shot.c; const tief = Math.abs(hit.from.z), drueben = nimmt(hit.dir > 0 ? NAH : FERN, shot.x);
    // Ein hoher Notschlag ist fuer den Menschen gegenueber die Einladung zum Schmettern
    const einladung = look === 'rescue' && !fault && !warm && mensch(drueben) && !(hit.dir > 0 && !hit.wer.spieler); if (einladung) { c = { ...FOE.high(0), t1: 1.15 }; shot.x = clamp(shot.x, -2, 2); }
    // Aus der Naehe ist der Ball schneller drueben
    if (look !== 'smash' && !einladung) c.t1 *= clamp((tief + (c.air ? c.reach : c.land)) / 18, c.air ? 0.75 : 0.55, 1.1);
    const k = c.air ? 1 : (tief + c.land) / (tief + c.reach);
    s = makeShot(hit.from, hit.from.x + (shot.x - hit.from.x) / k, hit.dir, einladung ? 'high' : look, c);
    s.curve = c.air || look === 'smash' ? 0 : (look === 'topspin' ? 0.9 : 0.4) * power * Math.sign(hit.from.x - shot.x);
  }
  if (look === 'slice' && !off && !fault && s.t2 > 0) { const weg = (0.8 + 1.3 * power) * (Math.sign(shot.x) || 1); s.end.x += weg; s.v.x = (s.end.x - s.bounce.x) / s.t2; }
  if (!off && !fault && !warm && (look === 'topspin' || look === 'drive')) zieht(s, 0.5 + 0.7 * power);
  s.fault = fault; s.roller = shot.roller; s.power = power; s.winner = false; s.wer = hit.wer; s.aufschlag = !!hit.wurf;
  // Wer drueben nimmt den Ball an?
  // Geht die Kombo weiter?
  const K = kombo(), folge = warm || fault || !hit.wer.spieler ? '' : K.schlag({ x: s.bounce.x, land: Math.abs(s.bounce.z), look, power: shot.raw ?? power, err: shot.err });
  if (hit.dir < 0) { foe = hit.wurf ? game.auf.r : nimmt(FERN, s.end.x); s.wartet = mensch(foe); } else { me = hit.wurf ? game.auf.r : nimmt(NAH, s.end.x); Object.assign(s, { shift0: 0, recover: foe.g.position.x * 0.4 }); }
  const zuMensch = mensch(hit.dir < 0 ? foe : me); if (zuMensch || hit.dir > 0) s.tight = Math.max(0.6, Math.max(0.75, 1 - 0.015 * game.rally) * (1 - 0.06 * Math.min(4, Math.max(0, K.n - 1))));      // Kombos machen es auch einem Menschen gegenueber schwerer
  game.shot = s; hit.shot = shot; if (hit.wer.spieler) { toPhone({ type: 'flug', ziel: Math.round(shape.aim * 100) / 100, folge, kombo: K.n }, hit.wer); if (folge && hit.wer === ich) setTimeout(() => api.haptik('nachdruck', Math.min(1, 0.5 + 0.12 * K.n)), 170); }
  s.heiss = (look === 'smash' || wucht || shot.rakete) && !off && hit.wer.spieler; setTrail(fire ? 'fire' : off ? 'matt' : look, s.heiss ? 2.8 : fire ? 1.5 + power * 0.8 : off ? 0.7 : 0.7 + power * 1.1);
  if (warm && ++game.warm === WARM) { eingespielt = true; remember(); game.warmDone = true; }
  if (hit.dir < 0) {
    
    // Kommt der Gegner hin? Nur das entscheidet ueber deinen Punkt.
    const fp = foe.g.position;
    const lf = lahm(foe, s); s.stretch = shot.roller ? 2 : Math.max(lf, weite(foe, s, look)); s.lahm = lf > 1;
    s.winner = !fault && !warm && regie.focus === 'alles' && s.stretch > 1; if (s.winner) s.wartet = false;
    if (s.winner && look === 'smash') s.v.y = 6.5;       // springt bis ins Publikum
    if (!fault) s.weit = Math.abs(s.end.x - foe.g.position.x); regie.shift({ err: shot.err, power: shot.raw, stretch: s.stretch });
    if (wucht) regie.druck = Math.min(regie.druck + 0.25, regie.gehetzt ? 9 : 1);      // das kostet ihn Kraft
    if (fault || (s.lahm && s.winner)) { if (!(foe.act?.kind === 'dive' && foe.act.done !== null)) foe.act = null; }      // zu spaet: er steht auf und rennt nur noch hinterher
    else if (s.stretch > 0.45) bewege(foe, s.stretch > (ebenGehechtet(foe) ? 0.62 : 0.52) ? hecht(s, foe, s.winner) : aktion(s, foe, Math.max(4, s.weit)));
    else bewege(foe, aktion(s, foe, Math.abs(s.end.x - fp.x)));
  } else {
    const lm = lahm(me, s); s.stretch = shot.roller ? 2 : Math.max(lm, weite(me, s, look)); s.lahm = !fault && !warm && lm > 1; s.ace = !fault && !warm && s.stretch > 1; anlauf(s, s.type);
  }
  if (!fault) { rufe(); if (zuMensch && !s.heiss) spuere(hit.dir < 0 ? foe : me, 'fern', 0.3 + 0.5 * power); }
  if (!warm && hit.wer.spieler) lade(hit.wer, shot, wucht, folge);

  const dive0 = hit.wer.act?.kind === 'dive', clean = shot.err === 0 && power > 0.25, smash = look === 'smash' && power > 0.5;
  if (shot.err === 0 && ringMode && hit.wer.spieler) { cuePop.position.copy(hit.from); cuePop.scale.setScalar(wucht ? 1.15 : 1); cuePop.material.color.copy(wucht ? GOLD : GREEN); cuePop.material.opacity = 1; }
  tempoZeigt(40 + 150 * power + (smash && clean ? 55 * power : 0), off); (hit.dir < 0 ? foe : me).hopp = game.T; ball.scale.setScalar(clean ? 1.5 + 0.5 * power : 1.2);
  if (hit.wer.smear) hit.wer.smear.mat.uniforms.feuer.value = wucht || shot.rakete || smash && clean ? 1 : 0;
  if (hit.wer.smear) hit.wer.smear.mat.uniforms.c.value.set(wucht || shot.rakete ? 0xffb01f : shot.err === 0 ? 0x8dffb4 : 0xf4fbff);
  game.shake = Math.max(game.shake, 0.05 + 0.2 * power * power); game.kick = Math.max(game.kick, 0.6 * power);
  cheer = Math.max(cheer, Math.min(0.5, game.rally * 0.05));
  if (power > 0.55 && !dive0 && !hit.wurf) hit.wer.schwung = { T: game.T, k: wucht || smash ? 1 : (power - 0.4) * 0.8, dreh: wucht && !smash ? hit.wer.side * (hit.wer.nah ? 1 : -1) : 0, dauer: wucht ? 0.55 : 0.42 };
  if (clean) { burst(hit.from, Math.round(3 + 22 * power * power), fire ? 0xffa51f : 0xfff27a); impact(hit.from, 0.15 + 0.75 * power * power, fire ? 0xffa02a : hit.guete === 'perfekt' ? 0x7dffb0 : 0xe8ff7a); }
  // Keine Rufe im Ballwechsel, das Bild soll frei bleiben
  const now = performance.now(), dive = hit.wer.act?.kind === 'dive', front = Math.abs(hit.from.z) < 6.8;
  if (smash && clean) { game.shake = 0.9; game.kick = 1.9; game.freeze = 0.09; speedLines(1); verdunkle(0.62); ruft('SMASH!'); if (!zuMensch) game.slow = 0.35; cheer = 1.2; burst(hit.from, 28, 0xff4a12, 1.6); impact(hit.from, 0.68, 0xff7a1f); }
  else if (shot.rakete) { game.shake = 0.6; game.kick = 1.5; game.freeze = 0.06; speedLines(0.9); verdunkle(0.5); ruft('RAKETE!'); cheer = 1; burst(hit.from, 24, 0xffa51f, 1.4); impact(hit.from, 0.62, 0xffc23a); }
  else if (wucht) { game.shake = 0.65; game.kick = 1.6; game.freeze = 0.09; speedLines(0.95); verdunkle(0.62); ruft('FEUERBALL!'); if (!zuMensch) game.slow = 0.4; cheer = 1; burst(hit.from, 28, 0xffa51f, 1.5); impact(hit.from, 0.68, 0xffc23a); }
  else if (!warm && gerettet(shot)) { game.freeze = 0.045; game.kick = Math.max(game.kick, 0.9); speedLines(0.45); ruft('GERETTET!'); cheer = Math.max(cheer, 0.95); sounds.raunen(); if (hit.wer.spieler) spuere(hit.wer, 'punkt', 0.7, 300, false); }
  else if (hit.wurf && !shot.fault) { game.freeze = 0.03; game.kick = Math.max(game.kick, 0.9); game.shake = Math.max(game.shake, 0.18); speedLines(0.4); }
  else if (fire && clean) { game.freeze = 0.035; game.kick = 1; speedLines(0.6); }
}
// Der Ruf auf der Stadiontafel verschwindet nach kurzer Zeit wieder
function ruft(text) { board(text, true); clearTimeout(ruft.t); ruft.t = setTimeout(() => { if (game.state === 'play') drawScore(); }, 2200); }
function tempoZeigt(kmh, off = false) { $('speed').innerHTML = `${Math.round(kmh)} <small>km/h</small>`; $('speed').classList.add('on'); $('speed').classList.toggle('off', off); clearTimeout(launch.t); launch.t = setTimeout(() => $('speed').classList.remove('on'), 900); }
// Weit gelaufen oder gehechtet und trotzdem im Gruenen getroffen: Das laedt den Kreis doppelt, und das Stadion staunt.
const gerettet = (shot) => !hit.wurf && !hit.high && shot.err === 0 && !shot.fault && hit.weit > 6;
function lade(p, shot, wucht, folge) {
  const war = p.ladung || 0; if (hit.wurf && !shot.rakete) return;
  p.gezuendet = !!wucht; p.ladung = wucht ? 0 : shot.err > 0 || shot.fault ? (setup.staerke === 'locker' && !shot.fault ? Math.max(0, war - 1) : 0) : Math.min(VOLL, war + (folge || gerettet(shot) ? 2 : 1));
  if (p.ladung > war && p.ladung < VOLL) spuere(p, 'bogen', p.ladung / VOLL, 300, false); if (war > 0 && !p.ladung && !wucht) spuere(p, 'leer', 1, 320, false);
  if (p.ladung === VOLL && war < VOLL) { if (p === ich) setTimeout(() => api.haptik('voll'), 260); else toPhone({ type: 'voll' }, p); }
}
// Woran lag es? Kurz und immer nachvollziehbar.

// Alle, die gerade nicht am Ball sind, halten ihre Seite
function decke(s, dt) {
  for (const p of alle) { if (p === me || p === foe) continue; const tiefe = duell() ? 11.4 : p.nah ? regie.myDepth : mensch(p) ? 11.4 : -regie.foeDepth; movePlayer(p, p.heim * HEIM + s.end.x * 0.1, (p.nah ? 1 : -1) * tiefe, 0.9, dt, ZURUECK); }
}
// Ein Mensch ist dran: auf seinen Schwung warten, sonst ist der Punkt weg
function warteAuf(p, s, left) {
  const q = game.queued;
  if (q) {
    // Der Ball ist da, der Schlaeger noch im Schwung: Der Ball bleibt einen Augenblick an den Saiten.
    if (left <= 0 && (q.shape || game.T - q.start > (ZIEHT + 0.06) * game.rate)) strike();
  } else if (left < -(LATE * Math.max(0.8, win()) + autoComp() / 1000) * game.rate) {
    const why = s.ace ? 'Ausgespielt!' : game.tried === 'early' ? 'Zu früh' : game.tried === 'late' ? 'Zu spät' : 'Verpasst';
    s.missT = game.T; p.ladung = 0; if (p.act) p.act.done = game.T;
    toPhone({ type: 'miss', label: why }, p); spuere(p, 'luft', 1, 0, false);
    if (s.aufschlag) endPoint(!p.nah, 'Ass!'); else endPoint(!p.nah, why);
  }
}
function step(dt) {
  game.T += dt;
  const s = game.shot;
  if (s && s.wartet && game.queued && game.T > s.tHit && game.state === 'play') s.halt = Math.min(game.T - s.tHit, (s.halt || 0) + dt * 0.8);
  if (!s) { for (const p of alle) movePlayer(p, ...platz(p), 1, dt); return; }
  if (s.type === 'halten' || (s.type === 'wurf' && !game.schwebt)) {
    for (const p of alle) if (p !== s.wer) movePlayer(p, ...aufPlatz(p), 0.7, dt);
    if (s.type === 'halten') { if (game.state === 'play') warteWurf(s, dt); return; }
    ball.position.copy(ballAt(s, game.T)); const p = s.wer, left = s.tHit - game.T, q = game.queued, inHand = (game.T - s.t0) / s.t1 < HANDZEIT;
    if (inHand) { const g = p.g.position, d = s.dir; s.druck *= Math.exp(-dt * 13); p.dient = { x: (ball.position.x - g.x) * d, y: ball.position.y - lerp(0.085, -0.09, s.druck) - g.y, z: (ball.position.z - g.z) * d, druck: 0, fest: true }; }
    movePlayer(p, p.g.position.x, p.g.position.z, 1, dt);
    if (inHand) { ort.copy(p.palm); ort.y += lerp(0.085, -0.09, s.druck); ball.position.lerp(ort, 1 - clamp(((game.T - s.t0) / s.t1 / HANDZEIT - 0.55) / 0.45, 0, 1) ** 2); }
    if (game.state !== 'play') return;
    if (!mensch(p)) { if (left <= 0) cpuAufschlag(p); return; }
    if (q) { if (left <= 0 && (q.shape || game.T - q.start > (ZIEHT + 0.06) * game.rate)) strike(); } else if (left < -0.42 * game.rate) halte(p, true);
    return;
  }
  ball.position.copy(ballAt(s, game.T)); brand.material.opacity = Math.max(0, brand.material.opacity - dt * 0.22);
  // Gerade getroffen, das Ziel steht erst mit dem Ausschwung fest: Der Ball ist schon unterwegs nach drueben
  if (game.schwebt) {
    const w = game.schwebt, t = game.T - w.T; if (game.state !== 'play') { game.schwebt = null; return; }
    ball.position.copy(w.von); ball.position.z += hit.dir * w.v * t; ball.position.y += w.hoch * t; if (t > 0.13 * game.rate) launch(); return;
  }
  if (!s.bounced && !s.air && game.T - s.t0 > s.t1) {
    s.bounced = true; sounds.bounce(); if (!s.fault && !s.winner) spuere(empf(s), 'aufprall', 0.35 + 0.55 * (s.power ?? 0.3)); if (s.power > 0.6) dust(s.bounce, 6);
  }
  const left = s.tHit - game.T;
  // Fehler: Punkt ist weg, sobald man es sieht
  if (s.fault && game.state === 'play' && (s.bounced || (s.air && left <= 0))) {
    if (s.aufschlag) aufFehler(s); else { mark(s.bounce, 0xff3d3d); if (s.fault === 'netz') { netHit(s.bounce.x); spuere(s.wer, 'netz'); } toPhone({ type: 'miss', label: WHY[s.fault] }, s.wer); endPoint(!s.wer.nah, WHY[s.fault]); }
  }
  if (s.bounced && !s.marked && hit) { s.marked = true; if (!s.fault && !s.air && hit.shot) { mark(s.bounce, 0xffffff, s.power > 0.7); if (s.heiss) einschlag(s); } }
  if (game.warmDone && game.state === 'play' && left <= 0) { game.warmDone = false; game.state = 'pause'; game.next = performance.now() + 4200; game.eroeffnet = false; showCall('Jetzt zählt es!', 3400); return; }
  decke(s, dt);

  if (s.dir > 0) {                             // Ball kommt nach vorne
    // Schlaeger rechts gehalten: Vorhandseite, links: Rueckhand. Die Figur stellt sich um.
    if (!game.queued && !s.locked && left > 0.2) dreheSeite(me);
    if (s.locked) me.side = me.act?.dir || me.side;
    if (s.lahm) movePlayer(me, s.end.x, s.end.z, Math.max(0.05, left), dt, SCHWERE_BEINE);     // rennt bis zuletzt hinterher
    else if (s.ace) movePlayer(me, s.end.x * 0.45, s.end.z, Math.max(0.3, left), dt);     // kommt nicht mehr hin
    else if (s.fault) movePlayer(me, me.g.position.x, me.g.position.z, 1, dt);
    else movePlayer(me, s.end.x - me.side * s.gap, s.end.z + (s.type === 'high' ? 0.5 : 0.75), left - 0.08, dt);
    const h = foe.heim ? foe.heim * HEIM : null;
    movePlayer(foe, regie.foeStays ? s.end.x * 0.35 : h ?? s.recover, regie.foeStays ? -3.9 : foe.spieler ? -11.4 : regie.foeDepth + s.shift0, regie.foeStays ? 0.75 : 0.9, dt, ZURUECK);
    if (game.state === 'play' && !s.fault) { if (!mensch(me) && !s.ace) { if (left <= 0) partnerSchlag(); } else warteAuf(me, s, left); }
    return;
  }
  // Ball fliegt nach hinten
  const drueben = mensch(foe);
  if (drueben && !game.queued && left > 0.2 && dreheSeite(foe)); else if (!(drueben && (left < 0.12 || posen.has(foe.spieler)))) foe.side = s.end.x <= foe.g.position.x ? 1 : -1;
  if (game.state === 'play') {
    const short = s.winner ? 1.9 : 1.1;        // beim Gewinnschlag fehlt ihm ein Stueck
    const goX = s.end.x + foe.side * short, goZ = s.type === 'netzroller' ? -4.2 : s.end.z - 0.6;
    if (s.fault) movePlayer(foe, foe.g.position.x, foe.g.position.z, 1, dt);
    else movePlayer(foe, goX, goZ, Math.max(0.05, left - 0.05), dt);
  } else movePlayer(foe, foe.g.position.x, foe.g.position.z, 1, dt);
  // Vorne getroffen und Druck gemacht: Deine Figur bleibt am Netz. Sonst laeuft sie zurueck.
  const h = hit?.shot, front = hit && hit.from.z < 7.5;
  // Beide gleichzeitig am Netz gibt es nicht: Steht er vorne, bleibst du hinten.
  const stay = !duell() && front && h && !hit.high && foe.g.position.z < -6.5 && !regie.foeStays && (h.look === 'stopp' || (h.err === 0 && h.power > 0.4));
  // Sonst wandert die Figur mit dem Spielstand im Ballwechsel vor und zurueck und deckt die Seite des Balls ab.
  movePlayer(me, me.heim ? me.heim * HEIM : s.end.x * 0.16 + me.g.position.x * 0.2, stay ? 4.3 : duell() ? 11.4 : game.state === 'play' && hit?.high ? 8.6 : regie.myDepth, 0.8, dt, ZURUECK);
  if (game.state !== 'play' || s.fault) return;
  if (drueben && !s.winner) return warteAuf(foe, s, left);
  if (left > 0) return;
  if (foe.act) foe.act.done = game.T;
  struck(foe);
  if (s.winner) {
    endPoint(true, s.aufschlag ? 'Ass!' : s.type === 'smash' ? 'Weggeschmettert!' : s.roller ? 'Netzroller!' : s.lahm ? 'Ausgespielt!' : 'Punkt!');
    return;
  }
  sounds.gegen(0.4);
  if (s.type === 'smash' || game.rally === 7 || game.rally === 11) sounds.raunen();
  let next = game.warm < WARM ? { kind: 'drive', x: game.warm % 2 ? -2.2 : 2.2, fast: 0, tight: 1.4 }      // abwechselnd Vorhand, Rueckhand
    : regie.reply({ look: s.type, stretch: s.stretch || 0, err: hit?.shot?.err || 0, power: hit?.shot?.power, handgelenk: !!hit?.shape?.handgelenk, land: hit?.shot?.c.land,
      foe: foe.g.position, me: me.g.position });
  if (game.warm >= WARM && me.fiel && game.T - me.fiel.T < 2) next = regie.nachsetzen(next, me.fiel.dir, hit?.shot?.err === 0);
  if (game.warm >= WARM && next.kind !== 'high' && !next.ace) next.fehler = regie.patzer(s.stretch || 0);
  foeShoots(next, ball.position.clone());
}

/* ---------- Bild ---------- */
const neueSicht = () => ({ x: 0, y: 8.2, z: 24.2, lx: 0, ly: 0.9, lz: 0, roll: 0, nah: 0, fov: 0 }), sichten = [neueSicht(), neueSicht()], HALB = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), mp = new THREE.Vector3(), ort = new THREE.Vector3(); let menueT = 0, schub = 0;
let last = performance.now();
function frame(now) {
  // Im Menue passiert wenig, dort reichen 30 Bilder/s. Beim Kalibrieren und wenn der Ball hereinfliegt, bleibt es fluessig.
  const gemach = menue.offen && !vorspann && !wahl.flug && $('kalib').hidden; if (gemach && now - last < 26) return;
  if (!gemach) adapt(now - last);
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  // Zeitlupe nur ganz kurz nach einem Gewinnschlag. Beim Schmettern laeuft alles in vollem Tempo.
  const want = game.state === 'pause' && now < game.replay ? 0.25 : 1;
  game.slow = lerp(game.slow, want, 1 - Math.exp(-dt * 14));
  game.rate = game.slow * tempo * (1 + Math.min(0.25, game.rally * 0.025));
  if (game.freeze > 0) { game.freeze -= dt; step(0); } else step(dt * game.rate);
  target.material.opacity = Math.max(0, target.material.opacity - dt * 1.1);
  target.scale.setScalar(lerp(target.scale.x, 1, 0.12));
  game.kick *= 0.9;
  if (game.state === 'pause' && now > game.next) { game.slow = 1; if (game.vorbei) oeffneMenue(game.ergebnis); else serve(); }

  cheer = Math.max(0, cheer - dt * 0.6);
  updateRacket(dt);
  game.shake *= 0.86; if (!menue.offen && camera.view) { camera.clearViewOffset(); schub = 0; }
  const zwei = geteilt(); $('tennis').classList.toggle('geteilt', zwei); camera.aspect = innerWidth / innerHeight / (zwei ? 2 : 1);
  fuehre(sichten[0], NAH, 1, dt); if (zwei) fuehre(sichten[1], FERN, -1, dt); else Object.assign(sichten[1], neueSicht());
  if (menue.offen) {                           // Aufstellung am Netz, von der Seite gesehen
    menueT += dt; const w = Math.sin(menueT * 0.35); const breit = alle.length > 2 ? 1 : 0; camera.position.set(8.6 + 1.6 * breit, 1.95 + 0.12 * w, w * 0.9); camera.lookAt(0, 1.32, 0); camera.fov = 43 + 15 * breit;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(); vorspann?.bild(dt);
    // Links steht die Schrift, deshalb rueckt das Bild mit den Figuren nach rechts
    schub = lerp(schub, vorspann || !$('kalib').hidden ? 0 : 1, 1 - Math.exp(-dt * 5)); camera.setViewOffset(innerWidth, innerHeight, -0.215 * innerWidth * schub, 0, innerWidth, innerHeight);
  } else if (game.feier && !zwei) { feiere(); } else if (game.flug && !zwei) fliege(); else { game.flug = 0; stelle(sichten[0]); }
  const zeig = (menue.offen || alle.length > 2 || zwei) && $('kalib').hidden && !vorspann; for (const p of alle) p.schild.hidden = !(zeig && (menue.offen || (p.spieler && (!zwei || (p.nah ? NAH : FERN).length > 1))));
  schilder(zwei ? NAH : alle, 1, 0, zwei ? 0.5 : 1);
  updateBall(!!game.shot || !!vorspann?.ball, dt, now / 1000); for (const p of alle) updateSmear(p, dt);
  schwitze(dt); zeigeKraft(zwei);
  ball.scale.setScalar(lerp(ball.scale.x, game.shot && (game.shot.type === 'halten' || (game.shot.type === 'wurf' && (game.T - game.shot.t0) / game.shot.t1 < HANDZEIT)) ? 0.7 : 1, 1 - Math.exp(-dt * 14))); updateStage(dt, fuehle(dt)); zeigeSpeicher(zwei); lodert(); updateCue(dt);
  if (menue.offen) knipse(); if (!zwei) return draw(alle);
  // Der Ring gehoert nur in das Bild dessen, der schlagen soll
  const hinten = game.shot && !empf(game.shot).nah, pop = hit && !hit.wer.nah, ringe = [cue, cueFixed, scheibe, flamme, ...boegen], war = ringe.map((m) => m.visible), popt = cuePop.visible; for (const m of ringe) m.visible &&= !hinten; cuePop.visible &&= !pop;
  draw(alle, () => {
    stelle(sichten[1]); schilder(FERN, -1, 0.5, 0.5); ringe.forEach((m, i) => { m.visible = war[i] && !!hinten; }); cuePop.visible = popt && !!pop;
    for (const m of [...ringe, cuePop]) m.quaternion.copy(HALB).multiply(camera.quaternion);
  });
}
// Eine Kamera laeuft hinter ihrer Mannschaft mit, legt sich in die Kurve und rueckt vor dem Schmettern ran.
// um: 1 vorne, -1 hinten. Hinten wird alles um den Netzpfosten gedreht gerechnet, siehe `bewegt` in grafik.js.
// Sie steht weit hinten und zoomt heran: So wirkt der Platz breit und der Gegner gross.
const BLICK = 35;
function fuehre(v, team, um, dt) {
  const s = game.shot, highIn = game.state === 'play' && s && s.dir === um && s.type === 'high', close = highIn ? clamp(1 - (s.tHit - game.T) / 0.35, 0, 1) : 0;
  const c = 1 - Math.exp(-dt * 4.5), e = team.length > 1 ? null : team[0]; mp.set(0, 0, 0); for (const p of team) mp.addScaledVector(p.g.position, um / team.length);
  // Beim eigenen Aufschlag rueckt die Kamera tiefer hinter den Spieler und schaut ins Zielfeld
  const auf = game.state === 'play' && s && s.dir === um && (s.type === 'halten' || s.type === 'wurf') ? 1 : 0; if (auf) mp.copy(s.wer.g.position).multiplyScalar(um).setY(0);
  v.x = lerp(v.x, mp.x * (auf ? 0.95 : 0.7), c); v.z = lerp(v.z, mp.z + 12.6 - close * 1.8 - auf * 4.6, 1 - Math.exp(-dt * (auf ? 3 : 7)));
  v.y = lerp(v.y, 7.1 + mp.z * 0.1 - close * 1.9 - auf * 3.1, c);
  const meer = amStrand() ? 0.75 : 0;      // am Strand schaut sie eine Spur hoeher, damit der Horizont im Bild ist
  v.lx = lerp(v.lx, mp.x * 0.4 + clamp(ball.position.x * um, -7, 7) * 0.12, c);
  const punkt = game.state === 'pause' && game.warm >= WARM && !geteilt();      // nach dem Punkt schaut sie kurz hoch zur Anzeigetafel
  v.ly = lerp(v.ly, highIn ? 1.6 : auf ? -1.35 : punkt ? 3.3 : -0.35 + meer, punkt ? 1 - Math.exp(-dt * 2.6) : c); v.lz = lerp(v.lz, mp.z - 11.6, 1 - Math.exp(-dt * 7));
  v.roll = lerp(v.roll, e ? clamp(-e.vx * um * 0.004, -0.05, 0.05) : 0, c); v.nah = Math.max(close, auf && s.type === 'wurf' ? 0.55 * clamp(1 - (s.tHit - game.T) / s.t1, 0, 1) ** 2 : 0); v.fov = e ? clamp(Math.abs(e.vx) * 0.25, 0, 3) : 0;
}
const drehe = (p, w) => { p.g.rotation.y = w; p.flip = Math.cos(w) < 0 ? -1 : 1; };
// Gewonnen: Die Kamera faehrt vor den Sieger
function feiere() {
  const { p, T } = game.feier, t = (performance.now() - T) / 1000, k = clamp((t - 0.35) / 1.3, 0, 1), e = k * k * (3 - 2 * k), g = p.g.position, w = 0.75 - 0.22 * t;
  stelle(sichten[0]); if (t > 0.5 && t < 3.4) for (const x of [-5.2, -3.1, 3.1, 5.2]) if (Math.random() < 0.75) fontaene(g.x + x, g.z - 4.6);
  mp.set(g.x + Math.sin(w) * 4.6, 1.5, g.z + Math.cos(w) * 4.6); if (p.nah) drehe(p, Math.PI * e);      // vorne dreht er sich dafuer um, dahinter ist das Publikum
  camera.position.lerp(mp, e); ort.set(lerp(sichten[0].lx, g.x, e), lerp(sichten[0].ly, 1.25, e), lerp(sichten[0].lz, g.z, e)); camera.lookAt(ort); camera.fov = lerp(BLICK, 40, e); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
// Zum Anpfiff: von der Tribuene herunter hinter den Spieler
function fliege() {
  const t = (performance.now() - game.flug) / 2500; if (t >= 1 || !$('kalib').hidden) { game.flug = 0; return stelle(sichten[0]); }
  const e = t * t * (3 - 2 * t), v = sichten[0], w = -0.95 + 0.95 * e, r = lerp(17, v.z + 1, e); stelle(v);
  mp.set(Math.sin(w) * r + v.x * e, lerp(8.6, v.y, e) , Math.cos(w) * r - 1 * e); camera.position.copy(mp); ort.set(v.lx * e, lerp(2.6, v.ly, e), lerp(-3, v.lz, e)); camera.lookAt(ort); camera.fov = lerp(58, BLICK, e); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function stelle(v) {
  const j = () => (Math.random() - 0.5) * game.shake;
  camera.position.set(v.x + j(), v.y + j(), v.z); camera.lookAt(v.lx, v.ly, v.lz); camera.rotateZ(v.roll);
  camera.fov = (camera.aspect < 1 ? 52 : BLICK) - 4.3 * game.kick - 3.6 * v.nah + v.fov * 0.7; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
// Namen ueber den Koepfen, von..breit ist der Teil des Bildschirms
function schilder(team, um, von, breit) {
  for (const p of team) { if (p.schild.hidden) continue; ort.copy(p.g.position); ort.x *= um; ort.z *= um; ort.y += 2.12; ort.project(camera); p.schild.style.transform = `translate(${((von + (ort.x + 1) / 2 * breit) * innerWidth).toFixed(1)}px, ${((1 - ort.y) * innerHeight / 2).toFixed(1)}px) translate(-50%, -100%)`; }
}
/* ---------- Menue: links die Schrift (menue.js), rechts stehen die Figuren ---------- */
const ARTEN = { '1-1': [1, 1], '2-2': [2, 2] }, STUFEN = { locker: 'Leicht', normal: 'Mittel', profi: 'Schwer' };
const ORTE = ['stadion', 'strand'], amStrand = () => setup.ort === 'strand';
// Der Klang wechselt mit: `publikum` sagt dem Handy mehrmals pro Sekunde, wo gespielt wird
function zeigeOrt() { setzeOrt(setup.ort); $('tennis').classList.toggle('strand', amStrand()); }
const setup = { ort: 'stadion', art: '1-1', zielen: 'zeit', staerke: 'normal', laenge: 1, plaetze: { n1: null, f0: null, f1: null }, typ: { n1: 'p1', f0: 'r0', f1: 'r1' } }, menue = { offen: false, titel: '' };      // plaetze: Kennung oder null fuer Computer. typ: welcher Computerspieler dort steht (siehe aussehen)
try { const g = JSON.parse(localStorage.getItem('tennis-menue')) || {}; if (ORTE.includes(g.ort)) setup.ort = g.ort; if (ARTEN[g.art]) setup.art = g.art; if (STUFEN[g.staerke]) setup.staerke = g.staerke; if ([1, 2].includes(g.laenge)) setup.laenge = g.laenge; } catch {}
const plaetze = () => { const [n, f] = ARTEN[setup.art]; return [...(n > 1 ? ['n1'] : []), 'f0', ...(f > 1 ? ['f1'] : [])]; };
// Am Netz aufgestellt, solange das Menue offen ist
function platz(p) { const team = p.nah ? NAH : FERN, z = p.nah ? 1 : -1; return menue.offen ? [team.length > 1 ? p.heim * 0.6 : 0, z * (team.length > 1 ? 3 + p.heim : 2.3)] : [p.heim * 2.2, p.nah ? Z_ME : Z_FOE]; }
const gaeste = () => runde().filter((q) => q.id !== 'ich' && !q.weg).map((q) => q.id);
// Freunde bekommen von selbst einen Platz: zuerst als Gegner, dann als Partner. Die Aufstellung bleibt, auch wenn man aus der Pause ins Menue zurueckgeht.
const kennt = (api.tennis ||= { kennt: new Set() }).kennt; if (api.tennis.plaetze) Object.assign(setup, { plaetze: api.tennis.plaetze, typ: api.tennis.typ }); else Object.assign(api.tennis, { plaetze: setup.plaetze, typ: setup.typ });
function fuelle() {
  const da = gaeste(), P = setup.plaetze; for (const k in P) if (!da.includes(P[k]) || !plaetze().includes(k)) P[k] = null;
  for (const id of [...kennt]) if (!da.includes(id)) kennt.delete(id);
  for (const id of da) { if (kennt.has(id) || Object.values(P).includes(id)) { kennt.add(id); continue; } const frei = ['f0', 'n1', 'f1'].find((k) => plaetze().includes(k) && !P[k]); if (frei) { P[frei] = id; kennt.add(id); } }
  // Jeder Computerspieler nur einmal
  const T = setup.typ, weg = new Set(); for (const k of plaetze()) if (!P[k]) { if (weg.has(T[k])) T[k] = (k[0] === 'n' ? ['p1', 'p0', 'r0', 'r1'] : ['r0', 'r1', 'p0', 'p1']).find((q) => !weg.has(q)); weg.add(T[k]); }
}
function zeigeMenue() {
  fuelle(); stufe = setup.staerke; const [n, f] = ARTEN[setup.art], P = setup.plaetze; stelleAuf({ nah: ['ich', P.n1].slice(0, n), fern: [P.f0, P.f1].slice(0, f) });
  const je = {}, T = setup.typ, belegt = new Set(['ich']); for (const [k, p] of sitze()) { const id = k === 'ich' ? k : P[k] ?? T[k], w = p.spieler && wer(p.spieler); belegt.add(id); je[k] = { id, name: w ? w.name : p.rufname, farbe: w?.farbe, bild: gesichter.get(p.bau) || zuletzt.get(id + (w ? '' : stufe)) }; }
  // Auf der Bank sitzt, wer gerade nicht mitspielt
  bank = [...gaeste(), 'r0', 'r1', 'p0', 'p1'].filter((id) => !belegt.has(id)).map((id) => { const w = wer(id), o = aussehen(true, 1, w, stufe, w ? undefined : id); return { id, o, bau: 'bank' + JSON.stringify(o), name: w ? w.name : o.name, farbe: w?.farbe }; }); for (const q of bank) q.bild = gesichter.get(q.bau) || zuletzt.get(q.id + (wer(q.id) ? '' : stufe));
  $('mHinweis').textContent = ''; wahl.zeige({ ort: setup.ort, art: setup.art, staerke: setup.staerke, laenge: setup.laenge, titel: menue.titel, plaetze: je, bank, computer: alle.some((p) => !p.spieler) });
  for (const id of gaeste()) sageRolle(id);
}
function sageRolle(id) { const p = alle.find((q) => q.spieler === id), mit = p && (p.nah ? NAH : FERN).find((q) => q !== p); api.handy({ type: 'rolle', menue: menue.offen, dabei: !!p, nah: !!p?.nah, partner: mit ? mit.name : '' }, id); }
const sitze = () => [['ich', NAH[0]], ['n1', NAH[1]], ['f0', FERN[0]], ['f1', FERN[1]]].filter(([, p]) => p);
// Gesichter fuer die Tafel: von den Figuren selbst fotografiert, jedes nur einmal. Laeuft im Bild kurz vor dem Zeichnen, hoechstens eins pro Bild.
const gesichter = new Map(), zuletzt = new Map(); let bank = [], ruhe = 0;
function knipse() {
  if (!vorspann && ruhe-- > 0) return; const merke = (id, bau, url) => { ruhe = 5; gesichter.set(bau, url); zuletzt.set(id + (wer(id) ? '' : stufe), url); if (gesichter.size > 40) gesichter.delete(gesichter.keys().next().value); wahl.bilder(id, url); };
  const [k, p] = sitze().find(([, q]) => !gesichter.has(q.bau)) || []; if (p) { if (!p.bereit) return void (p.bereit = true); return merke(k === 'ich' ? k : setup.plaetze[k] ?? setup.typ[k], p.bau, portraet(p, p.nah ? 0x2a6fe8 : 0xc22a44)); }      // erst muss sie einmal eine Haltung haben
  // Wer auf der Bank sitzt, steht nicht auf dem Platz: kurz bauen, fotografieren, wieder weg
  const q = bank.find((e) => !gesichter.has(e.bau)); if (!q) return; const f = new Athlete(bewegt, q.o); f.schild = { remove() {} }; f.animate(0.016, { lean: 0, run: 0, kind: null, e: 0, T: 0, ball: new THREE.Vector3(0, 1.6, -8), near: 0 }); const url = portraet(f, 0x5a74b5); wegMit(f); merke(q.id, q.bau, url);
}
const wahl = new Menue({ $, sende: (m) => api.handy(m) });
// Der Ball kommt vom Handy geflogen, beim Aufprall geht es los
let fliegt = false;
function schickeAb(extra) {
  if (!menue.offen || fliegt) return; vorspann?.ende(); fliegt = true;
  wahl.fliege(() => { fliegt = false; api.haptik('schlag', 1); game.shake = Math.max(game.shake, 0.5); starteMatch(extra); if (nachher) { nachher = false; neueRunde(); } });
}
let nachher = false;
function oeffneMenue(titel = '') {
  posen.clear();
  Object.assign(game, { state: 'wait', shot: null, queued: null, vorbei: false, pts: [0, 0], spiele: [0, 0], slow: 1 }); clearTimeout(endPoint.t);
  clearTimeout(grosserStand.a); $('gross').classList.remove('an'); Object.assign(menue, { offen: true, titel }); $('tennis').classList.add('imMenue'); $('menue').hidden = false; $('kalib').hidden = true; tag('Tennis'); board('TENNIS'); zeigeMenue();
  game.feier = null; game.auf = null; stand.versuch = 1; for (const p of alle) { const [x, z] = platz(p); p.g.position.set(x, 0, z); p.act = null; p.laune = null; drehe(p, p.nah ? 0 : Math.PI); }
}
function waehle(m) {
  if (!menue.offen) return; vorspann?.ende(); menue.titel = ''; if (ORTE.includes(m.ort) && m.ort !== setup.ort) { setup.ort = m.ort; zeigeOrt(); }
  if (ARTEN[m.art]) { setup.art = m.art; kennt.clear(); } if (STUFEN[m.staerke]) setup.staerke = m.staerke; if ([1, 2].includes(m.laenge)) setup.laenge = m.laenge;
  // Auf ein Gesicht getippt: Der naechste kommt dran, von der Bank oder ein Freund, der woanders steht
  if (m.weiter && plaetze().includes(m.weiter)) { const P = setup.plaetze, T = setup.typ, k = m.weiter, war = P[k] ?? T[k], auf = new Map(plaetze().map((q) => [P[q] ?? T[q], q])), l = [...gaeste(), 'r0', 'r1', 'p0', 'p1'].filter((id) => id === war || !auf.has(id) || gaeste().includes(id)), id = l[(l.indexOf(war) + 1) % l.length]; if (id !== war) m = { tausch: [k, auf.get(id) || 'b:' + id] }; }
  // Zwei Gesichter tauschen: Plaetze (ich, n1, f0, f1) oder von der Bank (b:Kennung)
  if (m.tausch) {
    const P = setup.plaetze, T = setup.typ, wen = (k) => (k.startsWith('b:') ? k.slice(2) : P[k] ?? T[k]), setz = (k, id) => { if (k.startsWith('b:')) return; if (gaeste().includes(id)) P[k] = id; else { P[k] = null; T[k] = id; } };
    let [a, b] = m.tausch; for (const id of gaeste()) kennt.add(id);
    // Der Gastgeber steht immer links. Zieht man ihn zu den Gegnern, kommt stattdessen der andere Gegner zu ihm: Das ergibt dieselben Teams.
    if (a === 'ich' || b === 'ich') { const k = a === 'ich' ? b : a; if (k[0] !== 'f' || setup.art !== '2-2') return zeigeMenue(); a = 'n1'; b = k === 'f0' ? 'f1' : 'f0'; }
    const x = wen(a), y = wen(b); setz(a, y); setz(b, x);
  }
  try { localStorage.setItem('tennis-menue', JSON.stringify({ ort: setup.ort, art: setup.art, staerke: setup.staerke, laenge: setup.laenge })); } catch {}
  zeigeMenue();
}
function starteMatch(extra = false) {
  if (!menue.offen) return; vorspann?.ende(); menue.offen = false; karte('gegen', 1900, 450); spielpause = null; game.lief = false; game.flug = performance.now(); cheer = 1.1; juble(true, 1.6); juble(false, 1.6); sounds.cheer(1); bereit.clear(); $('menue').hidden = true; $('tennis').classList.remove('imMenue'); level = LEVELS[setup.staerke];
  for (const p of alle) { const [x, z] = platz(p); p.g.position.set(x, 0, z); p.ladung = 0; }
  // Einschlagen nur, wenn das Spiel jemanden noch nicht kennt oder jemand den Knopf dafuer gedrueckt hat (extra)
  game.erster = duell() ? game.erster ^ 1 : 0; game.eroeffnet = false; stand = new Stand({ laenge: setup.laenge, erster: game.erster }); game.feier = null; for (const p of alle) p.laune = null;      // gegen den Computer beginnst immer du, unter Freunden wechselt es
  WARM = duell() ? 14 : 10; game.warm = extra || menschen().some((p) => (p.spieler === 'ich' ? !eingespielt : gelernt(p.spieler).n < 3)) ? 0 : WARM; game.warmDone = false; drawScore(); for (const id of gaeste()) sageRolle(id);
}
// Jemand kommt oder geht. Mitten im Match uebernimmt der Computer den Platz.
function neueRunde() {
  for (const id of [...lernt.keys()]) if (!gaeste().includes(id)) gastFertig(id);
  if (fliegt) return void (nachher = true); if (menue.offen) return zeigeMenue();
  for (const p of alle) { if (p.spieler && !wer(p.spieler)) p.spieler = null; benenne(p); } if (game.shot && game.shot.dir < 0) game.shot.wartet = mensch(foe) && !game.shot.winner; for (const id of gaeste()) sageRolle(id); begin();
}
zeigeOrt(); stelleAuf({ nah: ['ich'], fern: [null] });
warmUp();

/* ---------- Kalibrieren und Anfangen: gemessen wird im Handy, der Fernseher zeigt es gross ---------- */
function showCalibration(k) {
  vorspann?.ende();
  if (game.state !== 'wait') { game.state = 'wait'; game.shot = null; }
  $('kalib').hidden = false; $('menue').hidden = true; tag(`Kalibrieren, ${(k.schritt || 0) + 1} von ${k.schritte || 5}`); $('kTitel').textContent = k.titel; $('kText').textContent = k.text;
  $('kDots').innerHTML = Array.from({ length: k.von }, (_, i) => `<b class="${i < k.punkte ? 'on' : ''}"></b>`).join('');
  $('kBar').firstElementChild.style.width = k.wert * 100 + '%'; $('kHint').textContent = k.hinweis; $('kHint').classList.toggle('nein', !!k.nein);
  if (k.wert) sounds[k.nein ? 'dull' : 'hit'](0.4);
}
const mitApp = new Set(), bereit = new Set(), lernt = new Map();
// Auch Gaeste sehen ihre Kalibrierung gross, jeder auf einer eigenen Karte in seiner Farbe. Laeuft das Match schon, wartet es so lange.
function gastKalib(id, k) {
  const w = wer(id); if (!w) return; const dabei = alle.some((p) => p.spieler === id); bereit.delete(id);
  if (dabei && !menue.offen && game.state !== 'wait') { clearTimeout(endPoint.t); game.state = 'wait'; game.shot = null; game.queued = null; begin(); }
  let e = lernt.get(id); if (!e) { e = document.createElement('div'); e.className = 'lernkarte'; e.innerHTML = '<h3></h3><h2></h2><p></p><div class="punkte"></div><div class="balken"><i></i></div>'; lernt.set(id, e); $('gkalib').append(e); }
  const [name, titel, text, punkte, balken] = e.children; e.style.setProperty('--f', w.farbe); name.textContent = w.name; titel.textContent = k.titel; text.textContent = k.hinweis || k.text; text.classList.toggle('nein', !!k.nein);
  punkte.replaceChildren(...Array.from({ length: k.von }, (_, i) => { const b = document.createElement('b'); b.classList.toggle('on', i < k.punkte); return b; })); balken.firstChild.style.width = k.wert * 100 + '%'; $('tennis').classList.add('gastlernt'); if (k.wert) sounds[k.nein ? 'dull' : 'hit'](0.3);
}
function gastFertig(id) { lernt.get(id)?.remove(); lernt.delete(id); $('tennis').classList.toggle('gastlernt', lernt.size > 0); }
function begin() {
  if (game.state !== 'wait' || menue.offen || !bereit.has('ich')) return;
  const fehlt = menschen().filter((p) => p.spieler !== 'ich' && mensch(p) && mitApp.has(p.spieler) && !bereit.has(p.spieler)).map((p) => p.name);
  if (fehlt.length) { $('kalib').hidden = true; drawScore(); showCall(game.lief ? 'Kurze Pause' : 'Gleich geht’s los', 60000, `${fehlt.join(' und ')} ${fehlt.length > 1 ? 'machen' : 'macht'} sich noch bereit`); return; }
  $('call').classList.remove('on'); $('kalib').hidden = true; drawScore(); tag(game.warm < WARM ? 'Einschlagen' : 'Tennis'); game.state = 'pause';
  // Am Anfang ist Zeit, sich hinzustellen: den ersten Ball schlaegt der Spieler selbst auf
  const erst = !game.lief, warm = game.warm < WARM; game.lief = true; game.next = performance.now() + (erst ? 7500 : 2000); if (!erst) return;
  clearTimeout(grosserStand.a); grosserStand.a = setTimeout(() => { if (game.state === 'pause' && !menue.offen) showCall('Gleich geht’s los', 3600); }, 1300);      // vorher stehen dort noch die Namen
}
if (api.waerme) spare(api.waerme); api.handy({ type: 'da' }); oeffneMenue();
// Bei „Von vorn“ faengt nur die Musik neu an. Wer am Handy schon etwas antippt, ueberspringt den Vorspann.
if (!api.nochmal) {
  $('tennis').classList.add('vorspann'); const huepft = () => { cheer = 1; juble(true, 1.6); juble(false, 1.6); for (const p of alle) p.laune = { art: 'jubel', T: game.T, gross: false, dauer: 1.5 }; };
  vorspann = new Vorspann({ strand: amStrand(), $, sounds, haptik: api.haptik, titel: huepft, ruhig: matchMedia('(prefers-reduced-motion: reduce)').matches, fertig() { if (!vorspann.musik) musikNeu = true; vorspann = null; $('tennis').classList.remove('vorspann'); api.nachrichten?.(); } });
} else musikNeu = true;

export default {
  bild() { frame(performance.now()); }, groesse() { resize(); }, spare, zeiger() {}, tipp() {},
  nachricht(m, von = 'ich') {
    // Im Browser schwingen Gaeste mit dem Finger (gast.js), mit der App wie der Gastgeber (handy.js)
    if (m.type === 'pose') return setPose(m.q, von); if (m.type === 'ready') { bereit.add(von); if (m.frisch) { gelernt(von).ziel.proben = []; gelernt(von).n = 0; if (von === 'ich') { eingespielt = false; remember(); } if (!game.lief) game.warm = 0; } }
    if (von !== 'ich') { if (m.type === 'hallo') { mitApp[m.app ? 'add' : 'delete'](von); sageRolle(von); } if (m.type === 'swing') applySwing(von + m.id, von); if (m.type === 'shape') applyShape(von + m.id, m.shape, von); if (m.type === 'ziel') zielt(von + m.id, m.bahn, von); if (m.type === 'kalib') gastKalib(von, m.k); if (m.type === 'kalibaus') gastFertig(von); if (m.type === 'ready') { gastFertig(von); begin(); } return; }
    if (menue.offen && m.type === 'zug') return vorspann ? undefined : wahl.ziehe(m.k);
    if (m.type === 'fragt') $('mHinweis').textContent = 'Schau kurz auf dein Handy';
    if (m.type === 'wahl') waehle(m); if (m.type === 'los') schickeAb(!!m.einschlagen);
    if (m.type === 'swing') onSwing(m.id); if (m.type === 'shape') onShape(m.id, m.shape); if (m.type === 'ziel') zielt(m.id, m.bahn);
    if (m.type === 'kalib') showCalibration(m.k); if (m.type === 'ready') begin(); if (m.type === 'kalibaus') { $('kalib').hidden = true; $('menue').hidden = !menue.offen; tag('Tennis'); }
  },
  gast(id, m) { if (m.m) this.nachricht(m.m, id); },      // der schnelle Weg ohne Umweg ueber das Handy des Gastgebers
  runde: neueRunde,
  ende() { remember(); clearTimeout(karte.a); clearTimeout(karte.t); clearTimeout(grosserStand.a); clearTimeout(grosserStand.t); clearTimeout(endPoint.f); clearTimeout(showCall.t); clearTimeout(launch.t); clearTimeout(endPoint.t); scene.traverse((o) => { o.geometry?.dispose(); for (const x of [o.material].flat()) { x?.map?.dispose(); x?.dispose?.(); } }); renderer.dispose(); renderer.forceContextLoss(); buehne.innerHTML = ''; },
  _pruef: { get hit() { return hit; }, posen, sichten, camera, game, regie, aiming, get vorspann() { return vorspann; }, endPoint, get me() { return me; }, get foe() { return foe; }, get alle() { return alle; }, setup, menue, wahl, onSwing, onShape, stats, lern, renderer, lead, empf, mensch, get learned() { return jetzt().learned; } },
};
