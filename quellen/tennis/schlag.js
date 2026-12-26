// Dein Schlag. Hier gibt es KEINEN Zufall: gleicher Schwung, gleiches Ergebnis.
// Reine Rechnung ohne Grafik.
//
// Risiko entsteht aus drei Dingen, die du selbst bestimmst:
//   Timing   im gruenen Ring fliegt der Ball genau dahin, wo du hinzielst
//   Kraft    kommt aus dem ganzen Arm. Je haerter, desto weniger verzeiht ein ungenaues Timing
//   Ziel     nah an der Linie ist wenig Platz fuer Ungenauigkeit
// Zu frueh: der Ball wird lang und verzieht quer. Zu spaet: Netz oder verzieht nach aussen.

export const LEVELS = {
  locker: { win: 1.5, foe: 0.8 },
  normal: { win: 1.1, foe: 0.97 },
  profi:  { win: 0.8, foe: 1.1 },
};
export const FREE = 0.07, LIMIT = 0.25; export const FREI_ZEIT = 0.16, LIMIT_ZEIT = 0.31;      // mit Zielen nach Zeitpunkt ist der Ring breiter
           // Sekunden: gruener Bereich, Rand
export const WEIT = 4.7;      // so weit neben die Mitte geht ein ganz nach aussen gezielter Ball
export const LINE = { x: 5.485, feld: 4.115, z: 11.885, t: 6.4, gift: 0.2 };   // Linien: gespielt wird immer auf dem breiten Doppelfeld. feld: Breite, t: Tiefe der Aufschlagfelder. Bis 20 cm daneben landet der Ball noch auf der Linie

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Wie stark sich ungenaues Timing je Schlagart auswirkt
const RISK = {
  drive:   { pull: 1.45, long: 4.0, net: 1.0 },
  topspin: { pull: 1.15, long: 1.6, net: 0.62 },    // der sichere harte Schlag
  slice:   { pull: 1.0, long: 1.3, net: 0.8 },
  lob:     { pull: 0.9, long: 2.4, net: 0 },
  stopp:   { pull: 0.9, long: 1.0, net: 1.1 },
  aufschlag: { pull: 0.6, long: 0, net: 0 },
  smash:   { pull: 2.0, long: 5.0, net: 1.2 },
  volley:  { pull: 1.6, long: 0, net: 1.0 },
};

// t1/t2: Sekunden bis Aufsprung/Treffpunkt, bow: Bogen, land/reach: Meter hinter dem Netz,
// high: Hoehe am Treffpunkt, air: wird aus der Luft genommen
export const MINE = {
  drive:   (p) => ({ t1: 1.18 - 0.8 * p, t2: 0.52 - 0.27 * p, bow: 1.1 - 0.1 * p, land: 5.9 + 3.4 * p, reach: 10.4 + p, high: 1.0 }),
  topspin: (p) => ({ t1: 1.25 - 0.76 * p, t2: 0.45 - 0.22 * p, bow: 1.4, land: 6.3 + 3.2 * p, reach: 10.8 + 0.6 * p, high: 1.2 + 0.5 * p }),
  slice:   (p) => ({ t1: 1.35 - 0.5 * p, t2: 0.62, bow: 0.75, land: 5.8 + 2.6 * p, reach: 10.4, high: 0.5 }),
  lob:     (p) => ({ t1: 1.35 + 0.3 * p, t2: 0.6, bow: 1.1, land: 7.2 + 2.6 * p, reach: 11.4, high: 1.9 }),
  stopp:   ()  => ({ t1: 0.95, t2: 0.55, bow: 1, land: 2.4, reach: 4.2, high: 0.45 }),
  // Aufschlag: am hoechsten Punkt getroffen wird er eine Rakete
  aufschlag: (p) => ({ t1: 1.15 - 0.72 * p, t2: 0.5 - 0.22 * p, bow: 1, land: 5.0 + 1.1 * p, reach: 11.2, high: 1.05 + 0.25 * p }),
  rescue:  ()  => ({ t1: 1.25, t2: 0.55, bow: 1.2, land: 5.6, reach: 8.6, high: 1.9 }),
  volley:  (p) => ({ t1: 0.66 - 0.3 * p, bow: 0.8, reach: 3.1, high: 1.2, air: true }),
  smash:   (p) => ({ t1: 0.52 - 0.28 * p, t2: 0.36 - 0.14 * p, bow: 1, land: 5.4 + 2.6 * p, reach: 11.2, high: 1.5 + 0.4 * p }),
};

