// Der Gegner. Er hat keinen festen Ablauf, sondern entscheidet bei jedem Ball neu:
// Wo steht er, wo stehst du, wie gut war dein Schlag, was hat er zuletzt gespielt?
// Netzangriffe, Passierbaelle, Lobs und Schmetterbaelle ergeben sich daraus.
// Deinen Ball beeinflusst er nie.

const rnd = (a, b) => a + Math.random() * (b - a);
const sgn = () => (Math.random() < 0.5 ? -1 : 1);

// f: 0..1 Tempo. land/reach: Meter hinter dem Netz, air: du nimmst ihn aus der Luft
export const FOE = {
  drive:   (f) => ({ t1: 0.74 - 0.14 * f, t2: 0.38 - 0.06 * f, bow: 1, land: 7.6, reach: 10.9, high: 1.0 }),
  tief:    (f) => ({ t1: 0.8 - 0.12 * f, t2: 0.36, bow: 1.1, land: 9.9, reach: 12.7, high: 1.1 }),
  topspin: (f) => ({ t1: 0.88 - 0.12 * f, t2: 0.42, bow: 1.45, land: 7.9, reach: 11.6, high: 1.55 }),
  slice:   ()  => ({ t1: 1.0, t2: 0.5, bow: 0.75, land: 7.0, reach: 9.8, high: 0.55 }),
  winkel:  (f) => ({ t1: 0.72 - 0.08 * f, t2: 0.42, bow: 1.15, land: 4.9, reach: 8.4, high: 0.95 }),
  short:   ()  => ({ t1: 0.84, t2: 0.42, bow: 1, land: 2.7, reach: 4.8, high: 0.95 }),
  volley:  ()  => ({ t1: 0.5, bow: 0.8, reach: 3.1, high: 1.2, air: true }),
  attack:  ()  => ({ t1: 0.52, t2: 0.4, bow: 1, land: 6.8, reach: 12.6, high: 1.2 }),
  high:    ()  => ({ t1: 1.12, bow: 2.1, reach: 6.6, high: 3.05, air: true }),      // Einladung zum Schmettern: hoch und mit Zeit zum Ausholen
  ueber:   ()  => ({ t1: 1.25, t2: 0.5, bow: 1.25, land: 9.6, reach: 11.8, high: 1.7 }),   // Lob ueber dich drueber
};

// Kombos: Schlagfolgen, die den Gegner aus dem Tritt bringen. Jeder weitere Schlag der Folge macht ihn langsamer
// und mueder. Ein normaler sauberer Ball haelt die Kombo, ein Fehler beendet sie.
export class Kombo {
  constructor() { this.neu(); }
  neu() { this.n = 0; this.name = ''; this.vor = []; }
  // x: wohin (Meter), land: Meter hinter dem Netz. Gibt den Namen der Folge zurueck, wenn sie weitergeht.
  schlag({ x, land, look, power, err }) {
    if (err > 0) { this.neu(); return ''; }
    const s = { seite: Math.abs(x) > 1.7 ? Math.sign(x) : 0, kurz: look === 'stopp' || land < 4.6, lang: look === 'lob' || land > 8.4, tempo: power, look }, [a, b] = this.vor; this.vor = [s, a];
    this.name = !a ? '' : a.kurz && s.lang ? 'Kurz und lang' : s.seite && a.seite && s.seite !== a.seite ? 'Links, rechts'
      : s.seite && b?.seite && s.seite === a.seite && b.seite !== a.seite ? 'Gegen den Lauf' : a.tempo < 0.42 && s.tempo > 0.68 ? 'Tempowechsel' : '';
    if (!this.n) this.n = 1; else if (this.name) this.n++;
    return this.name;
  }
}

const BREIT = { winkel: 1.25, high: 1.15, ueber: 1.2, short: 1.2 };
export class Regie {
  constructor() { this.focus = 'alles'; this.kombo = new Kombo(); this.start(0, 1); }

  start(lead, level) {
    // edge: wer hat gerade die Oberhand? -1 Gegner .. 1 du. Wandert mit jedem Schlag.
    Object.assign(this, { lead, level, rally: 0, last: [], side: sgn(), step: 0, foeStays: false, edge: 0, tired: 0, soft: 0, druck: 0, form: rnd(-0.5, 0.5) });
    this.kombo.neu(); this.bequem = 0; this.gehetzt = false;
    if (this.focus !== 'alles') return this.practice();
    const kind = this.choose([['drive', 1], ['topspin', 0.7], ['slice', 0.4], ['tief', 0.6], ['winkel', 0.3]]);
    return this.ball(kind, sgn() * rnd(0.4, 3), rnd(0, 0.35), 1.1);
  }

