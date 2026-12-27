// Your shot. There is NO chance here: same swing, same result.
// Pure computation without graphics.
//
// Risk comes from three things that you decide yourself:
//   Timing   in the green ring the ball flies exactly where you aim
//   Power    comes from the whole arm. The harder, the less it forgives inexact timing
//   Target   close to the line there is little room for inaccuracy
// Too early: the ball gets long and drifts across. Too late: net or drifting outwards.

// reaction: every ball leaves you at least this many real seconds, after subtracting the delay of the TV (see giveTime)
export const LEVELS = {
  relaxed: { win: 1.5, foe: 0.8, reaction: 1.05 },
  normal: { win: 1.1, foe: 0.97, reaction: 0.95 },
  proLevel: { win: 0.8, foe: 1.1, reaction: 0.85 },
};
export const FREE = 0.07,
  LIMIT = 0.25;
export const FREE_TIMED = 0.16,
  LIMIT_TIMED = 0.31; // the ring is wider when aiming by timing
// Seconds: green range, edge
export const WIDTH_REACH = 4.7; // this far from the middle goes a ball aimed all the way out
export const LINE = { x: 5.485, fieldView: 4.115, z: 11.885, t: 6.4, gift: 0.2 }; // Lines: play is always on the wide doubles court. field: width, t: depth of the service boxes. Up to 20 cm outside the ball still lands on the line

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// How strongly inexact timing affects each kind of shot
const RISK = {
  drive: { pull: 1.45, long: 4.0, net: 1.0 },
  topspin: { pull: 1.15, long: 1.6, net: 0.62 }, // the safe hard shot
  slice: { pull: 1.0, long: 1.3, net: 0.8 },
  lob: { pull: 0.9, long: 2.4, net: 0 },
  stopShot: { pull: 0.9, long: 1.0, net: 1.1 },
  serveBy: { pull: 0.6, long: 0, net: 0 },
  smash: { pull: 2.0, long: 5.0, net: 1.2 },
  volley: { pull: 1.6, long: 0, net: 1.0 },
};

// t1/t2: seconds until bounce/hitting point, bow: arc, land/reach: meters behind the net,
// high: height at the hitting point, air: taken out of the air
export const MINE = {
  drive: (p) => ({
    t1: 1.18 - 0.8 * p,
    t2: 0.52 - 0.27 * p,
    bow: 1.1 - 0.1 * p,
    land: 5.9 + 3.4 * p,
    reach: 10.4 + p,
    high: 1.0,
  }),
  topspin: (p) => ({
    t1: 1.25 - 0.76 * p,
    t2: 0.45 - 0.22 * p,
    bow: 1.4,
    land: 6.3 + 3.2 * p,
    reach: 10.8 + 0.6 * p,
    high: 1.2 + 0.5 * p,
  }),
  slice: (p) => ({ t1: 1.35 - 0.5 * p, t2: 0.62, bow: 0.75, land: 5.8 + 2.6 * p, reach: 10.4, high: 0.5 }),
  lob: (p) => ({ t1: 1.35 + 0.3 * p, t2: 0.6, bow: 1.1, land: 7.2 + 2.6 * p, reach: 11.4, high: 1.9 }),
  stopShot: () => ({ t1: 0.95, t2: 0.55, bow: 1, land: 2.4, reach: 4.2, high: 0.45 }),
  // Serve: hit at the highest point it becomes a rocket
  serveBy: (p) => ({
    t1: 1.15 - 0.72 * p,
    t2: 0.5 - 0.22 * p,
    bow: 1,
    land: 5.0 + 1.1 * p,
    reach: 11.2,
    high: 1.05 + 0.25 * p,
  }),
  rescue: () => ({ t1: 1.25, t2: 0.55, bow: 1.2, land: 5.6, reach: 8.6, high: 1.9 }),
  volley: (p) => ({ t1: 0.66 - 0.3 * p, bow: 0.8, reach: 3.1, high: 1.2, air: true }),
  smash: (p) => ({
    t1: 0.52 - 0.28 * p,
    t2: 0.36 - 0.14 * p,
    bow: 1,
    land: 5.4 + 2.6 * p,
    reach: 11.2,
    high: 1.5 + 0.4 * p,
  }),
};

// Shortest flight of your ball from racket to racket in real seconds, see giveTime in flight.js
export function flightTime({ type, power = 0.5, air, hot }) {
  if (type === 'smash') return 1;
  if (type === 'serveBy') return hot ? 1.3 : 1.45;
  if (air) return 0.65;
  return 1.5 - 0.5 * power; // you see and feel how hard it was
}

