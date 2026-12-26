// Texas Hold'em ohne Grafik. Eine Karte ist eine Zahl von 0 bis 51: Wert = Zahl >> 2 (0 ist die Zwei, 12 das Ass), Farbe = Zahl & 3.
export const WERT = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], FARBE = ['♠', '♥', '♦', '♣'];
const MEHR = ['Zweier', 'Dreier', 'Vierer', 'Fünfer', 'Sechser', 'Siebener', 'Achter', 'Neuner', 'Zehner', 'Buben', 'Damen', 'Könige', 'Asse'], EINS = ['Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn', 'Bube', 'Dame', 'König', 'Ass'];

const strasse = (m) => { m = m << 1 | m >> 12 & 1; for (let i = 13; i >= 4; i--) if ((m >> i - 4 & 31) === 31) return i - 1; return -1; };
const punkte = (art, ...k) => { let p = art; for (let i = 0; i < 5; i++) p = p * 16 + (k[i] ?? 0); return p; };
/** Bestes Blatt aus 2 bis 7 Karten als Zahl. Groesser gewinnt, gleich ist geteilt. */
export function werte(karten) {
  const n = new Array(13).fill(0), f = [0, 0, 0, 0], zahl = [0, 0, 0, 0]; let m = 0;
  for (const c of karten) { const r = c >> 2, s = c & 3; n[r]++; f[s] |= 1 << r; zahl[s]++; m |= 1 << r; }
  const fl = zahl.findIndex((x) => x >= 5), hoch = (maske, k, ohne = []) => { const a = []; for (let r = 12; r >= 0 && a.length < k; r--) if (maske >> r & 1 && !ohne.includes(r)) a.push(r); return a; };
  if (fl >= 0) { const s = strasse(f[fl]); if (s >= 0) return punkte(8, s); }
  const v = [], d = [], p = []; for (let r = 12; r >= 0; r--) { if (n[r] === 4) v.push(r); else if (n[r] === 3) d.push(r); else if (n[r] === 2) p.push(r); }
  if (v.length) return punkte(7, v[0], ...hoch(m, 1, [v[0]]));
  if (d.length && (d.length > 1 || p.length)) return punkte(6, d[0], Math.max(d[1] ?? -1, p[0] ?? -1));
  if (fl >= 0) return punkte(5, ...hoch(f[fl], 5));
  const s = strasse(m); if (s >= 0) return punkte(4, s);
  if (d.length) return punkte(3, d[0], ...hoch(m, 2, [d[0]]));
  if (p.length > 1) return punkte(2, p[0], p[1], ...hoch(m, 1, [p[0], p[1]]));
  if (p.length) return punkte(1, p[0], ...hoch(m, 3, [p[0]]));
  return punkte(0, ...hoch(m, 5));
}
export function nenne(p) {
  const k = []; for (let i = 0; i < 5; i++) { k.unshift(p % 16); p = Math.floor(p / 16); }
  return [() => 'Höchste Karte: ' + EINS[k[0]], () => 'Paar ' + MEHR[k[0]], () => `Zwei Paare: ${MEHR[k[0]]} und ${MEHR[k[1]]}`, () => 'Drilling ' + MEHR[k[0]], () => 'Straße bis ' + EINS[k[0]], () => 'Flush bis ' + EINS[k[0]], () => `Full House: ${MEHR[k[0]]} und ${MEHR[k[1]]}`, () => 'Vierling ' + MEHR[k[0]], () => (k[0] === 12 ? 'Royal Flush' : 'Straight Flush bis ' + EINS[k[0]])][p]();
}
export function mische(zufall = Math.random) { const a = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** Ein Tisch. Jede Aktion liefert eine Liste von Ereignissen, die der Fernseher der Reihe nach zeigt. Das letzte ist 'zug', 'handEnde' oder 'ende'. */
export class Tisch {
  constructor(namen, { chips = 1000, blind = 20, zufall = Math.random, menschen = [0] } = {}) {
    this.menschen = new Set(menschen);      // Sind alle Menschen raus, ist das Spiel vorbei
    this.zufall = zufall; this.blind = blind; this.nr = 0; this.dealer = -1;
    this.spieler = namen.map((name, i) => ({ i, name, chips, karten: [], einsatz: 0, gesamt: 0, passt: true, weg: false, dran: false }));
  }
  naechster(i, gilt) { for (let k = 1; k <= this.spieler.length; k++) { const s = this.spieler[(i + k) % this.spieler.length]; if (gilt(s)) return s.i; } return -1; }
  get dabei() { return this.spieler.filter((s) => !s.passt); }
  get topf() { return this.spieler.reduce((a, s) => a + s.gesamt, 0); }
  setze(s, betrag) { const b = Math.min(betrag, s.chips); s.chips -= b; s.einsatz += b; s.gesamt += b; return b; }

  neueHand() {
    this.nr++; if (this.nr > 1 && this.nr % 6 === 1) this.blind = Math.min(400, this.blind * 2);      // damit ein Spiel nicht ewig dauert
    const da = (s) => !s.weg; for (const s of this.spieler) Object.assign(s, { karten: [], einsatz: 0, gesamt: 0, passt: s.weg, dran: false });
    this.deck = mische(this.zufall); this.brett = []; this.erhoeht = 0; this.dealer = this.naechster(this.dealer, da);
    const zuZweit = this.spieler.filter(da).length === 2, kl = zuZweit ? this.dealer : this.naechster(this.dealer, da), gr = this.naechster(kl, da), e = [{ art: 'hand', nr: this.nr, dealer: this.dealer, blind: this.blind }];
    e.push({ art: 'blind', i: kl, betrag: this.setze(this.spieler[kl], this.blind / 2) }, { art: 'blind', i: gr, betrag: this.setze(this.spieler[gr], this.blind) });
    for (let r = 0; r < 2; r++) for (let k = 1; k <= this.spieler.length; k++) { const s = this.spieler[(this.dealer + k) % this.spieler.length]; if (da(s)) s.karten.push(this.deck.pop()); }
    e.push({ art: 'austeilen' }); this.hoch = this.blind; this.schritt = this.blind; this.amZug = gr; return this.weiter(e);
  }
  optionen(i) {
    const s = this.spieler[i], mitgehen = Math.min(s.chips, this.hoch - s.einsatz), max = s.einsatz + s.chips, gegner = this.spieler.some((x) => x !== s && !x.passt && x.chips > 0);
    return { mitgehen, max, min: Math.min(max, this.hoch + this.schritt), darfErhoehen: gegner && max > this.hoch };
  }
  /** was: 'passen', 'mitgehen' (auch Schieben), 'erhoehen' auf den Betrag dieser Runde */
  handle(i, was, betrag = 0) {
    if (i !== this.amZug) return null; const s = this.spieler[i], o = this.optionen(i), e = [];
    if (was === 'erhoehen' && !o.darfErhoehen) was = 'mitgehen';
    if (was === 'passen') { s.passt = true; e.push({ art: 'aktion', i, was: 'passt' }); }
    else if (was === 'erhoehen') {
      const auf = Math.max(o.min, Math.min(o.max, Math.round(betrag))), mehr = auf - this.hoch; this.setze(s, auf - s.einsatz); if (mehr > 0) { this.schritt = Math.max(this.schritt, mehr); this.hoch = auf; this.erhoeht++; for (const x of this.spieler) x.dran = false; }
      e.push({ art: 'aktion', i, was: s.chips ? 'erhöht' : 'alles', betrag: auf });
    } else { const b = this.setze(s, o.mitgehen); e.push({ art: 'aktion', i, was: b === 0 ? 'schiebt' : s.chips ? 'geht mit' : 'alles', betrag: s.einsatz }); }
    s.dran = true; return this.weiter(e);
  }
  weiter(e) {
    if (this.dabei.length === 1) return this.gewonnen(e);
    const offen = (s) => !s.passt && s.chips > 0 && (!s.dran || s.einsatz < this.hoch), kann = this.spieler.filter((s) => !s.passt && s.chips > 0);
    // Wer allein noch Chips hat und nichts mehr zahlen muss, braucht nicht mehr zu entscheiden
    const n = this.naechster(this.amZug, offen), allein = kann.length <= 1 && kann.every((s) => s.einsatz >= Math.max(...this.dabei.filter((x) => x !== s).map((x) => x.einsatz)));
    if (n >= 0 && !allein) { this.amZug = n; e.push({ art: 'zug', i: n }); return e; }
    if (this.spieler.some((s) => s.einsatz)) e.push({ art: 'einsammeln' }); for (const s of this.spieler) { s.einsatz = 0; s.dran = false; }
    if (this.brett.length === 5) return this.aufdecken(e);
    this.deck.pop(); const neu = this.brett.length ? 1 : 3; for (let k = 0; k < neu; k++) this.brett.push(this.deck.pop()); e.push({ art: 'brett', karten: [...this.brett], neu });
    this.hoch = 0; this.schritt = this.blind; this.erhoeht = 0; this.amZug = this.dealer; return this.weiter(e);
  }
  gewonnen(e) { if (this.spieler.some((s) => s.einsatz)) e.push({ art: 'einsammeln' }); const s = this.dabei[0], b = this.topf; s.chips += b; for (const x of this.spieler) x.einsatz = x.gesamt = 0; e.push({ art: 'gewinn', gewinner: [{ i: s.i, betrag: b }], blatt: '' }); return this.schluss(e); }
  aufdecken(e) {
    const wert = new Map(this.dabei.map((s) => [s, werte([...s.karten, ...this.brett])])); e.push({ art: 'zeigen', wer: this.dabei.map((s) => ({ i: s.i, karten: s.karten, blatt: nenne(wert.get(s)) })) });
    // Haupttopf und Nebentoepfe: Jeder kann von jedem nur so viel gewinnen, wie er selbst eingezahlt hat
    const stufen = [...new Set(this.spieler.filter((s) => s.gesamt).map((s) => s.gesamt))].sort((a, b) => a - b), plus = new Map(); let vor = 0, bestes = 0;
    for (const st of stufen) {
      const topf = this.spieler.reduce((a, s) => a + Math.max(0, Math.min(s.gesamt, st) - vor), 0), zahler = this.spieler.filter((s) => s.gesamt >= st), rein = zahler.filter((s) => !s.passt); vor = st;
      if (zahler.length === 1) { zahler[0].chips += topf; continue; }                 // nicht mitgegangener Rest geht zurueck
      const wer = rein.length ? rein : this.dabei, m = Math.max(...wer.map((s) => wert.get(s))), sieger = wer.filter((s) => wert.get(s) === m).sort((a, b) => ((a.i - this.dealer - 1 + 8) % this.spieler.length) - ((b.i - this.dealer - 1 + 8) % this.spieler.length)); bestes = Math.max(bestes, m);
      const teil = Math.floor(topf / sieger.length); sieger.forEach((s, k) => { const b = teil + (k < topf - teil * sieger.length ? 1 : 0); s.chips += b; plus.set(s, (plus.get(s) || 0) + b); });
    }
    for (const s of this.spieler) s.einsatz = s.gesamt = 0; e.push({ art: 'gewinn', gewinner: [...plus].map(([s, betrag]) => ({ i: s.i, betrag })), blatt: nenne(bestes) }); return this.schluss(e);
  }
  schluss(e) { this.amZug = -1; for (const s of this.spieler) if (!s.weg && s.chips === 0) { s.weg = true; e.push({ art: 'raus', i: s.i }); } const da = this.spieler.filter((s) => !s.weg); e.push(da.length === 1 || da.every((s) => !this.menschen.has(s.i)) ? { art: 'ende', sieg: !this.spieler[0].weg, sieger: da.length === 1 ? da[0].i : -1 } : { art: 'handEnde' }); return e; }
}

/** Anteil gewonnener Haende gegen so viele zufaellige Gegner, durch Ausprobieren */
export function chance(karten, brett, gegner, zufall = Math.random, n = 140) {
  const weg = new Set([...karten, ...brett]), rest = []; for (let c = 0; c < 52; c++) if (!weg.has(c)) rest.push(c); let g = 0; const brauch = 5 - brett.length + gegner * 2;
  for (let k = 0; k < n; k++) { for (let i = 0; i < brauch; i++) { const j = i + Math.floor(zufall() * (rest.length - i)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const b = [...brett, ...rest.slice(gegner * 2, brauch)], ich = werte([...karten, ...b]); let gleich = 1, ok = true; for (let q = 0; q < gegner; q++) { const w = werte([rest[q * 2], rest[q * 2 + 1], ...b]); if (w > ich) { ok = false; break; } if (w === ich) gleich++; } if (ok) g += 1 / gleich; }
  return g / n;
}
/** Entscheidung eines Computergegners. Er kennt nur seine eigenen Karten. mut: setzt gern, locker: geht gern mit (je 0 bis 1) */
export function denke(t, i, { mut = 0.5, locker = 0.5 } = {}) {
  const s = t.spieler[i], z = t.zufall, o = t.optionen(i), gegner = t.dabei.length - 1, e = chance(s.karten, t.brett, gegner, z), topf = t.topf, fair = 1 / (gegner + 1), rund = (x) => Math.round(x / (t.blind / 2)) * (t.blind / 2), auf = (x) => ['erhoehen', rund(t.hoch + Math.max(t.schritt, topf * x))];
  if (o.mitgehen === 0) { if (o.darfErhoehen && ((e > fair * 1.4 && z() < 0.45 + mut * 0.4) || z() < 0.07 * mut)) return auf(0.35 + z() * 0.45); return ['mitgehen']; }
  const preis = o.mitgehen / (topf + o.mitgehen), anteil = o.mitgehen / (s.chips + s.einsatz);
  if (o.darfErhoehen && t.erhoeht < 3 && e > Math.max(0.64 - mut * 0.1, fair * 1.55) && z() < 0.35 + mut * 0.35) return e > 0.8 && z() < 0.25 ? ['erhoehen', o.max] : auf(0.5 + z() * 0.5);
  if (e > preis + 0.03 - locker * 0.07 + (anteil > 0.4 ? 0.1 - locker * 0.05 : 0)) return ['mitgehen'];
  return o.mitgehen <= t.blind && z() < 0.25 + locker * 0.45 ? ['mitgehen'] : ['passen'];
}
