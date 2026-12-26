// Wertet die Bewegungsdaten des Handys aus.
//
// Gedachter Schlaeger: Du haeltst das Handy unten, die Oberkante ist der
// Schlaegerkopf (Achse y), der Bildschirm ist die Schlagflaeche (Achse z).
//
// Zwei Meldungen pro Schwung:
//   onSwing(id)         sobald der Schlaeger nach vorne losschwingt. Ausholen zaehlt nicht.
//   onShape(id, shape)  gleich nach dem schnellsten Punkt. shape.seit sagt, wie viele ms der her ist:
//                       Das ist der Treffpunkt, an ihm wird das Timing gemessen.
//   onZiel(id, bahn)    ein paar Hundertstel spaeter, wenn der Schwung ausklingt: von wo bis wo er ging.
//                       Daraus wird das Ziel. Der Bogen als Ganzes ist viel ruhiger als ein einzelner Punkt.

// Hier kannst du die Erkennung nachstellen (Winkel in Grad, Tempo in Grad/s).
export const TUNE = {
  topspinAb: 20, rolleAb: 75,        // Kopf steigt mindestens so steil
  lobAb: 58,            // noch steiler: Lob
  sliceAb: -27,         // Kopf faellt mindestens so steil
  seitlich: 0.58,       // Anteil Seitwaertsdrehung, darunter: Schaufeln oder ueber Kopf
  klarSeitlich: 0.7,    // Anteil Seitwaertsdrehung, darueber nie ueber Kopf oder von unten
  sanftBis: 0.3,        // Stopp, wenn die Kraft darunter bleibt
  handgelenk: 0.2,      // Hebel in Metern: bis hier ist es nur das Handgelenk
  messZeit: 420,        // spaetestens dann wird gewertet, auch wenn du noch schneller wirst (ms)
  vorne: 0.3,           // so viel der Bewegung muss zum Fernseher gehen, sonst ist es Ausholen
  gipfel: 0.92,         // faellt das Tempo darunter, war der schnellste Punkt schon da
};

// Was "locker" und "voll" fuer dich heisst. Wird beim Kalibrieren gemessen.
//   tempo, tempoVoll: Drehtempo locker und voll in Grad/s, hebel: Abstand zum Drehpunkt in m, ausholen: Grad
export const STANDARD = { tempo: 550, tempoVoll: 1100, hebel: 0.4, ausholen: 95, sitzend: false };

// Ohne Kalibrieren: mit Mittelwerten losspielen, den Rest lernt treffer() aus den ersten Baellen.
export const neueForm = () => ({ ...STANDARD, schwelle: 240, auto: true, v: STAND });

const STAND = 3;            // aeltere Kalibrierungen wurden anders gemessen und zaehlen nicht mehr
const RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// "Oben" aus Sicht des Handys, aus den Lagewinkeln.
export function upInDevice(beta, gamma) {
  const cb = Math.cos(beta * RAD), sb = Math.sin(beta * RAD);
  return [-cb * Math.sin(gamma * RAD), sb, cb * Math.cos(gamma * RAD)];
}

const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const axisQ = (i, deg) => {
  const q = [0, 0, 0, Math.cos(deg * RAD / 2)]; q[i] = Math.sin(deg * RAD / 2); return q;
};
function rotate(q, v) {
  const r = mul(mul(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]]);
  return [r[0], r[1], r[2]];
}

// Vier Schlaege, jeder mit seinem Muster: von wo der Schlaeger kommt (3), wohin er am schnellsten Punkt
// laeuft (3) und wie sehr er sich dabei zur Seite dreht (1). Richtungen: rechts, nach vorne, hoch.
// Beim Kalibrieren lernt das Handy deine eigenen Muster. Was du ueberspringst, wird hiermit ergaenzt.
const MUSTER = { oben: [0.15, -0.4, 0.9, 0, 0.8, -0.6, 0], unten: [0.1, -0.45, -0.88, 0, 0.93, 0.35, 0], vh: [0.85, -0.5, 0, -0.25, 0.95, 0.1, 1] };
const GEWICHT = [1, 0.5, 1.2, 0.5, 0.3, 0.7, 1];
const spiegel = (m) => m.map((x, i) => (i === 0 || i === 3 || i === 6 ? -x : x));
export function ergaenze(m, lefty = false) {
  m ||= {};
  const vh = m.vh || (m.rh ? spiegel(m.rh) : lefty ? spiegel(MUSTER.vh) : MUSTER.vh);
  return { vh, rh: m.rh || spiegel(vh), oben: m.oben || MUSTER.oben, unten: m.unten || MUSTER.unten };
}
const abstand = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + GEWICHT[i] * (x - b[i]) ** 2, 0));

// Der schnellste Punkt liegt zwischen zwei Messungen, und die zittern. Deshalb: Bogen durch alle Werte
// rund um die Spitze legen und dessen Scheitel nehmen (ms neben t0).
function gipfel(L, t0) {
  if (L.length < 4) return 0;
  const n = L.length, m = L.reduce((a, e) => a + e.t - t0, 0) / n, f = [0, 0, 0, 0, 0], y = [0, 0, 0];      // Summen ueber u^0..u^4, um den Mittelwert verschoben
  for (const e of L) { const u = e.t - t0 - m; let k = 1; for (let i = 0; i < 5; i++) { f[i] += k; if (i < 3) y[i] += k * e.v; k *= u; } }
  const [a, b, c, d, g] = f, det = a * (c * g - d * d) - b * (b * g - c * d) + c * (b * d - c * c); if (Math.abs(det) < 1e-6) return 0;
  const lin = (a * (y[1] * g - d * y[2]) - y[0] * (b * g - c * d) + c * (b * y[2] - c * y[1])) / det, quad = (a * (c * y[2] - d * y[1]) - b * (b * y[2] - c * y[1]) + y[0] * (b * d - c * c)) / det;
  return quad < 0 ? clamp(m - lin / (2 * quad), -25, 25) : 0;
}