// In the green ring only your swing steers. Only outside of it does the ball drift: too early across, too late outwards.
// in:   type, power 0..1, wrist (only flicked), dt seconds (< 0 too early), aim -1..1 (right is positive),
//        side 1/-1 (which side the ball is on), high, volley, fire, win
// out:  look, x, c (flight data), err 0..1.5, fault null|'side'|'long'|'net', roller, line
export function playerShot({
  type,
  power,
  dt,
  aim,
  side,
  high,
  volley,
  fire,
  win,
  wrist,
  time = false,
  toss = null,
  combo = 0,
}) {
  // Serve: toss = { target: 1 right, -1 left service box, attempt }. Hit at the very top it becomes a rocket. Further off it
  // gets slower, but it always lands in the box. The second attempt is softer.
  if (toss) {
    const gone = Math.abs(dt),
      precise = gone < 0.08 * win;
    const p = precise
      ? Math.max(0.85, Math.min(1, power + 0.35))
      : Math.min(toss.attempt === 2 ? 0.5 : 0.62, Math.max(0.2, power)) *
        (1 - 0.4 * Math.min(1, (gone - 0.08 * win) / 0.25));
    return {
      look: 'serveBy',
      x: toss.target * 2.1 + aim * 1.55,
      c: MINE.serveBy(p),
      power: p,
      raw: p,
      err: 0,
      fault: null,
      roller: false,
      line: false,
      side,
      over: 0,
      rocketServe: precise,
    };
  }
  if (high && type !== 'lob') {
    type = 'smash';
    power = Math.max(power, 0.45);
  } // high ball: every forward swing is a smash
  else if (type === 'smash') {
    type = 'drive';
  }
  // Only from the wrist: the ball gets over, but without pressure and hardly aimed.
  if (wrist) {
    power = Math.min(power, 0.2);
    aim *= 0.45;
    fire = false;
  }
  if (fire && type !== 'lob' && type !== 'stopShot') power = Math.min(1, power + 0.3);
  if (combo >= 3 && type === 'smash') power = Math.min(1, power + 0.15);

  const free = (time ? FREE_TIMED : FREE) * win,
    limit = (time ? LIMIT_TIMED : LIMIT) * win;
  const err = clamp((Math.abs(dt) - free) / (limit - free), 0, 1.5);
  const early = dt < 0,
    sign = Math.sign(dt);

  // Clearly off, but swung gently: the ball still gets over as a high emergency shot.
  if (err > 1 && power < 0.4 && !volley) {
    return { look: 'rescue', x: aim * 1.6, c: MINE.rescue(), power, err, fault: null, roller: false, line: false };
  }
  const look = volley && !['lob', 'stopShot'].includes(type) ? 'volley' : type;
  // Hit outside the ring: clearly less pressure at once, higher and shorter.
  // But the risk stays as big as your speed.
  const quality = err === 0 ? 1 : 0.62 - 0.4 * Math.min(1, err);
  const r = RISK[look],
    c = MINE[look](power * quality);
  if (err > 0) {
    c.t1 += 0.1 + 0.28 * Math.min(1, err);
    c.bow *= 1.25;
    if (!c.air) c.land -= 1.1;
    if (look === 'smash') c.high = 1.5;
  }
  let x = aim * (look === 'volley' ? 2.9 : look === 'stopShot' ? 3.4 : WIDTH_REACH) + side * sign * err * r.pull * 1.33;
  let fault = null,
    roller = false;

  if (early) c.land = (c.land || 0) + err * r.long * (0.35 + 0.65 * power);
  else {
    const net = err * r.net * (0.4 + 0.6 * power);
    if (net > 0.74) fault = 'netTouch';
    else if (net > 0.7) roller = true;
  }
  const maxX = look === 'volley' ? 4.5 : LINE.x;
  if (!fault && Math.abs(x) > maxX + LINE.gift) fault = 'side';
  if (!fault && !c.air && c.land > LINE.z + LINE.gift) fault = 'lang';
  if (!fault) {
    x = clamp(x, -maxX, maxX);
    if (!c.air) c.land = Math.min(c.land, LINE.z);
  } // given means: you also see it on the line
  if (!c.air) c.reach = Math.max(c.reach, c.land + 1.6);
  const line = !fault && !c.air && (Math.abs(x) > LINE.x - 0.12 || c.land > LINE.z - 0.15);
  return {
    look,
    x,
    c,
    power: power * (err === 0 ? 1 : quality),
    raw: power,
    err,
    fault,
    roller,
    line,
    side: sign,
    over: Math.max(Math.abs(x) - LINE.x, (c.land || 0) - LINE.z),
  };
}

