// Texas Hold'em without graphics. A card is a number from 0 to 51: rank = number >> 2 (0 is the two, 12 the ace), suit = number & 3.
export const RANK_OF = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'],
  HUE_OF = ['♠', '♥', '♦', '♣'];

const street = (m) => {
  m = (m << 1) | ((m >> 12) & 1);
  for (let i = 13; i >= 4; i--) if (((m >> (i - 4)) & 31) === 31) return i - 1;
  return -1;
};
const points = (kind, ...k) => {
  let p = kind;
  for (let i = 0; i < 5; i++) p = p * 16 + (k[i] ?? 0);
  return p;
};
/** Best hand out of 2 to 7 cards as a number. Higher wins, equal is shared. */
export function valuesOf(cards) {
  const n = new Array(13).fill(0),
    f = [0, 0, 0, 0],
    count = [0, 0, 0, 0];
  let m = 0;
  for (const c of cards) {
    const r = c >> 2,
      s = c & 3;
    n[r]++;
    f[s] |= 1 << r;
    count[s]++;
    m |= 1 << r;
  }
  const fl = count.findIndex((x) => x >= 5),
    high = (maskOf, k, without = []) => {
      const a = [];
      for (let r = 12; r >= 0 && a.length < k; r--) if ((maskOf >> r) & 1 && !without.includes(r)) a.push(r);
      return a;
    };
  if (fl >= 0) {
    const s = street(f[fl]);
    if (s >= 0) return points(8, s);
  }
  const v = [],
    d = [],
    p = [];
  for (let r = 12; r >= 0; r--) {
    if (n[r] === 4) v.push(r);
    else if (n[r] === 3) d.push(r);
    else if (n[r] === 2) p.push(r);
  }
  if (v.length) return points(7, v[0], ...high(m, 1, [v[0]]));
  if (d.length && (d.length > 1 || p.length)) return points(6, d[0], Math.max(d[1] ?? -1, p[0] ?? -1));
  if (fl >= 0) return points(5, ...high(f[fl], 5));
  const s = street(m);
  if (s >= 0) return points(4, s);
  if (d.length) return points(3, d[0], ...high(m, 2, [d[0]]));
  if (p.length > 1) return points(2, p[0], p[1], ...high(m, 1, [p[0], p[1]]));
  if (p.length) return points(1, p[0], ...high(m, 3, [p[0]]));
  return points(0, ...high(m, 5));
}
/** Takes the number from valuesOf apart again: what kind of hand it is and its two most important ranks */
export function describe(p) {
  const ranks = [];
  for (let i = 0; i < 5; i++) {
    ranks.unshift(p % 16);
    p = Math.floor(p / 16);
  }
  const [first, second] = ranks;
  return { hand: p === 8 && first === 12 ? 'royalFlush' : HAND_KINDS[p], first, second };
}
const HAND_KINDS = [
  'highCard',
  'pair',
  'twoPairs',
  'threeOfAKind',
  'straight',
  'flush',
  'fullHouse',
  'fourOfAKind',
  'straightFlush',
];
export function shuffle(random = Math.random) {
  const a = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A table. Every action returns a list of events that the TV shows one after the other. The last one is the next turn, the end of the hand or the end of the game. */
export class Table {
  constructor(names, { chips = 1000, blind = 20, random = Math.random, humans = [0] } = {}) {
    this.humans = new Set(humans); // when all humans are out the game is over
    this.randomOf = random;
    this.blind = blind;
    this.nr = 0;
    this.dealer = -1;
    this.player = names.map((name, i) => ({
      i,
      name,
      chips,
      cards: [],
      stake: 0,
      overall: 0,
      folded: true,
      gone: false,
      hasActed: false,
    }));
  }
  nextOne(i, counts) {
    for (let k = 1; k <= this.player.length; k++) {
      const s = this.player[(i + k) % this.player.length];
      if (counts(s)) return s.i;
    }
    return -1;
  }
  get joined() {
    return this.player.filter((s) => !s.folded);
  }
  get pot() {
    return this.player.reduce((a, s) => a + s.overall, 0);
  }
  setAll(s, betAmount) {
    const b = Math.min(betAmount, s.chips);
    s.chips -= b;
    s.stake += b;
    s.overall += b;
    return b;
  }

  newHand() {
    this.nr++;
    if (this.nr > 1 && this.nr % 6 === 1) this.blind = Math.min(400, this.blind * 2); // so a game does not take forever
    const here = (s) => !s.gone;
    for (const s of this.player) Object.assign(s, { cards: [], stake: 0, overall: 0, folded: s.gone, hasActed: false });
    this.deck = shuffle(this.randomOf);
    this.plank = [];
    this.raised = 0;
    this.dealer = this.nextOne(this.dealer, here);
    const asDuel = this.player.filter(here).length === 2,
      kl = asDuel ? this.dealer : this.nextOne(this.dealer, here),
      gr = this.nextOne(kl, here),
      e = [{ kind: 'hand', nr: this.nr, dealer: this.dealer, blind: this.blind }];
    e.push(
      { kind: 'blind', i: kl, betAmount: this.setAll(this.player[kl], this.blind / 2) },
      { kind: 'blind', i: gr, betAmount: this.setAll(this.player[gr], this.blind) },
    );
    for (let r = 0; r < 2; r++)
      for (let k = 1; k <= this.player.length; k++) {
        const s = this.player[(this.dealer + k) % this.player.length];
        if (here(s)) s.cards.push(this.deck.pop());
      }
    e.push({ kind: 'dealOut' });
    this.upright = this.blind;
    this.stride = this.blind;
    this.onTurn = gr;
    return this.goOn(e);
  }
  optionList(i) {
    const s = this.player[i],
      callBet = Math.min(s.chips, this.upright - s.stake),
      max = s.stake + s.chips,
      opponents = this.player.some((x) => x !== s && !x.folded && x.chips > 0);
    return { callBet, max, min: Math.min(max, this.upright + this.stride), mayRaise: opponents && max > this.upright };
  }
  /** what: fold, call (also check), raise to an amount for this round */
  handle(i, what, betAmount = 0) {
    if (i !== this.onTurn) return null;
    const s = this.player[i],
      o = this.optionList(i),
      e = [];
    if (what === 'raiseBet' && !o.mayRaise) what = 'callBet';
    if (what === 'foldHand') {
      s.folded = true;
      e.push({ kind: 'actionFor', i, what: 'folds' });
    } else if (what === 'raiseBet') {
      const open = Math.max(o.min, Math.min(o.max, Math.round(betAmount))),
        more = open - this.upright;
      this.setAll(s, open - s.stake);
      if (more > 0) {
        this.stride = Math.max(this.stride, more);
        this.upright = open;
        this.raised++;
        for (const x of this.player) x.hasActed = false;
      }
      e.push({ kind: 'actionFor', i, what: s.chips ? 'raises' : 'allIn', betAmount: open });
    } else {
      const b = this.setAll(s, o.callBet);
      e.push({
        kind: 'actionFor',
        i,
        what: b === 0 ? 'checks' : s.chips ? 'calls' : 'allIn',
        betAmount: s.stake,
      });
    }
    s.hasActed = true;
    return this.goOn(e);
  }
  goOn(e) {
    if (this.joined.length === 1) return this.won(e);
    const open = (s) => !s.folded && s.chips > 0 && (!s.hasActed || s.stake < this.upright),
      can = this.player.filter((s) => !s.folded && s.chips > 0);
    // Whoever is the only one with chips left and has nothing more to pay does not have to decide any more
    const n = this.nextOne(this.onTurn, open),
      alone =
        can.length <= 1 &&
        can.every((s) => s.stake >= Math.max(...this.joined.filter((x) => x !== s).map((x) => x.stake)));
    if (n >= 0 && !alone) {
      this.onTurn = n;
      e.push({ kind: 'tug', i: n });
      return e;
    }
    if (this.player.some((s) => s.stake)) e.push({ kind: 'collect' });
    for (const s of this.player) {
      s.stake = 0;
      s.hasActed = false;
    }
    if (this.plank.length === 5) return this.reveal(e);
    this.deck.pop();
    const isNew = this.plank.length ? 1 : 3;
    for (let k = 0; k < isNew; k++) this.plank.push(this.deck.pop());
    e.push({ kind: 'plank', cards: [...this.plank], isNew });
    this.upright = 0;
    this.stride = this.blind;
    this.raised = 0;
    this.onTurn = this.dealer;
    return this.goOn(e);
  }
  won(e) {
    if (this.player.some((s) => s.stake)) e.push({ kind: 'collect' });
    const s = this.joined[0],
      b = this.pot;
    s.chips += b;
    for (const x of this.player) x.stake = x.overall = 0;
    e.push({ kind: 'win', winners: [{ i: s.i, betAmount: b }], hand: 0 });
    return this.endingOf(e);
  }
  reveal(e) {
    const value = new Map(this.joined.map((s) => [s, valuesOf([...s.cards, ...this.plank])]));
    e.push({
      kind: 'pointing',
      who: this.joined.map((s) => ({ i: s.i, cards: s.cards, hand: value.get(s) })),
    });
    // Main pot and side pots: everybody can only win from each other what they have paid in themselves
    const tiers = [...new Set(this.player.filter((s) => s.overall).map((s) => s.overall))].sort((a, b) => a - b),
      plus = new Map();
    let prior = 0,
      bestOne = 0;
    for (const st of tiers) {
      const pot = this.player.reduce((a, s) => a + Math.max(0, Math.min(s.overall, st) - prior), 0),
        payer = this.player.filter((s) => s.overall >= st),
        into = payer.filter((s) => !s.folded);
      prior = st;
      if (payer.length === 1) {
        payer[0].chips += pot;
        continue;
      } // the part nobody called goes back
      const who = into.length ? into : this.joined,
        m = Math.max(...who.map((s) => value.get(s))),
        winner = who
          .filter((s) => value.get(s) === m)
          .sort(
            (a, b) =>
              ((a.i - this.dealer - 1 + 8) % this.player.length) - ((b.i - this.dealer - 1 + 8) % this.player.length),
          );
      bestOne = Math.max(bestOne, m);
      const part = Math.floor(pot / winner.length);
      winner.forEach((s, k) => {
        const b = part + (k < pot - part * winner.length ? 1 : 0);
        s.chips += b;
        plus.set(s, (plus.get(s) || 0) + b);
      });
    }
    for (const s of this.player) s.stake = s.overall = 0;
    e.push({
      kind: 'win',
      winners: [...plus].map(([s, betAmount]) => ({ i: s.i, betAmount })),
      hand: bestOne,
    });
    return this.endingOf(e);
  }
  endingOf(e) {
    this.onTurn = -1;
    for (const s of this.player)
      if (!s.gone && s.chips === 0) {
        s.gone = true;
        e.push({ kind: 'leave', i: s.i });
      }
    const here = this.player.filter((s) => !s.gone);
    e.push(
      here.length === 1 || here.every((s) => !this.humans.has(s.i))
        ? { kind: 'over', victory: !this.player[0].gone, winner: here.length === 1 ? here[0].i : -1 }
        : { kind: 'handDone' },
    );
    return e;
  }
}

/** Share of hands won against that many random opponents, by trial */
export function chance(cards, plank, opponents, random = Math.random, n = 140) {
  const gone = new Set([...cards, ...plank]),
    rest = [];
  for (let c = 0; c < 52; c++) if (!gone.has(c)) rest.push(c);
  let g = 0;
  const needs = 5 - plank.length + opponents * 2;
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < needs; i++) {
      const j = i + Math.floor(random() * (rest.length - i));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    const b = [...plank, ...rest.slice(opponents * 2, needs)],
      self = valuesOf([...cards, ...b]);
    let countdownBox = 1,
      ok = true;
    for (let q = 0; q < opponents; q++) {
      const w = valuesOf([rest[q * 2], rest[q * 2 + 1], ...b]);
      if (w > self) {
        ok = false;
        break;
      }
      if (w === self) countdownBox++;
    }
    if (ok) g += 1 / countdownBox;
  }
  return g / n;
}
/** Decision of a computer opponent. It only knows its own cards. courage: likes to bet, relaxed: likes to call (0 to 1 each) */
export function ponder(t, i, { courage = 0.5, relaxed = 0.5 } = {}) {
  const s = t.player[i],
    z = t.randomOf,
    o = t.optionList(i),
    opponents = t.joined.length - 1,
    e = chance(s.cards, t.plank, opponents, z),
    pot = t.pot,
    fairly = 1 / (opponents + 1),
    round = (x) => Math.round(x / (t.blind / 2)) * (t.blind / 2),
    open = (x) => ['raiseBet', round(t.upright + Math.max(t.stride, pot * x))];
  if (o.callBet === 0) {
    if (o.mayRaise && ((e > fairly * 1.4 && z() < 0.45 + courage * 0.4) || z() < 0.07 * courage))
      return open(0.35 + z() * 0.45);
    return ['callBet'];
  }
  const price = o.callBet / (pot + o.callBet),
    share = o.callBet / (s.chips + s.stake);
  if (o.mayRaise && t.raised < 3 && e > Math.max(0.64 - courage * 0.1, fairly * 1.55) && z() < 0.35 + courage * 0.35)
    return e > 0.8 && z() < 0.25 ? ['raiseBet', o.max] : open(0.5 + z() * 0.5);
  if (e > price + 0.03 - relaxed * 0.07 + (share > 0.4 ? 0.1 - relaxed * 0.05 : 0)) return ['callBet'];
  return o.callBet <= t.blind && z() < 0.25 + relaxed * 0.45 ? ['callBet'] : ['foldHand'];
}