export class Racket {
  constructor({ onSwing, onShape, onZiel }) {
    this.onSwing = onSwing; this.onShape = onShape; this.onZiel = onZiel;
    this.threshold = 320;     // ab diesem Tempo ist es ein Schwung
    this.lefty = false;
    this.up = [0, 1, 0];
    this.q = [0, 0, 0, 1];
    this.yaw = 0;
    this.form = { ...STANDARD }; this.log = [];
    this.active = false; this.last = -1e9; this.zuletzt = null; this.offen = false; this.id = Math.floor(Math.random() * 1e6) * 1000;
  }

  // Lage des Handys (deviceorientation)
  orient(alpha, beta, gamma) {
    this.up = upInDevice(beta, gamma);
    this.q = mul(mul(axisQ(2, alpha), axisQ(0, beta)), axisQ(1, gamma));
  }

  // Lage des Handys aus der App: seine drei Achsen, gesehen vom Raum (z ist oben)
  achsen(x, y, z) {
    const t = x[0] + y[1] + z[2]; let q;
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
    else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
    else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
    else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
    this.q = q; this.up = [x[2], y[2], z[2]];
  }

  // Aufrufen, waehrend das Handy auf den Fernseher zeigt.
  align() {
    let d = rotate(this.q, [0, 1, 0]);
    if (Math.hypot(d[0], d[1]) < 0.4) d = rotate(this.q, [0, 0, -1]);
    this.yaw = Math.atan2(-d[0], d[1]) / RAD;
  }

  use(form) {
    this.form = { ...STANDARD, ...form }; const f = this.form;
    if (form.voll && !form.tempoVoll) f.tempoVoll = Math.max(1.4 * f.tempo, form.voll / (f.hebel + 0.08) / RAD);      // Kalibrierung von frueher
     if (form.schwelle) this.threshold = form.schwelle;
  }
  // Im Spiel schwingt man anders als beim Kalibrieren, meist schneller. Aus den ersten Treffern wird nachgestellt,
  // was bei dir locker und voll ist. Danach steht es fest.
  treffer(s) {
    const f = this.form; if (!f.v || s.speed < this.threshold) return; const L = (f.gespielt ||= []); if (L.length >= 24) return;
    L.push(Math.round(s.speed / (f.je?.[s.art]?.mass ?? 1))); if (f.auto) return this.lerne(s, L);
    if (L.length < 6 || L.length % 3) return;
    const a = [...L].sort((x, y) => x - y), oben = a[Math.floor(a.length * 0.85)], unten = a[Math.floor(a.length * 0.2)];
    f.kalib ||= [f.tempo, f.tempoVoll]; f.tempoVoll = clamp(oben, 0.8 * f.kalib[1], 1700); f.tempo = clamp((f.kalib[0] + unten) / 2, 0.35 * f.tempoVoll, 0.6 * f.tempoVoll);
    try { localStorage.setItem('schwungform', JSON.stringify(f)); } catch {}
  }