// Im gruenen Ring lenkt nur dein Schwung. Erst daneben verzieht der Ball: zu frueh quer, zu spaet nach aussen.
// rein:  type, power 0..1, handgelenk (nur geschnipst), dt Sekunden (< 0 zu frueh), aim -1..1 (rechts positiv),
//        side 1/-1 (auf welcher Seite der Ball ist), high, volley, fire, win
// raus:  look, x, c (Flugdaten), err 0..1.5, fault null|'seite'|'lang'|'netz', roller, line
export function playerShot({ type, power, dt, aim, side, high, volley, fire, win, handgelenk, zeit = false, wurf = null, kombo = 0 }) {
  // Aufschlag: wurf = { ziel: 1 rechtes, -1 linkes Aufschlagfeld, versuch }. Ganz oben getroffen wird er eine Rakete, weit
  // daneben ein Fehler: zu frueh fliegt er zu lang, zu spaet ins Netz. Der zweite Versuch ist sicherer und weicher.
  if (wurf) {
    const zwei = wurf.versuch === 2, weg = Math.abs(dt), genau = weg < 0.055 * win, ok = (zwei ? 0.24 : 0.17) * win, aus = weg > ok;
    const p = genau ? Math.max(0.85, Math.min(1, power + 0.35)) : Math.min(zwei ? 0.5 : 0.62, Math.max(0.2, power)) * (1 - 0.4 * Math.min(1, (weg - 0.055 * win) / 0.25)), c = MINE.aufschlag(p);
    if (aus && dt < 0) c.land = LINE.t + 0.45 + Math.min(1.1, (weg - ok) * 7);
    return { look: 'aufschlag', x: wurf.ziel * 2.1 + aim * 1.55, c, power: p, raw: p, err: aus ? 0.8 : 0, fault: !aus ? null : dt < 0 ? 'lang' : 'netz', roller: false, line: false, side, over: 0, rakete: genau };
  }
  if (high && type !== 'lob') { type = 'smash'; power = Math.max(power, 0.45); }      // hoher Ball: jeder Schwung nach vorne ist ein Schmetterball
  else if (type === 'smash') { type = 'drive'; }
  // Nur aus dem Handgelenk: Der Ball kommt rueber, aber ohne Druck und kaum gezielt.
  if (handgelenk) { power = Math.min(power, 0.2); aim *= 0.45; fire = false; }
  if (fire && type !== 'lob' && type !== 'stopp') power = Math.min(1, power + 0.3);
  if (kombo >= 3 && type === 'smash') power = Math.min(1, power + 0.15);

  const free = (zeit ? FREI_ZEIT : FREE) * win, limit = (zeit ? LIMIT_ZEIT : LIMIT) * win;
  const err = clamp((Math.abs(dt) - free) / (limit - free), 0, 1.5);
  const early = dt < 0, sign = Math.sign(dt);

  // Deutlich daneben, aber sanft geschwungen: Der Ball kommt noch als hoher Notschlag rueber.
  if (err > 1 && power < 0.4 && !volley) {
    return { look: 'rescue', x: aim * 1.6, c: MINE.rescue(), power, err, fault: null, roller: false, line: false };
  }
  const look = volley && !['lob', 'stopp'].includes(type) ? 'volley' : type;
  // Neben dem Ring getroffen: sofort deutlich weniger Druck, hoeher und kuerzer.
  // Das Risiko bleibt aber so gross wie dein Tempo.
  const quality = err === 0 ? 1 : 0.62 - 0.4 * Math.min(1, err);
  const r = RISK[look], c = MINE[look](power * quality);
  if (err > 0) {
    c.t1 += 0.1 + 0.28 * Math.min(1, err);
    c.bow *= 1.25; if (!c.air) c.land -= 1.1;
    if (look === 'smash') c.high = 1.5;
  }
  let x = aim * (look === 'volley' ? 2.9 : look === 'stopp' ? 3.4 : WEIT) + side * sign * err * r.pull * 1.33;
  let fault = null, roller = false;

  if (early) c.land = (c.land || 0) + err * r.long * (0.35 + 0.65 * power);
  else {
    const net = err * r.net * (0.4 + 0.6 * power);
    if (net > 0.74) fault = 'netz'; else if (net > 0.7) roller = true;
  }
  const maxX = look === 'volley' ? 4.5 : LINE.x;
  if (!fault && Math.abs(x) > maxX + LINE.gift) fault = 'seite';
  if (!fault && !c.air && c.land > LINE.z + LINE.gift) fault = 'lang';
  if (!fault) { x = clamp(x, -maxX, maxX); if (!c.air) c.land = Math.min(c.land, LINE.z); }      // geschenkt heisst: man sieht ihn auch auf der Linie
  if (!c.air) c.reach = Math.max(c.reach, c.land + 1.6);
  const line = !fault && !c.air && (Math.abs(x) > LINE.x - 0.12 || c.land > LINE.z - 0.15);
  return { look, x, c, power: power * (err === 0 ? 1 : quality), raw: power, err, fault, roller, line, side: sign, over: Math.max(Math.abs(x) - LINE.x, (c.land || 0) - LINE.z) };
}