// Aiming by timing, as known from consoles: hit early, the racket has already come around far, the ball
// goes across the court. Hit late it goes to the other side. side: 1 ball right of the body, -1 left.
export function timedAim(dt, breadth, side) {
  return snapTo(clamp(dt / (0.1 * breadth), -1, 1)) * (side < 0 ? -1 : 1);
}
const ZONES = [-0.78, 0, 0.78];
// A little help: the ball is pulled to the nearest zone (left, middle, right), so trembling does not matter.
// No jump at the border between two zones.
function snapTo(a) {
  const z = ZONES.reduce((p, q) => (Math.abs(q - a) < Math.abs(p - a) ? q : p));
  return clamp(a + (z - a) * 0.5 * Math.max(0, 1 - Math.abs(z - a) / 0.39), -1, 1);
}
// Aiming by swing: where do you aim? The whole arc of your swing counts: where it comes from and how far it goes.
// Pulled further to the left the ball goes left, stopped earlier or pulled to the right it goes right.
// Same swing, same target.
const PRIOR = 0.5 / 30; // without your own values: 30 degrees more in the arc bring the ball almost to the line
export class AimScale {
  constructor(saved) {
    const ok = saved && [saved.a, saved.b, saved.vh, saved.rh].every(Number.isFinite);
    this.a = ok ? saved.a : PRIOR;
    this.b = ok ? saved.b : PRIOR; // weight of the start and the end of the arc
    this.centre = { vh: ok ? saved.vh : -5, rh: ok ? saved.rh : 5 }; // this is what a straight ball looks like for you
    this.practiceSwings = [];
  }
  get scoreState() {
    return { a: this.a, b: this.b, vh: this.centre.vh, rh: this.centre.rh };
  }
  rawData(side, swingPath) {
    return clamp(this.a * swingPath.from + this.b * swingPath.until - (this.a + this.b) * this.centre[side], -1.6, 1.6);
  }
  // One shot at a target zone. Middle and weights are recomputed from all of them together (least squares with prior knowledge).
  learn(side, swingPath, target) {
    this.practiceSwings.push({ side: side, ...swingPath, target: target });
    if (this.practiceSwings.length > 24) this.practiceSwings.shift();
    const P = this.practiceSwings,
      F = P.map((p) => [p.side === 'vh' ? 1 : 0, p.side === 'rh' ? 1 : 0, p.from / 60, p.until / 60]);
    const prior = [-2 * PRIOR * -5, -2 * PRIOR * 5, PRIOR * 60, PRIOR * 60],
      fixed = [0.02, 0.02, 0.9, 0.9]; // middle free, weights close to the prior knowledge
    const M = fixed.map((x, i) => fixed.map((_, j) => (i === j ? x : 0) + F.reduce((s, f) => s + f[i] * f[j], 0))),
      y = fixed.map((x, i) => x * prior[i] + F.reduce((s, f, n) => s + f[i] * P[n].target, 0));
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++)
        if (j !== i) {
          const q = M[j][i] / M[i][i];
          for (let k = i; k < 4; k++) M[j][k] -= q * M[i][k];
          y[j] -= q * y[i];
        }
    let [v, h, a, b] = y.map((x, i) => x / M[i][i]);
    a /= 60;
    b /= 60;
    // Whoever ignored the zones gets the normal controls with their own middle
    if (a + b < PRIOR * 0.9 || a < -0.004 || b < -0.004) {
      a = b = PRIOR;
      const m = (q) => {
        const L = P.filter((p) => p.side === q);
        return L.length ? -L.reduce((s, p) => s + a * p.from + b * p.until, 0) / L.length : null;
      };
      v = m('vh') ?? v;
      h = m('rh') ?? h;
    }
    this.a = a;
    this.b = b;
    const n = { vh: P.filter((p) => p.side === 'vh').length, rh: P.filter((p) => p.side === 'rh').length };
    if (n.vh) this.centre.vh = -v / (a + b);
    if (n.rh) this.centre.rh = -h / (a + b);
  }
  // -1 left .. 1 right
  rate(shape, swingPath) {
    const side = shape.ccw === true ? 'vh' : shape.ccw === false ? 'rh' : null;
    if (shape.kind === 'above' || shape.kind === 'below' || !side || !swingPath)
      return clamp((Number(shape.heading) || 0) / 42, -1, 1); // overhead and from below: directly the direction you hit
    const x = this.rawData(side, swingPath);
    // The compass drifts slowly: the middle follows very gently when all balls slip to the same side
    this.centre[side] += clamp(x, -1, 1) * 0.15;
    return snapTo(clamp(x, -1, 1));
  }
}