  // Nie kalibriert: Schon ab dem dritten Treffer zaehlt nur noch, wie diese Person wirklich schwingt, auch sanft oder im Sitzen.
  lerne(s, L) {
    const f = this.form, mid = (a, k) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * k)];
    (f.arm ||= []).push(s.hebel / 100);
    // Eigene Muster, aber nur aus Schwuengen, die klar von der Seite kommen
    if ((s.art === 'vh' || s.art === 'rh') && Math.abs(s.bild[6]) >= TUNE.klarSeitlich) {
      const m = ergaenze(f.muster, this.lefty)[s.art], z = ((f.zahl ||= {})[s.art] = (f.zahl[s.art] || 0) + 1);
      f.muster = { ...f.muster, [s.art]: m.map((x, i) => x + (s.bild[i] - x) / (z + 1)) };
    }
    if (L.length >= 3) {
      f.tempoVoll = clamp(mid(L, 0.85) * 1.1, 450, 1700); f.tempo = clamp(mid(L, 0.2), 0.35 * f.tempoVoll, 0.6 * f.tempoVoll);
      f.hebel = clamp(mid(f.arm, 0.5), 0.24, 0.6); this.threshold = f.schwelle = Math.round(clamp(f.tempo * 0.5, 180, 300));
    }
    try { localStorage.setItem('schwungform', JSON.stringify(f)); } catch {}
  }

  // Lage fuer das Spielbild: x rechts, y oben, -z zum Fernseher.
  // voraus: so viele Sekunden weitergedreht. Das gleicht aus, was die Uebertragung kostet.
  pose(voraus = 0) {
    let q = this.q; const w = this.log.at(-1)?.w;
    if (voraus && w) { const n = Math.hypot(...w), a = Math.min(n * voraus, 0.6) / 2, k = n > 0.01 ? Math.sin(a) / n : 0; q = mul(q, [w[0] * k, w[1] * k, w[2] * k, Math.cos(a)]); }
    return mul(mul(axisQ(0, -90), axisQ(2, -this.yaw)), q);
  }

  // Hebel: Wie weit ist das Handy vom Drehpunkt weg? Bei einer Drehung um einen festen
  // Punkt gilt Beschleunigung = Hebel mal (Drehtempo hoch 2, dazu die Aenderung davon).
  // Aus dem Handgelenk sind das rund 0,1 bis 0,15 m, aus der Schulter 0,5 bis 0,7 m.
  // Sehr harte Momente uebersteuern den Sensor und werden deshalb ausgelassen.
  lever(t) {
    const list = [];
    for (let i = 1; i < this.log.length; i++) {
      const p = this.log[i - 1], q = this.log[i], dt = (q.t - p.t) / 1000;
      if (q.t < t - 650 || q.a === null || dt <= 0 || dt > 0.05) continue;
      const w2 = q.w[0] ** 2 + q.w[2] ** 2, al = Math.hypot(q.w[0] - p.w[0], q.w[2] - p.w[2]) / dt, k = Math.hypot(w2, al * 0.8);
      if (w2 < 6 || q.a > 62) continue;
      list.push([Math.min(1, q.a / k), k]);
    }
    if (list.length < 3) return null;
    list.sort((a, b) => a[0] - b[0]);
    let half = list.reduce((s, e) => s + e[1], 0) / 2;
    for (const [r, k] of list) { half -= k; if (half <= 0) return r; }
    return list.at(-1)[0];
  }
  // Ausholen: Wie weit war der Schlaeger vor dem Schwung weg, bzw. wie weit steht er hinten?
  windup(t) {
    const dot = (a, b) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) / RAD, h = this.startHead;
    let far = dot(h, [-Math.sin(this.yaw * RAD), Math.cos(this.yaw * RAD), 0]);
    for (const e of this.log) if (e.t > t - 950 && e.t < this.last) far = Math.max(far, dot(h, e.h));
    return far;
  }

  // Seitlicher Winkel des Schlaegers zu jedem Zeitpunkt, 0 = zum Fernseher, rechts positiv. Ohne Sprung bei 180 Grad.
  azimut() {
    let alt = null; return this.log.map((e) => { let a = Math.atan2(e.h[0], e.h[1]) / RAD + this.yaw; if (alt !== null) a = alt + ((((a - alt) % 360) + 540) % 360) - 180; alt = a; return a; });
  }
  // Der Bogen: vom Umkehrpunkt hinten bis jetzt
  bogen() {
    const A = this.azimut(), n = this.log.findIndex((e) => e.t === this.tPeak), s = Math.sign(this.dreh) || 1; let j = n;
    while (j > 0 && (A[j - 1] - A[j]) * s > -0.05) j--;      // Drehung nach links (positiv) heisst: der Winkel nimmt ab
    const um = Math.round(((A[j] + A.at(-1)) / 2) / 360) * 360; return { von: A[j] - um, bis: A.at(-1) - um, weit: Math.abs(A.at(-1) - A[j]) };
  }
  melde() { this.offen = false; const b = this.bogen(); this.onZiel?.(this.id, { von: Math.round(b.von), bis: Math.round(b.bis) }); }

  // Drehgeschwindigkeit um x, y, z in Grad/s, t in ms, a: Beschleunigung ohne Schwerkraft in m/s2
  sample(x, y, z, t, a = null) {
    // Drehung um die eigene Laengsachse (y) bewegt den Schlaegerkopf nicht.
    const v = Math.hypot(x, z), dt = Math.min(0.05, Math.max(0.001, (t - (this.t ?? t - 16)) / 1000)), kopf = rotate(this.q, [0, 1, 0]);
    this.t = t;
    // Geschwindigkeit des Schlaegerkopfs = Drehung x Kopfachse, gesehen vom Fernseher: rechts, nach vorne, hoch
    const w = rotate(this.q, [-z, 0, x]), c = Math.cos(this.yaw * RAD), k = Math.sin(this.yaw * RAD), g = [w[0] * c + w[1] * k, w[1] * c - w[0] * k, w[2]];
    this.log.push({ t, w: [x * RAD, y * RAD, z * RAD], a, h: kopf, v, g, dreh: x * this.up[0] + z * this.up[2] }); if (this.log.length > 170) this.log.shift();
    if (this.offen && (v < this.peak * 0.5 || t - this.tPeak > 95 || (x * this.axis[0] + z * this.axis[1]) < 0)) this.melde();

    if (this.active) {
      const um = x * this.axis[0] + z * this.axis[1] < 0;      // Drehung kehrt sich um
      if (v < this.threshold * 0.5 || (this.shaped && um && v > this.threshold)) { if (!this.shaped) this.fertig(); this.active = false; }
      else if (!this.shaped && um && v > this.threshold && t - this.last > 60 && this.peak > v) this.fertig();
    }
    if (!this.active) {
      // Nur was nach vorne geht, ist ein Schlag. Beim Ausholen laeuft der Kopf zur Seite und nach hinten.
      if (v <= this.threshold || g[1] < TUNE.vorne * v || t - this.last < 120) return;
      // Nach dem Durchziehen kommt der Arm zurueck: langsamer und andersherum. Das ist kein neuer Schlag.
      const z0 = this.zuletzt;
      if (z0 && t - z0.t < 900 && v < z0.v * 0.6 && g[0] * z0.g[0] + g[1] * z0.g[1] < 0.2 * v * z0.v) return;
      if (this.offen) this.melde();
      this.active = true; this.shaped = false; this.last = t; this.id++; this.peak = 0; this.axis = [x, z];
      this.startHead = kopf; this.headUp = kopf[2];      // 1: zeigt nach oben, -1: nach unten
      this.onSwing(this.id);
    }
    if (this.shaped) return;
    if (v > this.peak) { this.peak = v; this.tPeak = t; }
    // Der schnellste Punkt ist vorbei. Ein schwacher erster Anlauf muss dafuer deutlicher abfallen als ein richtiger Schwung.
    const richtig = this.peak > (this.form.tempo || 450) * 0.7;
    if ((t - this.tPeak >= 15 && v < this.peak * (richtig ? TUNE.gipfel : 0.75)) || t - this.last >= TUNE.messZeit) this.fertig();
  }
  fertig() {
    this.shaped = true; const s = this.classify();
    this.zuletzt = { t: this.tPeak, v: this.peak, g: s.lauf }; delete s.lauf; this.onShape(this.id, s); this.offen = true;
  }

  classify() {
    // Gewertet wird rund um den schnellsten Punkt, dort, wo der Schlaeger den Ball trifft.
    // Das ist immer dasselbe Stueck der Bahn, egal ob du langsam oder schnell schwingst.
    const lauf = [0, 0, 0]; let turn = 0, total = 0;
    const L = this.log.filter((e) => e.t >= this.last), mitte = this.tPeak + gipfel(L.filter((e) => e.v > this.peak * 0.86 && Math.abs(e.t - this.tPeak) < 70), this.tPeak);
    // Gleich weit davor und danach mitteln, sonst zieht das laengere Stueck die Richtung zu sich
    const breit = Math.max(12, Math.min(this.t - mitte, 40)); let S = 0, M = 0;
    for (const e of L) { const k = Math.max(0, 1 - Math.abs(e.t - mitte) / (breit + 10)); if (!k) continue; S += k; M += k * (e.t - mitte); for (let i = 0; i < 3; i++) lauf[i] += k * e.g[i] / e.v; turn += k * e.dreh / e.v; total += k; }
    if (S) for (let i = 0; i < 3; i++) lauf[i] = lauf[i] / S * this.peak;
    this.rest = S ? M / S : 0;
    const f = this.form, dreh = turn / Math.max(0.01, total), n = Math.hypot(...lauf) || 1, h = this.startHead, c = Math.cos(this.yaw * RAD), k = Math.sin(this.yaw * RAD);
    const angle = Math.atan2(lauf[2], Math.hypot(lauf[0], lauf[1])) / RAD;
    // Welcher Schlag ist es? Der, dessen Muster am naechsten liegt.
    const bild = [h[0] * c + h[1] * k, h[1] * c - h[0] * k, h[2], lauf[0] / n, lauf[1] / n, lauf[2] / n, dreh], muster = ergaenze(f.muster, this.lefty);
    // Dreht sich die Hand klar zur Seite, ist es Vorhand oder Rueckhand, auch wenn sie dabei etwas nach unten zieht.
    const art = Object.keys(muster).filter((a) => Math.abs(dreh) < TUNE.klarSeitlich || a === 'vh' || a === 'rh').sort((a, b) => abstand(bild, muster[a]) - abstand(bild, muster[b]))[0], seite = art === 'vh' || art === 'rh', eigen = f.je?.[art];
    let heading = Math.atan2(lauf[0], lauf[1]) / RAD + (seite ? Math.sign(turn) * this.rest / 1000 * this.peak : 0);
    if (!seite && f.muster?.[art]) heading -= Math.atan2(muster[art][3], muster[art][4]) / RAD;      // gerade ist, was bei dir gerade ist
    // Kraft: Wie schnell drehst du, verglichen mit deinem lockeren und deinem vollen Schwung? Das ist messbar gleichmaessig.
    // Nur aus dem Handgelenk zaehlt wenig: kurzer Hebel UND kurzer Bogen. Wer weit durchzieht, nimmt den Arm, auch wenn
    // der Ellbogen dabei gebeugt ist und der gemessene Hebel deshalb klein ausfaellt.
    this.dreh = turn; const hebel = eigen?.hebel ?? f.hebel, r = this.lever(this.t) ?? hebel, back = this.windup(this.t), weit = seite ? this.bogen().weit : 0;
    const hand = this.peak * RAD * (r + 0.08), unten = Math.min(f.sitzend ? 0.08 : TUNE.handgelenk, hebel * 0.5);
    const v = this.peak / (eigen?.mass ?? 1), w = f.tempo, voll = f.tempoVoll;
    const tempo = v <= w ? 0.4 * clamp((v - 0.45 * w) / (0.55 * w), 0, 1) : v <= voll ? 0.4 + 0.45 * (v - w) / (voll - w) : 0.85 + 0.15 * clamp((v - voll) / (0.2 * voll), 0, 1);
    const arm = Math.max(clamp((r - unten) / Math.max(0.08, 0.8 * hebel - unten), 0, 1), clamp((Math.max(weit, back) - (f.sitzend ? 35 : 60)) / 40, 0, 1));
    const power = clamp(tempo * (0.3 + 0.7 * arm), 0.03, 1), soft = power < TUNE.sanftBis;
    // Handgelenk: im Schlag ueber den Ball eingedreht (Topspin) oder aufgedreht wie beim Schaufeln (Unterschnitt).
    // Ohne Absicht dreht es sich um hoechstens 60 Grad mit.
    let rolle = 0; for (let i = 1; i < this.log.length; i++) { const e = this.log[i]; if (e.t >= mitte - 120 && e.t <= mitte + 50) rolle -= e.w[1] / RAD * (e.t - this.log[i - 1].t) / 1000; } rolle *= Math.sign(turn) || 1;
    // Drall: deutlich von unten nach oben oder deutlich von oben nach unten durchgezogen
    let type = 'drive';
    if (art === 'oben') type = 'smash';
    else if (art === 'unten' || angle > TUNE.lobAb) type = 'lob';
    else if (rolle > TUNE.rolleAb) type = 'topspin';
    else if (rolle < -TUNE.rolleAb) type = soft ? 'stopp' : 'slice';
    else if (angle > TUNE.topspinAb) type = 'topspin';
    else if (angle < TUNE.sliceAb) type = soft ? 'stopp' : 'slice';
    return {
      type, art, ccw: seite ? turn > 0 : null, heading: Math.round(heading * 10) / 10, bild: bild.map((x) => Math.round(x * 100) / 100),
      angle: Math.round(angle), rolle: Math.round(rolle), speed: Math.round(this.peak), seit: Math.round(this.t - mitte), lauf,
      power, handgelenk: arm < 0.25, bogen: Math.round(weit), hebel: Math.round(r * 100), ausholen: Math.round(back), hand,
    };
  }
}

