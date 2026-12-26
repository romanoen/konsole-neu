// The opponent. There is no fixed routine, the decision is new for every ball:
// Where am I, where are you, how good was your shot, what did I play last?
// Net attacks, passing shots, lobs and smashes result from that.
// The opponent never influences your ball.

const rnd = (a, b) => a + Math.random() * (b - a);
const sgn = () => (Math.random() < 0.5 ? -1 : 1);

// f: 0..1 speed. land/reach: meters behind the net, air: you take it out of the air
export const FOE = {
  drive: (f) => ({ t1: 0.74 - 0.14 * f, t2: 0.38 - 0.06 * f, bow: 1, land: 7.6, reach: 10.9, high: 1.0 }),
  deep: (f) => ({ t1: 0.8 - 0.12 * f, t2: 0.36, bow: 1.1, land: 9.9, reach: 12.7, high: 1.1 }),
  topspin: (f) => ({ t1: 0.88 - 0.12 * f, t2: 0.42, bow: 1.45, land: 7.9, reach: 11.6, high: 1.55 }),
  slice: () => ({ t1: 1.0, t2: 0.5, bow: 0.75, land: 7.0, reach: 9.8, high: 0.55 }),
  angleOf: (f) => ({ t1: 0.72 - 0.08 * f, t2: 0.42, bow: 1.15, land: 4.9, reach: 8.4, high: 0.95 }),
  short: () => ({ t1: 0.84, t2: 0.42, bow: 1, land: 2.7, reach: 4.8, high: 0.95 }),
  volley: () => ({ t1: 0.5, bow: 0.8, reach: 3.1, high: 1.2, air: true }),
  attack: () => ({ t1: 0.52, t2: 0.4, bow: 1, land: 6.8, reach: 12.6, high: 1.2 }),
  high: () => ({ t1: 1.12, bow: 2.1, reach: 6.6, high: 3.05, air: true }), // Invitation to smash: high and with time to swing back
  overOf: () => ({ t1: 1.25, t2: 0.5, bow: 1.25, land: 9.6, reach: 11.8, high: 1.7 }), // Lob over your head
};

// Combos: sequences of shots that throw the opponent off balance. Every further shot of the sequence makes them slower
// and more tired. A normal clean ball keeps the combo, a mistake ends it.
export class Combo {
  constructor() {
    this.isNew();
  }
  isNew() {
    this.n = 0;
    this.name = '';
    this.prior = [];
  }
  // x: where to (meters), land: meters behind the net. Returns the name of the sequence if it goes on.
  swingHit({ x, land, look, power, err }) {
    if (err > 0) {
      this.isNew();
      return '';
    }
    const s = {
        side: Math.abs(x) > 1.7 ? Math.sign(x) : 0,
        shortTap: look === 'stopShot' || land < 4.6,
        lang: look === 'lob' || land > 8.4,
        tempo: power,
        look,
      },
      [a, b] = this.prior;
    this.prior = [s, a];
    this.name = !a
      ? ''
      : a.shortTap && s.lang
        ? 'shortLong'
        : s.side && a.side && s.side !== a.side
          ? 'leftRight'
          : s.side && b?.side && s.side === a.side && b.side !== a.side
            ? 'wrongFoot'
            : a.tempo < 0.42 && s.tempo > 0.68
              ? 'paceChange'
              : '';
    if (!this.n) this.n = 1;
    else if (this.name) this.n++;
    return this.name;
  }
}

const WIDE = { angleOf: 1.25, high: 1.15, overOf: 1.2, short: 1.2 };
export class Director {
  constructor() {
    this.focus = 'everything';
    this.combo = new Combo();
    this.start(0, 1);
  }

  start(lead, level) {
    // edge: who has the upper hand right now? -1 opponent .. 1 you. Moves with every shot.
    Object.assign(this, {
      lead,
      level,
      rally: 0,
      last: [],
      side: sgn(),
      step: 0,
      foeStays: false,
      edge: 0,
      tired: 0,
      soft: 0,
      pressure: 0,
      form: rnd(-0.5, 0.5),
    });
    this.combo.isNew();
    this.comfortable = 0;
    this.rushed = false;
    if (this.focus !== 'everything') return this.practice();
    const kind = this.choose([
      ['drive', 1],
      ['topspin', 0.7],
      ['slice', 0.4],
      ['deep', 0.6],
      ['angleOf', 0.3],
    ]);
    return this.ball(kind, sgn() * rnd(0.4, 3), rnd(0, 0.35), 1.1);
  }