// Zielen nach Zeitpunkt, wie man es von Konsolen kennt: Frueh getroffen ist der Schlaeger schon weit herum, der Ball
// geht quer uebers Feld. Spaet getroffen geht er zur anderen Seite. side: 1 Ball rechts vom Koerper, -1 links.
export function zeitZiel(dt, breite, side) { return rasten(clamp(dt / (0.1 * breite), -1, 1)) * (side < 0 ? -1 : 1); }
const ZONEN = [-0.78, 0, 0.78];
// Ein bisschen Hilfe: Der Ball wird zum naechsten Feld (links, Mitte, rechts) hingezogen, damit Zittern nicht stoert.
// An der Grenze zwischen zwei Feldern ohne Sprung.
function rasten(a) { const z = ZONEN.reduce((p, q) => (Math.abs(q - a) < Math.abs(p - a) ? q : p)); return clamp(a + (z - a) * 0.5 * Math.max(0, 1 - Math.abs(z - a) / 0.39), -1, 1); }
// Zielen nach Schwung: Wohin zielst du? Gewertet wird der ganze Bogen deines Schwungs: von wo er kommt und bis wohin er geht.
// Weiter nach links durchgezogen geht der Ball nach links, frueher abgebremst oder nach rechts gezogen nach rechts.
// Gleicher Schwung, gleiches Ziel.
const VOR = 0.5 / 30;                       // ohne eigene Werte: 30 Grad mehr im Bogen bringen den Ball fast an die Linie
export class AimScale {
  constructor(saved) {
    const ok = saved && [saved.a, saved.b, saved.vh, saved.rh].every(Number.isFinite);
    this.a = ok ? saved.a : VOR; this.b = ok ? saved.b : VOR;      // Gewicht von Anfang und Ende des Bogens
    this.mitte = { vh: ok ? saved.vh : -5, rh: ok ? saved.rh : 5 };  // so sieht bei dir ein gerader Ball aus
    this.proben = [];
  }
  get stand() { return { a: this.a, b: this.b, vh: this.mitte.vh, rh: this.mitte.rh }; }
  roh(seite, bahn) { return clamp(this.a * bahn.von + this.b * bahn.bis - (this.a + this.b) * this.mitte[seite], -1.6, 1.6); }
  // Ein Schlag auf ein Zielfeld. Aus allen zusammen werden Mitte und Gewichte neu bestimmt (kleinste Quadrate mit Vorwissen).
  lerne(seite, bahn, ziel) {
    this.proben.push({ seite, ...bahn, ziel }); if (this.proben.length > 24) this.proben.shift();
    const P = this.proben, F = P.map((p) => [p.seite === 'vh' ? 1 : 0, p.seite === 'rh' ? 1 : 0, p.von / 60, p.bis / 60]);
    const vor = [-2 * VOR * -5, -2 * VOR * 5, VOR * 60, VOR * 60], fest = [0.02, 0.02, 0.9, 0.9];      // Mitte frei, Gewichte nah am Vorwissen
    const M = fest.map((x, i) => fest.map((_, j) => (i === j ? x : 0) + F.reduce((s, f) => s + f[i] * f[j], 0))), y = fest.map((x, i) => x * vor[i] + F.reduce((s, f, n) => s + f[i] * P[n].ziel, 0));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (j !== i) { const q = M[j][i] / M[i][i]; for (let k = i; k < 4; k++) M[j][k] -= q * M[i][k]; y[j] -= q * y[i]; }
    let [v, h, a, b] = y.map((x, i) => x / M[i][i]); a /= 60; b /= 60;
    // Wer die Felder nicht beachtet hat, bekommt die normale Steuerung mit der eigenen Mitte
    if (a + b < VOR * 0.9 || a < -0.004 || b < -0.004) { a = b = VOR; const m = (q) => { const L = P.filter((p) => p.seite === q); return L.length ? -L.reduce((s, p) => s + a * p.von + b * p.bis, 0) / L.length : null; }; v = m('vh') ?? v; h = m('rh') ?? h; }
    this.a = a; this.b = b; const n = { vh: P.filter((p) => p.seite === 'vh').length, rh: P.filter((p) => p.seite === 'rh').length };
    if (n.vh) this.mitte.vh = -v / (a + b); if (n.rh) this.mitte.rh = -h / (a + b);
  }
  // -1 links .. 1 rechts
  rate(shape, bahn) {
    const seite = shape.ccw === true ? 'vh' : shape.ccw === false ? 'rh' : null;
    if (shape.art === 'oben' || shape.art === 'unten' || !seite || !bahn) return clamp((Number(shape.heading) || 0) / 42, -1, 1);      // ueber Kopf und von unten: direkt die Richtung, in die du schlaegst
    const x = this.roh(seite, bahn);
    // Der Kompass wandert langsam: Die Mitte zieht ganz sachte nach, wenn alle Baelle auf dieselbe Seite rutschen
    this.mitte[seite] += clamp(x, -1, 1) * 0.15;
    return rasten(clamp(x, -1, 1));
  }
}