// Muss aus einem Tipp heraus aufgerufen werden, sonst fragt iOS nicht.
export async function startMotion(racket, onPose) {
  const DM = window.DeviceMotionEvent, DO = window.DeviceOrientationEvent;
  if (!DM || !DO) throw new Error('Dieses Gerät liefert keine Bewegungsdaten.');
  const asks = [DM, DO].filter((E) => typeof E.requestPermission === 'function')
    .map((E) => E.requestPermission());
  if ((await Promise.all(asks)).some((a) => a !== 'granted')) {
    throw new Error('Bewegungssensoren wurden nicht erlaubt.');
  }
  return new Promise((resolve, reject) => {
    let motion = false, pose = false;
    const check = () => { if (motion && pose) resolve(); };
    window.addEventListener('deviceorientation', (e) => {
      if (e.beta === null) return;
      racket.orient(e.alpha || 0, e.beta, e.gamma);
      pose = true; check();
      onPose?.(racket.pose());
    });
    window.addEventListener('devicemotion', (e) => {
      const r = e.rotationRate;
      if (!r || r.alpha === null) return;
      motion = true; check();
      const a = e.acceleration;
      racket.sample(r.alpha, r.beta, r.gamma, performance.now(), a && a.x !== null ? Math.hypot(a.x, a.y, a.z) : null);
    });
    setTimeout(() => reject(new Error('Es kommen keine Bewegungsdaten an.')), 2000);
  });
}