  // x is meant for the singles court and is stretched to the wide one here. Angled balls pull you beyond the court.
  ball(kind, x, fast = 0.3, tight = 0.85) {
    x *= WIDE[kind] || 1.28;
    this.last.unshift(kind);
    this.last.length = Math.min(this.last.length, 4);
    const help = this.lead <= -2 ? 0.12 : this.lead >= 2 ? -0.05 : 0;
    return {
      kind,
      x,
      fast: Math.min(1, fast),
      tight: tight * Math.max(0.4, 1 - 0.032 * this.rally) + help + 0.07 * Math.min(3, Math.max(0, this.combo.n - 1)),
    }; // during a combo their balls come easier
  }
  // Weighted choice. Whatever was used just now becomes less likely.
  choose(options) {
    const w = options.map(([k, v]) => Math.max(0, v) * (this.last[0] === k ? 0.35 : this.last[1] === k ? 0.65 : 1));
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) {
      r -= w[i];
      if (r <= 0) return options[i][0];
    }
    return options[0][0];
  }

  // After each of your shots: who has the upper hand now?
  shift({ err, power, stretch }) {
    this.tired += err === 0 ? 1.15 * power * power + 0.32 * Math.min(1, stretch) : 0;
    // Clean, firm shots that make the opponent run tire them out (you can see them sweat). Once it adds up, they only return the ball high.
    this.pressure =
      err === 0
        ? this.pressure +
          0.02 +
          0.17 * power +
          0.42 * Math.min(1, stretch) +
          (this.combo.name ? 0.1 + 0.1 * Math.min(4, this.combo.n) : 0)
        : Math.max(0, this.pressure - 0.3);
    // Without a single sequence they stay on their feet. And whoever always puts the ball in the middle lets them swing in peace.
    if (this.combo.name) this.rushed = true;
    if (!this.rushed) this.pressure = Math.min(this.pressure, 1);
    this.comfortable = err > 0 || this.combo.name || stretch > 0.4 ? 0 : this.comfortable + 1;
    const good = err === 0 ? -0.1 + 0.52 * power : -0.2 - 0.4 * Math.min(1, err);
    this.edge = Math.min(1, Math.max(-1, this.edge * 0.72 + good + 0.4 * (Math.min(1, stretch) - 0.35)));
  }
  // 1: fresh .. 0: exhausted, the next ball comes high
  get strength() {
    return Math.max(0, 1 - this.pressure / 1.35);
  }
  // Where do both stand? Whoever builds pressure moves into the court step by step, the other one gives way.
  get myDepth() {
    return 11.7 - 2.3 * Math.max(0, this.edge) + 1.2 * Math.max(0, -this.edge);
  }
  get foeDepth() {
    return -(11.7 - 2.0 * Math.max(0, -this.edge) + 1.3 * Math.max(0, this.edge));
  }

  // How fast does the opponent run (m/s)? They only tire when you put them under pressure.
  foeSpeed() {
    const drama = this.lead >= 2 ? 0.5 : this.lead <= -2 ? -0.6 : 0;
    return (
      1.44 *
      Math.max(3.2, 8.6 - this.tired - 0.1 * this.rally + drama + this.form) *
      this.level *
      (1 - 0.06 * Math.min(4, Math.max(0, this.combo.n - 1)))
    );
  }
  // How far do they have to stretch? Above 1: out of reach.
  stretch(foePos, end, seconds, look, tempo = this.foeSpeed()) {
    const dx = Math.abs(end.x - foePos.x),
      dz = Math.abs(end.z - foePos.z);
    const react =
      look === 'smash'
        ? this.combo.n >= 3
          ? 0.42
          : 0.3
        : look === 'volley'
          ? 0.05
          : look === 'serveBy'
            ? 0.17
            : ({ wrongFoot: 0.26, paceChange: 0.24, shortLong: 0.2 }[this.combo.name] ?? 0.15);
    const dist = Math.max(0, Math.hypot(dx, dz * 0.8) - (look === 'volley' ? 1.6 : look === 'smash' ? 0.6 : 1.3));
    const back = look === 'lob' && foePos.z > -7 ? 0.45 : 0; // running backwards is hard
    return dist / Math.max(0.12, seconds - react) / tempo + back;
  }

  // They miss as well: rarely when standing, more often when stretching or stuck in a combo
  blunder(stretch) {
    const k =
      (0.01 + 0.6 * Math.max(0, Math.min(1, stretch) - 0.4) + 0.035 * Math.min(4, Math.max(0, this.combo.n - 1))) *
      (this.level < 0.95 ? 1.2 : this.level > 1.05 ? 0.6 : 0.9);
    return Math.random() < k ? (Math.random() < 0.5 ? 'netTouch' : 'lang') : null;
  }

  // Their reply. look/err/power/land: your shot, foe/me: positions at the hit.
  // Only somebody with a reason comes to the net: a ball of the other one that was too short,
  // or a drop shot. At the net the point is then decided within one or two shots.
  reply({ look, stretch, err = 0, power = 0.5, land = 8, foe, me, wrist = false }) {
    if (this.focus !== 'everything') return this.practice();
    const meNet = me.z < 6.8,
      foeNet = foe.z > -6.5,
      up = Math.max(0, this.edge),
      down = Math.max(0, -this.edge);
    const away = me.x > 0.4 ? -1 : me.x < -0.4 ? 1 : sgn(); // the side where you are not
    const pace = 0.3 + 0.35 * down + 0.02 * this.rally;
    const weak =
      look === 'rescue' ||
      err > 0.45 ||
      (power < 0.16 && !['stopShot', 'lob', 'volley'].includes(look)) ||
      (look === 'lob' && !foeNet && stretch < 0.5) ||
      (land < 5.4 && !['stopShot', 'volley', 'smash', 'serveBy'].includes(look));
    this.foeStays = false;
    // No good opponent puts up with several soft balls in a row: then they outplay you.
    this.soft = wrist ? this.soft + 0.8 : weak ? this.soft + 0.45 : Math.max(0, this.soft - 1);
    if (this.level >= 0.95 && this.soft >= 3 && !meNet && Math.random() < 0.15 * this.soft)
      return { ...this.ball('attack', (me.x > 0 ? -1 : 1) * rnd(3.7, 4.0), 1, 1), ace: true };

    if (this.pressure >= 1.35 && err === 0 && look !== 'smash' && !foeNet) {
      this.pressure = 0;
      return this.ball('high', rnd(-1.6, 1.6), 0, 1.15);
    }

    // 1. You are at the net because they were too short: they are at the back and need an idea
    if (meNet) {
      if (stretch > 0.55)
        return this.ball(
          this.choose([
            ['high', 1.6],
            ['overOf', 0.6],
          ]),
          rnd(-1.8, 1.8),
          0.1,
          1,
        ); // only high now
      const k = this.choose([
        ['isOver', 1 + (weak ? 0.8 : 0)],
        ['overOf', 0.8],
        ['high', 0.6],
      ]);
      if (k === 'isOver') return { ...this.ball('volley', away * rnd(1.8, 2.9), 0, 0.95), fast: 0.9 }; // Passing shot
      return this.ball(k, rnd(-2.2, 2.2), 0.3, 1);
    }

    // 2. They are in trouble, or you smashed: they scrape the ball back somehow
    if (look === 'smash' && stretch < 0.25) return this.ball('attack', away * rnd(1.8, 3.4), 0.6, 0.8); // right at them: counter
    if (stretch > 0.6 || look === 'smash') {
      const k = this.choose([
        ['high', 2.4],
        ['short', 0.7],
        ['slice', 0.35],
        ['overOf', 0.1],
      ]); // short: their mistake, you can move forward
      return this.ball(k, rnd(-2.6, 2.6) * (k === 'high' ? 0.7 : 1), 0.1, 1);
    }

    // 3. They are at the net (your ball was too short or a drop shot) and you neither passed nor lobbed them
    if (foeNet) {
      const k = this.choose([
        ['angleOf', 1 + down],
        ['deep', 0.9],
        ['short', 0.35 + 0.5 * up],
      ]); // Volley: finish it, or leave it too short
      this.foeStays = weak; // they only stay if another weak ball comes
      return this.ball(k, k === 'short' ? rnd(-2, 2) : away * rnd(2.6, k === 'angleOf' ? 4.4 : 3.6), 0.35, 0.82);
    }

    // 4. Your ball was a mistake, too short or too soft: they attack it and move up
    if (weak) {
      const k = this.choose([
        ['attack', (0.3 + down) * (this.level < 0.95 ? 0.3 : this.level > 1.05 ? 1.4 : 0.8)],
        ['angleOf', 0.5],
        ['deep', 0.7],
        ['drive', 0.9],
      ]);
      this.foeStays = (land < 7 || look === 'rescue') && k !== 'drive' && Math.random() < 0.3 + 0.5 * down;
      return this.ball(
        k,
        (Math.random() < 0.78 ? away : -away) * (k === 'angleOf' ? rnd(3.7, 4.5) : rnd(2, 3.7)),
        pace + 0.2,
        0.83,
      );
    }

    // They stand comfortably: they look for the corners and get faster the more often they may. On easy they do not.
    if (this.comfortable >= 2 && this.level >= 0.95) {
      const n = Math.min(4, this.comfortable - (this.level > 1.05 ? 0 : 1)),
        k = this.choose([
          ['angleOf', 1],
          ['drive', 0.8],
          ['topspin', 0.6],
          ['deep', 0.6],
        ]);
      return this.ball(k, away * rnd(2.8, 3.6 + 0.2 * n), pace + 0.12 * n, 0.88 - 0.09 * n * this.level);
    }

    // 5. Open rally. The more pressure you have built up, the more likely they make a mistake.
    const press = Math.min(1, 0.45 * power + 0.5 * stretch + 0.35 * up);
    const k = this.choose([
      ['drive', 1],
      ['topspin', 0.75],
      ['deep', 0.6 * (1 - 0.5 * press)],
      ['slice', 0.2 + 0.6 * press],
      ['angleOf', 0.5 * (1 - press) + 0.1],
      ['short', 0.75 * up * up],
      ['high', this.rushed ? 1.5 * up * press : 0],
      ['attack', 0.5 * down],
    ]);
    const r = Math.random(),
      wide = 3.9 - 1.6 * press;
    const x =
      k === 'short'
        ? rnd(-2.4, 2.4)
        : k === 'high'
          ? rnd(-1.8, 1.8)
          : k === 'angleOf'
            ? away * rnd(3.6, 4.5)
            : r < 0.55
              ? away * rnd(1.8, wide)
              : r < 0.8
                ? -away * rnd(1.4, wide)
                : rnd(-1.2, 1.2);
    return this.ball(k, x, pace * (1 - 0.4 * press), 0.88);
  }

  // You have just dived (dir: where to). You could not get to the other side now. How often they see that depends on the level,
  // and whoever hit in the green leaves them less time for it. Otherwise they play to where you can still get.
  pressOn(b, dir, cleanName) {
    if (this.focus !== 'everything' || b.ace || ['high', 'overOf', 'short'].includes(b.kind)) return b;
    const k = (this.level < 0.95 ? 0.1 : this.level > 1.05 ? 0.5 : 0.24) * (cleanName ? 0.6 : 1);
    if (Math.random() < k)
      return {
        ...b,
        kind: b.kind === 'attack' ? 'attack' : 'drive',
        x: -dir * rnd(4, 4.8),
        fast: Math.max(0.5, b.fast),
      };
    return b.x * dir < 0 ? { ...b, x: b.x * 0.3 } : b;
  }

  // Practice: one situation again and again
  practice() {
    this.side = -this.side;
    this.step++;
    this.foeStays = false;
    if (this.focus === 'rush') return this.ball('drive', this.side * rnd(3, 3.9), 0.6, 0.9);
    if (this.focus === 'netTouch')
      return this.ball(
        ['deep', 'short', 'volley', 'overOf', 'short', 'high'][this.step % 6],
        this.side * rnd(0.6, 2.4),
        0.3,
        1.1,
      );
    if (this.focus === 'defend') return this.ball('attack', this.side * rnd(1.8, 3.5), 0.6, 0.85);
    return this.ball('high', rnd(-1.8, 1.8), 0, 1.1);
  }
}