  // x ist fuer das schmale Feld gedacht und wird hier aufs breite gestreckt. Winkelbaelle ziehen dich bis neben den Platz.
  ball(kind, x, fast = 0.3, tight = 0.85) {
    x *= BREIT[kind] || 1.28;
    this.last.unshift(kind); this.last.length = Math.min(this.last.length, 4);
    const help = this.lead <= -2 ? 0.12 : this.lead >= 2 ? -0.05 : 0;
    return { kind, x, fast: Math.min(1, fast), tight: tight * Math.max(0.4, 1 - 0.032 * this.rally) + help + 0.07 * Math.min(3, Math.max(0, this.kombo.n - 1)) };      // in der Kombo kommen seine Baelle leichter
  }
  // Gewichtete Wahl. Was gerade erst dran war, wird unwahrscheinlicher.
  choose(options) {
    const w = options.map(([k, v]) => Math.max(0, v) * (this.last[0] === k ? 0.35 : this.last[1] === k ? 0.65 : 1));
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return options[i][0]; }
    return options[0][0];
  }

  // Nach jedem deiner Schlaege: Wer hat jetzt die Oberhand?
  shift({ err, power, stretch }) {
    this.tired += err === 0 ? 1.15 * power * power + 0.32 * Math.min(1, stretch) : 0;
    // Wer sauber und fest spielt und den Gegner laufen laesst, macht ihn muede (man sieht ihn schwitzen). Ist genug beisammen, bringt der Gegner den Ball nur noch hoch zurueck.
    this.druck = err === 0 ? this.druck + 0.02 + 0.17 * power + 0.42 * Math.min(1, stretch) + (this.kombo.name ? 0.1 + 0.1 * Math.min(4, this.kombo.n) : 0) : Math.max(0, this.druck - 0.3);
    // Ohne eine einzige Schlagfolge bleibt er auf den Beinen. Und wer ihm den Ball immer in die Mitte legt, laesst ihn in Ruhe ausholen.
    if (this.kombo.name) this.gehetzt = true; if (!this.gehetzt) this.druck = Math.min(this.druck, 1);
    this.bequem = err > 0 || this.kombo.name || stretch > 0.4 ? 0 : this.bequem + 1;
    const good = err === 0 ? -0.1 + 0.52 * power : -0.2 - 0.4 * Math.min(1, err);
    this.edge = Math.min(1, Math.max(-1, this.edge * 0.72 + good + 0.4 * (Math.min(1, stretch) - 0.35)));
  }
  // 1: frisch .. 0: kaputt, der naechste Ball kommt hoch
  get kraft() { return Math.max(0, 1 - this.druck / 1.35); }
  // Wo stehen beide? Wer Druck macht, rueckt Schritt fuer Schritt ins Feld, der andere weicht zurueck.
  get myDepth() { return 11.7 - 2.3 * Math.max(0, this.edge) + 1.2 * Math.max(0, -this.edge); }
  get foeDepth() { return -(11.7 - 2.0 * Math.max(0, -this.edge) + 1.3 * Math.max(0, this.edge)); }

  // Wie schnell laeuft der Gegner (m/s)? Muede wird er nur, wenn du ihn unter Druck setzt.
  foeSpeed() {
    const drama = this.lead >= 2 ? 0.5 : this.lead <= -2 ? -0.6 : 0;
    return 1.44 * Math.max(3.2, 8.6 - this.tired - 0.1 * this.rally + drama + this.form) * this.level * (1 - 0.06 * Math.min(4, Math.max(0, this.kombo.n - 1)));
  }
  // Wie sehr muss er sich strecken? Ueber 1: er kommt nicht mehr hin.
  stretch(foePos, end, seconds, look, tempo = this.foeSpeed()) {
    const dx = Math.abs(end.x - foePos.x), dz = Math.abs(end.z - foePos.z);
    const react = look === 'smash' ? (this.kombo.n >= 3 ? 0.42 : 0.3) : look === 'volley' ? 0.05 : look === 'aufschlag' ? 0.17 : { 'Gegen den Lauf': 0.26, Tempowechsel: 0.24, 'Kurz und lang': 0.2 }[this.kombo.name] ?? 0.15;
    const dist = Math.max(0, Math.hypot(dx, dz * 0.8) - (look === 'volley' ? 1.6 : look === 'smash' ? 0.6 : 1.3));
    const back = look === 'lob' && foePos.z > -7 ? 0.45 : 0;       // rueckwaerts laufen ist schwer
    return dist / Math.max(0.12, seconds - react) / tempo + back;
  }

  // Auch er verschlaegt mal einen: selten im Stehen, oefter, wenn er sich strecken muss oder in einer Kombo steckt
  patzer(stretch) {
    const k = (0.01 + 0.6 * Math.max(0, Math.min(1, stretch) - 0.4) + 0.035 * Math.min(4, Math.max(0, this.kombo.n - 1))) * (this.level < 0.95 ? 1.2 : this.level > 1.05 ? 0.6 : 0.9);
    return Math.random() < k ? (Math.random() < 0.5 ? 'netz' : 'lang') : null;
  }

  // Seine Antwort. look/err/power/land: dein Schlag, foe/me: Positionen beim Treffer.
  // Ans Netz kommt nur, wer dafuer einen Grund hat: einen zu kurzen Ball des anderen
  // oder einen Stopp. Vorne wird der Punkt dann in ein, zwei Schlaegen entschieden.
  reply({ look, stretch, err = 0, power = 0.5, land = 8, foe, me, handgelenk = false }) {
    if (this.focus !== 'alles') return this.practice();
    const meNet = me.z < 6.8, foeNet = foe.z > -6.5, up = Math.max(0, this.edge), down = Math.max(0, -this.edge);
    const away = me.x > 0.4 ? -1 : me.x < -0.4 ? 1 : sgn();        // die Seite, auf der du nicht stehst
    const pace = 0.3 + 0.35 * down + 0.02 * this.rally;
    const weak = look === 'rescue' || err > 0.45 || (power < 0.16 && !['stopp', 'lob', 'volley'].includes(look)) || (look === 'lob' && !foeNet && stretch < 0.5) || (land < 5.4 && !['stopp', 'volley', 'smash', 'aufschlag'].includes(look));
    this.foeStays = false;
    // Weiche Baelle in Folge laesst sich kein guter Gegner gefallen: Dann spielt er dich aus.
    this.soft = handgelenk ? this.soft + 0.8 : weak ? this.soft + 0.45 : Math.max(0, this.soft - 1);
    if (this.level >= 0.95 && this.soft >= 3 && !meNet && Math.random() < 0.15 * this.soft) return { ...this.ball('attack', (me.x > 0 ? -1 : 1) * rnd(3.7, 4.0), 1, 1), ace: true };

    if (this.druck >= 1.35 && err === 0 && look !== 'smash' && !foeNet) { this.druck = 0; return this.ball('high', rnd(-1.6, 1.6), 0, 1.15); }

    // 1. Du bist vorne, weil er zu kurz war: Er steht hinten und muss sich etwas einfallen lassen
    if (meNet) {
      if (stretch > 0.55) return this.ball(this.choose([['high', 1.6], ['ueber', 0.6]]), rnd(-1.8, 1.8), 0.1, 1);   // nur noch hoch
      const k = this.choose([['vorbei', 1 + (weak ? 0.8 : 0)], ['ueber', 0.8], ['high', 0.6]]);
      if (k === 'vorbei') return { ...this.ball('volley', away * rnd(1.8, 2.9), 0, 0.95), fast: 0.9 };              // Passierball
      return this.ball(k, rnd(-2.2, 2.2), 0.3, 1);
    }

    // 2. Er ist in Not, oder du hast geschmettert: Er kratzt den Ball irgendwie zurueck
    if (look === 'smash' && stretch < 0.25) return this.ball('attack', away * rnd(1.8, 3.4), 0.6, 0.8);              // genau auf ihn: Konter
    if (stretch > 0.6 || look === 'smash') {
      const k = this.choose([['high', 2.4], ['short', 0.7], ['slice', 0.35], ['ueber', 0.1]]);                       // short: sein Fehler, du kannst vorruecken
      return this.ball(k, rnd(-2.6, 2.6) * (k === 'high' ? 0.7 : 1), 0.1, 1);
    }

    // 3. Er ist vorne (dein Ball war zu kurz oder ein Stopp) und du hast ihn weder passiert noch ueberlobbt
    if (foeNet) {
      const k = this.choose([['winkel', 1 + down], ['tief', 0.9], ['short', 0.35 + 0.5 * up]]);                      // Volley: abschliessen, oder zu kurz geraten
      this.foeStays = weak;                                                                                          // nur bei noch einem schwachen Ball bleibt er
      return this.ball(k, k === 'short' ? rnd(-2, 2) : away * rnd(2.6, k === 'winkel' ? 4.4 : 3.6), 0.35, 0.82);
    }

    // 4. Dein Ball war ein Fehler, zu kurz oder zu weich: Er geht drauf und rueckt nach
    if (weak) {
      const k = this.choose([['attack', (0.3 + down) * (this.level < 0.95 ? 0.3 : this.level > 1.05 ? 1.4 : 0.8)], ['winkel', 0.5], ['tief', 0.7], ['drive', 0.9]]);
      this.foeStays = (land < 7 || look === 'rescue') && k !== 'drive' && Math.random() < 0.3 + 0.5 * down;
      return this.ball(k, (Math.random() < 0.78 ? away : -away) * (k === 'winkel' ? rnd(3.7, 4.5) : rnd(2, 3.7)), pace + 0.2, 0.83);
    }

    // Er steht bequem: Er sucht die Ecken und wird schneller, je oefter er das darf. Auf Leicht laesst er es bleiben.
    if (this.bequem >= 2 && this.level >= 0.95) {
      const n = Math.min(4, this.bequem - (this.level > 1.05 ? 0 : 1)), k = this.choose([['winkel', 1], ['drive', 0.8], ['topspin', 0.6], ['tief', 0.6]]);
      return this.ball(k, away * rnd(2.8, 3.6 + 0.2 * n), pace + 0.12 * n, 0.88 - 0.09 * n * this.level);
    }

    // 5. Offener Ballwechsel. Je mehr Druck du aufgebaut hast, desto eher unterlaeuft ihm etwas.
    const press = Math.min(1, 0.45 * power + 0.5 * stretch + 0.35 * up);
    const k = this.choose([['drive', 1], ['topspin', 0.75], ['tief', 0.6 * (1 - 0.5 * press)], ['slice', 0.2 + 0.6 * press], ['winkel', 0.5 * (1 - press) + 0.1],
      ['short', 0.75 * up * up], ['high', this.gehetzt ? 1.5 * up * press : 0], ['attack', 0.5 * down]]);
    const r = Math.random(), wide = 3.9 - 1.6 * press;
    const x = k === 'short' ? rnd(-2.4, 2.4) : k === 'high' ? rnd(-1.8, 1.8) : k === 'winkel' ? away * rnd(3.6, 4.5)
      : r < 0.55 ? away * rnd(1.8, wide) : r < 0.8 ? -away * rnd(1.4, wide) : rnd(-1.2, 1.2);
    return this.ball(k, x, pace * (1 - 0.4 * press), 0.88);
  }

  // Du bist gerade gehechtet (dir: wohin). Auf die andere Seite kaemst du jetzt nicht mehr. Wie oft er das sieht, macht die Stufe aus,
  // und wer im Gruenen getroffen hat, laesst ihm weniger Zeit dafuer. Sonst spielt er dahin, wo du noch hinkommst.
  nachsetzen(b, dir, sauber) {
    if (this.focus !== 'alles' || b.ace || ['high', 'ueber', 'short'].includes(b.kind)) return b;
    const k = (this.level < 0.95 ? 0.1 : this.level > 1.05 ? 0.5 : 0.24) * (sauber ? 0.6 : 1);
    if (Math.random() < k) return { ...b, kind: b.kind === 'attack' ? 'attack' : 'drive', x: -dir * rnd(4, 4.8), fast: Math.max(0.5, b.fast) };
    return b.x * dir < 0 ? { ...b, x: b.x * 0.3 } : b;
  }

  // Ueben: eine Situation am Stueck
  practice() {
    this.side = -this.side; this.step++; this.foeStays = false;
    if (this.focus === 'hetze') return this.ball('drive', this.side * rnd(3, 3.9), 0.6, 0.9);
    if (this.focus === 'netz') return this.ball(['tief', 'short', 'volley', 'ueber', 'short', 'high'][this.step % 6], this.side * rnd(0.6, 2.4), 0.3, 1.1);
    if (this.focus === 'abwehr') return this.ball('attack', this.side * rnd(1.8, 3.5), 0.6, 0.85);
    return this.ball('high', rnd(-1.8, 1.8), 0, 1.1);
  }
}