// Kalibrieren: Das Handy lernt deinen Bewegungsraum. Erst die Vorhand, locker und voll, daraus kommt deine Kraft.
// Dann Rueckhand, ueber Kopf und von unten, daraus kommen die Muster. Alles nach der Vorhand laesst sich ueberspringen.
const SCHRITTE = [
  { art: 'vh', von: 3, titel: 'Vorhand, locker', text: 'Weit ausholen, ganzer Arm, ruhiges Tempo.' },
  { art: 'vh', von: 3, titel: 'Vorhand, volle Kraft', text: 'Genauso weit, aber so hart, wie du im Spiel schlagen willst.' },
  { art: 'rh', von: 2, titel: 'Rückhand', text: 'Jetzt von der anderen Seite, quer vor dem Körper ausholen.' },
  { art: 'oben', von: 2, titel: 'Über Kopf', text: 'Handy hinter den Kopf, dann von oben nach vorne durchziehen.' },
  { art: 'unten', von: 2, titel: 'Von unten', text: 'Arm nach hinten unten hängen lassen, dann nach vorne hochschaufeln.' },
];
export class Calibration {
  // show(stand): { schritt, schritte, titel, text, punkte, von, wert, hinweis, frei }, done(form)
  constructor(racket, show, done) { racket.form = { ...racket.form, fest: false, je: null, muster: null }; Object.assign(this, { racket, show, done, step: 0, got: SCHRITTE.map(() => []), best: null, no: 0 }); this.draw(); }
  neu() { clearTimeout(this.timer); this.best = null; this.step = 0; this.got = SCHRITTE.map(() => []); this.draw(); }
  weiter() { if (this.step < 2) return; clearTimeout(this.timer); this.best = null; this.got[this.step] = []; this.step++; this.step < SCHRITTE.length ? this.draw() : this.finish(); }
  add(shape) {                                   // jeder erkannte Schwung, auch ein Zurueckschwingen
    if (this.step >= SCHRITTE.length) return;
    if (!this.best || shape.speed > this.best.speed) this.best = shape;
    clearTimeout(this.timer); this.timer = setTimeout(() => this.take(), 600);
  }
  // Passt der Schwung zu dem, was gerade gefragt ist?
  falsch(s) {
    const { art } = SCHRITTE[this.step], sitzt = this.racket.form.sitzend, hoch = s.bild[2], quer = s.bild[6], vh = this.got[0][0];
    if (this.step < 2) {
      if (s.handgelenk) { this.no++; return 'Das war nur das Handgelenk. Schwing aus der Schulter.'; }
      if (s.ausholen < (sitzt ? 25 : 55)) return 'Hol weiter aus, bevor du durchziehst.';
      if (Math.abs(quer) < 0.45) return 'Schwing von der Seite, nicht von oben.';
      return vh && vh.bild[6] * quer < 0 ? 'Bitte immer dieselbe Seite.' : '';
    }
    if (art === 'rh') return Math.abs(quer) < 0.45 ? 'Schwing von der Seite.' : vh.bild[6] * quer > 0 ? 'Das war noch die Vorhand. Hol auf der anderen Seite aus.' : '';
    if (art === 'oben') return hoch < 0.3 ? 'Heb das Handy höher, bis über den Kopf.' : '';
    return hoch > -0.25 ? 'Lass den Arm beim Ausholen weiter nach unten hängen.' : '';
  }
  take() {
    const s = this.best; this.best = null; if (!s) return;
    const wert = clamp(s.speed / 1500, 0.05, 1), nein = this.falsch(s); if (nein) return this.draw(wert, nein, true);
    const L = this.got[this.step]; L.push(s);
    if (L.length >= SCHRITTE[this.step].von) this.step++;
    if (this.step >= SCHRITTE.length) return this.finish();
    this.draw(wert, L.length >= SCHRITTE[this.step].von && !this.got[this.step].length ? '' : 'Gut, genau so.');
  }
  draw(wert = 0, hinweis = '', nein = false) {
    const s = SCHRITTE[this.step];
    this.show({ schritt: this.step, schritte: SCHRITTE.length, titel: s.titel, text: s.text, punkte: this.got[this.step].length, von: s.von, wert, hinweis, nein, no: this.no, frei: this.step > 1 });
  }
  finish() {
    const mid = (a, k) => a.map((e) => e[k]).sort((x, y) => x - y)[a.length >> 1], [w, v, rh, oben, unten] = this.got, vh = [...w, ...v];
    const tempo = mid(w, 'speed'), f = { ...this.racket.form, tempo, tempoVoll: Math.max(mid(v, 'speed'), tempo * 1.4), hebel: clamp(mid(vh, 'hebel') / 100, 0.12, 0.85), ausholen: clamp(mid(vh, 'ausholen'), 50, 170), gespielt: [], kalib: null, auto: false };
    delete f.voll; delete f.weich; f.schwelle = Math.round(clamp(tempo * 0.42, 180, 300)); f.fest = true; f.v = STAND;
    // Muster: Mittel aus deinen Schwuengen. mass: So viel langsamer oder schneller ist diese Schlagart bei dir von Natur aus.
    f.muster = {}; f.je = {}; const normal = (tempo + f.tempoVoll) / 2;
    for (const [art, L] of Object.entries({ vh, rh, oben, unten })) {
      if (!L.length) continue; f.muster[art] = L[0].bild.map((_, i) => L.reduce((a, e) => a + e.bild[i], 0) / L.length);
      f.je[art] = { hebel: clamp(mid(L, 'hebel') / 100, 0.12, 0.85), ausholen: clamp(mid(L, 'ausholen'), 45, 170), steil: mid(L, 'angle'), mass: art === 'vh' ? 1 : clamp(mid(L, 'speed') / normal, 0.6, 1.2) };
    }
    // Deine normale Schlagrichtung je Seite, ohne Rueckhand gespiegelt. vh/rh meint hier die Drehrichtung.
    const m = (L) => clamp(mid(L, 'heading'), -75, 75), a = m(vh), b = rh.length ? m(rh) : -a, links = vh[0].ccw === false; f.mitte = links ? { vh: b, rh: a } : { vh: a, rh: b };
    this.racket.use(f); try { localStorage.setItem('schwungform', JSON.stringify(f)); } catch {}
    this.done(f);
  }
  static saved() { try { const f = JSON.parse(localStorage.getItem('schwungform')); return f && f.tempo > 0 && f.v === STAND ? f : null; } catch { return null; } }
}

// Kurze Geraeusche, direkt auf dem Geraet erzeugt.
const MEER = 24;      // so lang ist die Schleife von audio/meer.m4a in s, dazu 0,2 s Vorlauf davor und danach
export class Sounds {
  start() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    // Wie eine Musik-App behandeln: klingt dann auch bei Stummschalter (neuere iPhones).
    try { navigator.audioSession.type = 'playback'; } catch {}
    this.laden();
  }

  // Alles laeuft ueber einen gemeinsamen Ausgang: ein Begrenzer faengt nur Spitzen ab (staerker eingestellt macht er aus jedem Schlag einen Klick), dazu ein kurzer Hall wie in einer Arena
  get aus() {
    const c = this.ctx; if (this.wege?.c === c) return this.wege;
    const ziel = c.createDynamicsCompressor(); ziel.threshold.value = -3; ziel.knee.value = 3; ziel.ratio.value = 14; ziel.attack.value = 0.003; ziel.release.value = 0.06; ziel.connect(c.destination); const vor = c.createGain(); vor.gain.value = 1; vor.connect(ziel); const leute = c.createGain(); leute.connect(vor);
    const n = Math.ceil(c.sampleRate * 0.55), buf = c.createBuffer(2, n, c.sampleRate), hall = c.createConvolver(), tief = c.createBiquadFilter(), raum = c.createGain();
    for (let k = 0; k < 2; k++) { const x = buf.getChannelData(k); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 7) * (i < c.sampleRate * 0.012 ? 0 : 1); }
    hall.buffer = buf; tief.type = 'lowpass'; tief.frequency.value = 3400; raum.gain.value = 0.4; raum.connect(hall).connect(tief).connect(vor);
    return (this.wege = { c, ziel: vor, raum, leute });
  }
  // Huellkurve und Ausgang fuer einen Klang, hall 0..1
  huelle(dur, vol, hall, ab = 0) {
    const c = this.ctx, t = c.currentTime + ab, g = c.createGain(), { ziel, raum } = this.aus; g.gain.setValueAtTime(Math.max(vol, 0.0011), t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); g.connect(ziel);
    if (hall) { const h = c.createGain(); h.gain.value = hall; g.connect(h).connect(raum); } return g;
  }
  noise(dur, freq, q, vol, type = 'bandpass', hall = 0, bis = 0) {
    const c = this.ctx; if (!c) return;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(), f = c.createBiquadFilter(); src.buffer = buf; f.type = type; f.frequency.setValueAtTime(freq, c.currentTime); if (bis) f.frequency.exponentialRampToValueAtTime(bis, c.currentTime + dur); f.Q.value = q;
    src.connect(f).connect(this.huelle(dur, vol, hall)); src.start();
  }
  tone(from, to, dur, vol, type = 'sine', hall = 0, ab = 0) {
    const c = this.ctx; if (!c) return; const o = c.createOscillator(), t = c.currentTime + ab; o.type = type;
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); o.connect(this.huelle(dur, vol, hall, ab)); o.start(t); o.stop(t + dur);
  }

  // Echte Aufnahmen, zugeschnitten in quellen/tennis/audio (Herkunft: dort in HERKUNFT.md). toene.js legt sie als Text ab.
  async laden() {
    if (this.puffer || !this.ctx) return; this.puffer = {}; const c = this.ctx;
    for (const [n, b] of Object.entries(window.TENNISTOENE || {})) { const z = atob(b), a = new Uint8Array(z.length); for (let i = 0; i < z.length; i++) a[i] = z.charCodeAt(i); try { this.puffer[n] = await c.decodeAudioData(a.buffer); } catch {} }
  }
  // Spielt eine Aufnahme. tief: Grenze eines Tiefpasses in Hz, hall 0..1, ab: Verzoegerung in s. Gibt den Regler zurueck.
  spiele(name, { vol = 1, rate = 1, hall = 0, tief = 0, ab = 0, leute = false } = {}) {
    const c = this.ctx, b = this.puffer?.[name]; if (!c || !b) return null;
    const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + ab, w = this.aus, ziel = leute ? w.leute : w.ziel, raum = w.raum; s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; let k = s;
    if (tief) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = tief; k = s.connect(f); } k.connect(g).connect(ziel); if (hall) { const h = c.createGain(); h.gain.value = hall; g.connect(h).connect(raum); } s.start(t); return { s, g };
  }
  // Nie zweimal dieselbe Aufnahme hintereinander
  eine(art, n) { let k; do k = 1 + Math.floor(Math.random() * n); while (n > 1 && k === this['alt' + art]); this['alt' + art] = k; return art + k; }

  whoosh() { this.noise(0.16, 500, 1.1, 0.16, 'bandpass', 0.1, 1700); }
  // Im Moment des Schlags tritt das Publikum kurz zurueck, damit man den Ball hoert
  platz(k) { const c = this.ctx, g = this.aus.leute.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1 - k, t, 0.004); g.setTargetAtTime(1, t + 0.16, 0.16); }
  // Der Treffer: Anschlag und warmer Nachklang der Saiten in einer Aufnahme. Fest geschlagen kommt die kraeftige Fassung, eine Spur tiefer.
  hit(power = 0.5, v = 1, kombo = 0) {
    const fest = power > 0.55, rate = (0.98 + Math.random() * 0.04) * (1.05 - 0.09 * power) * (1 + 0.02 * Math.min(4, Math.max(0, kombo - 1))); if (this.ctx) this.platz(0.35 + 0.35 * power);
    if (!this.spiele(fest ? this.eine('hart', 3) : this.eine('schlag', 6), { vol: (1.05 + 0.65 * power) * v, rate, hall: 0.06 + 0.08 * power })) return this.noise(0.03, 500, 1.2, 0.9 * v, 'bandpass', 0.25);
    if (power > 0.8) this.noise(0.22, 2600, 0.6, 0.05 * v, 'bandpass', 0.3, 700);      // der Ball zischt weg
  }
  // Der Schlag gegenueber: dieselben Aufnahmen, leiser und weiter weg
  gegen(power = 0.4) { if (this.ctx) this.platz(0.25); this.spiele(power > 0.7 ? this.eine('hart', 3) : this.eine('schlag', 6), { vol: 0.75 + 0.4 * power, rate: 0.96 + Math.random() * 0.05, tief: 2600, hall: 0.2 }); }
  contact(m, v = 1) {
    if (m.dull) return this.dull(v);
    if (m.smash || m.guete === 'power' || m.guete === 'schmetter') this.smash(v, m.kombo); else this.hit(m.guete === 'perfekt' ? Math.max(0.5, m.power) : m.power, v, m.kombo);
  }
  // Volltreffer: ein hartes, trockenes Bam (audio/bam*.wav), am grossen Lautsprecher kommt unten noch ein kurzer Stoss dazu
  smash(v = 1, kombo = 0) {
    if (this.ctx) this.platz(0.7); if (!this.spiele(this.eine('bam', 3), { vol: 0.95 * v, rate: 0.98 + Math.random() * 0.04, hall: 0.12 })) this.hit(1, v, kombo); this.tone(105, 48, 0.14, 0.36 * v, 'sine', 0.03);
  }
  dull(v = 1) { this.spiele(this.eine('schlag', 6), { vol: 0.95 * v, rate: 1.32, tief: 1300 }); this.noise(0.035, 380, 1.4, 0.3 * v); }   // Rahmentreffer: kurz, hohl, ohne Saitenton
  wurf() { this.noise(0.26, 520, 0.8, 0.05, 'bandpass', 0.7, 1500); }      // der Aermel rauscht, der Ball steigt
  bounce() { this.spiele(this.eine('auf', 3), { vol: 0.85, rate: 0.96 + Math.random() * 0.08, hall: 0.06 }); }

  /* Der Vorspann */
  // Ein Flutlichtmast springt an: schwerer Schalter, dann summt es kurz. n: der wievielte
  licht(n = 0) { this.tone(150 + n * 12, 52, 0.16, 0.5, 'sine', 0.35); this.noise(0.05, 1500 + n * 250, 0.8, 0.5, 'bandpass', 0.6); this.tone(100, 101, 0.7, 0.05, 'sawtooth', 0.2, 0.03); }
  // Es zieht an: Rauschen, das immer heller und lauter wird, bis zum Einschlag nach dauer Sekunden
  anlauf(dauer = 0.8) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, n = Math.ceil(c.sampleRate * dauer), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(5200, t + dauer);
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.42, t + dauer * 0.97); g.gain.linearRampToValueAtTime(0, t + dauer); s.connect(f).connect(g).connect(this.aus.ziel); s.start(t);
  }
  titel() { this.hit(1, 0.75); this.tone(120, 34, 0.7, 0.45, 'sine', 0.15); this.noise(0.7, 2400, 0.5, 0.18, 'bandpass', 0.7, 300); this.cheer(1); }

  /* Das Publikum */
  // k 0..1: wie unruhig es ist. Kommt mehrmals pro Sekunde, bleibt es aus (Pause, Spiel zu Ende), wird es still.
  // ort 'strand': Dort rauscht das Meer, und die paar Leute hoert man kaum. Draussen hallt auch nichts nach.
  publikum(k, ort = 'stadion') {
    const c = this.ctx; if (!c || !this.puffer?.murmeln) return; if (ort !== this.ort) { this.ort = ort; this.aus.raum.gain.setTargetAtTime(ort === 'strand' ? 0.07 : 0.4, c.currentTime, 0.2); }
    this.rausche(ort === 'strand' ? 0.55 : 0); if (ort === 'strand') k *= 0.12;
    if (!this.menge) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.puffer.murmeln; s.loop = true; s.loopStart = 0.2; s.loopEnd = 8.2; g.gain.value = 0; s.connect(g).connect(this.aus.leute); s.start(); this.menge = g; }
    this.menge.gain.setTargetAtTime(k * 0.5, c.currentTime, 0.35); clearTimeout(this.still); this.still = setTimeout(() => this.menge?.gain.setTargetAtTime(0, c.currentTime, 0.3), 1500);
  }
  rausche(k) {
    const c = this.ctx, b = this.puffer?.meer; if (!b || (!this.meer && !k)) return;
    if (!this.meer) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.2; s.loopEnd = 0.2 + MEER; g.gain.value = 0; s.connect(g).connect(this.aus.leute); s.start(c.currentTime, 0.2); this.meer = g; }
    this.meer.gain.setTargetAtTime(k, c.currentTime, 0.5); clearTimeout(this.ebbe); this.ebbe = setTimeout(() => this.meer?.gain.setTargetAtTime(0, c.currentTime, 0.4), 1500);
  }
  // Ansage: Das Publikum wird so lange leiser.
  // was: Name der Aufnahme ohne „sa-“, zum Beispiel 15-0 (audio/sa-*.m4a, zusammengesetzt mit ansage/setze.py)
  ansage(was) { const b = this.puffer?.['sa-' + was]; if (b) this.durchsage(b); }
  // Die Lautsprecheranlage: Die Stimme kommt nicht aus dem Spiel, sondern aus Hornlautsprechern rundum. Jeder steht anders weit weg, dahinter antwortet die ganze Halle.
  // Am Strand stehen nur zwei Boxen am Platz, ohne Halle.
  anlage(strand) {
    const c = this.ctx, art = strand ? 'boxen' : 'halle'; if (this[art]) return this[art]; const ein = c.createGain(), aus = this.aus.ziel; let k = ein;
    for (const [type, f, gain, Q] of [['highpass', 210, 0, 0.8], ['peaking', 1500, 5, 0.8], ['lowpass', strand ? 6500 : 4600, 0, 0.7]]) { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.gain.value = gain; x.Q.value = Q; k = k.connect(x); }
    const horn = c.createWaveShaper(); horn.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1; return Math.tanh(x * 1.6) / 1.6; }); k = k.connect(horn);      // etwas uebersteuert, wie jede Anlage
    // [Sekunden, Lautstaerke, links -1 .. 1 rechts, hoechster Ton]
    for (const [ab, laut, seite, hell] of strand ? [[0.012, 0.6, -0.6, 6500], [0.031, 0.5, 0.6, 6000], [0.17, 0.08, 0.2, 1800]] : [[0.02, 0.5, -0.35, 4600], [0.047, 0.42, 0.55, 3900], [0.083, 0.2, -0.8, 3000], [0.145, 0.12, 0.85, 2400], [0.27, 0.07, -0.2, 1700]]) {
      const d = c.createDelay(1), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); d.delayTime.value = ab; f.type = 'lowpass'; f.frequency.value = hell; g.gain.value = laut; p.pan.value = seite; k.connect(d).connect(f).connect(g).connect(p).connect(aus);
    }
    if (!strand) {      // der Raum: 2,2 Sekunden Nachhall, die Hoehen verklingen zuerst
      const n = Math.round(c.sampleRate * 2.4), b = c.createBuffer(2, n, c.sampleRate), h = c.createConvolver(), g = c.createGain();
      for (let q = 0; q < 2; q++) { const d = b.getChannelData(q); let y = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; y += (Math.random() * 2 - 1 - y) * (0.1 + 0.5 * Math.exp(-t / 0.35)); d[i] = y * Math.exp(-6.9 * t / 2.2) * Math.min(1, Math.max(0, (t - 0.03) / 0.05)); } }
      h.buffer = b; g.gain.value = 0.18; k.connect(h).connect(g).connect(aus);
    }
    return (this[art] = ein);
  }
  durchsage(b) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), g = c.createGain(); this.sagt?.stop(); this.sagt = s; s.buffer = b; g.gain.value = 2; s.connect(g).connect(this.anlage(this.ort === 'strand'));
    const p = this.aus.leute.gain; p.cancelScheduledValues(t); p.setTargetAtTime(0.4, t, 0.12); p.setTargetAtTime(1, t + b.duration + 0.5, 0.5); s.start(t);
  }
  // Ein neuer Jubel loest den alten ab, damit sich nichts aufschaukelt
  ruf(name, o, dazu = false) { if (this.ort === 'strand') o = { ...o, vol: (o.vol ?? 1) * 0.3 }; const t = this.ctx?.currentTime || 0; if (!dazu) for (const r of this.rufe || []) r.g.gain.setTargetAtTime(0, t, 0.25); const r = this.spiele(name, { ...o, leute: true }); this.rufe = [...(dazu ? this.rufe || [] : []), ...(r ? [r] : [])]; }
  // stufe 0: Beifall, 1: Jubel und Beifall, 2: das ganze Stadion tobt
  cheer(stufe = 0) {
    stufe = Number(stufe); if (stufe < 1) return this.ruf('applaus', { vol: 0.55 });
    this.ruf('jubel', { vol: stufe > 1 ? 1.05 : 0.75, ab: 0.05 }); this.ruf('applaus', { vol: stufe > 1 ? 0.7 : 0.45, ab: 0.35 }, true); if (stufe > 1) this.ruf('jubel', { vol: 0.8, rate: 0.94, ab: 2.6 }, true);
  }
  sad() { this.ruf('oh', { vol: 0.75 }); this.ruf('applaus', { vol: 0.22, ab: 0.7, tief: 2600 }, true); }
  raunen() { const t = performance.now(); if (t - (this.raunte || 0) < 2600) return; this.raunte = t; this.ruf('raunen', { vol: 0.75 }, true); }
  klatschen(n = 6, abstand = 0.42) { for (let i = 0; i < n; i++) this.spiele('klatsch', { vol: 0.5 + 0.3 * i / n, rate: 0.95 + Math.random() * 0.1, ab: i * abstand, hall: 0.25 }); }
}

// Vibration. Android: eingebaut. iPhone: nur in der Mini-App (SchlaegerApp.swift),
// im Browser bis iOS 26.4 ueber einen Schalter, danach laesst Apple es nicht mehr zu.
export class Haptics {
  constructor() {
    this.app = window.webkit?.messageHandlers?.schlag;
    this.real = !!this.app || typeof navigator.vibrate === 'function';
    if (this.real) return;
    const box = document.createElement('div');
    box.innerHTML = '<input type="checkbox" switch id="hapticSwitch" tabindex="-1"><label for="hapticSwitch"></label>';
    box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;left:-200px;top:0;opacity:0;pointer-events:none';
    document.body.append(box); this.label = box.lastChild;
  }
  tick() { this.hit({ power: 0.2 }); }
  hit({ power = 0.5, smash, dull }) {
    if (this.app) return this.app.postMessage({ power, art: smash ? 'smash' : dull ? 'rahmen' : 'treffer' });
    if (navigator.vibrate) return navigator.vibrate(smash ? [70, 25, 45] : dull ? [12, 30, 12] : Math.round(18 + 34 * power));
    const n = smash ? 4 : dull ? 1 : 2; for (let i = 0; i < n; i++) setTimeout(() => this.label.click(), i * 28);
  }
}
