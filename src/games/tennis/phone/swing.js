// Evaluates the motion data of the phone.
//
// Imagined racket: you hold the phone at the bottom, its top edge is the
// racket head (axis y), the screen is the racket face (axis z).
//
// Messages per swing:
//   onSwing(id)         as soon as the racket swings off forwards. Swinging back does not count.
//   onShape(id, shape)  right after the fastest point. shape.sinceT says how many ms ago that was:
//                       This is the hitting point, the timing is measured there.
//   onTarget(id, path)  a few hundredths later, when the swing fades: from where to where it went.
//                       The target comes from that. The arc as a whole is much calmer than a single point.

// Detection can be tuned here (angles in degrees, speed in degrees/s).
import { t } from '@console/i18n';

export const TUNE = {
  topspinAb: 20,
  rollOff: 75, // head rises at least this steeply
  lobAb: 58, // even steeper: lob
  sliceAb: -27, // head falls at least this steeply
  lateral: 0.58, // share of sideways rotation, below: scooping or overhead
  clearlySideways: 0.7, // share of sideways rotation, above: never overhead or from below
  gentleUntil: 0.3, // drop shot if the power stays below
  wrist: 0.2, // lever in meters: up to here it is only the wrist
  measureTime: 420, // evaluated by then at the latest, even if you are still getting faster (ms)
  foremost: 0.3, // this much of the movement must go towards the TV, otherwise it is swinging back
  peakPoint: 0.92, // if the speed falls below this, the fastest point has passed
};

// What "relaxed" and "full" mean for you. Measured during calibration.
//   tempo, tempoFull: rotation speed relaxed and full in degrees/s, leverArm: distance to the pivot in m, backswing: degrees
export const STANDARD = { tempo: 550, tempoFull: 1100, leverArm: 0.4, backswing: 95, seated: false };

// Without calibration: start with average values, the rest is learned from the first balls.
export const newForm = () => ({ ...STANDARD, swingThreshold: 240, auto: true, v: STANDING });

export const STANDING = 3; // older calibrations were measured differently and no longer count
const WHEEL = Math.PI / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// "Up" as seen by the phone, from the orientation angles.
export function upInDevice(beta, gamma) {
  const cb = Math.cos(beta * WHEEL),
    sb = Math.sin(beta * WHEEL);
  return [-cb * Math.sin(gamma * WHEEL), sb, cb * Math.cos(gamma * WHEEL)];
}

const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const axisQ = (i, deg) => {
  const q = [0, 0, 0, Math.cos((deg * WHEEL) / 2)];
  q[i] = Math.sin((deg * WHEEL) / 2);
  return q;
};
function rotate(q, v) {
  const r = mul(mul(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]]);
  return [r[0], r[1], r[2]];
}

// Four shots, each with its pattern: where the racket comes from (3), where it moves at the fastest point
// (3) and how much it turns sideways (1). Directions: right, forward, up.
// During calibration the phone learns your own patterns. Whatever you skip is filled in from these.
const PATTERN = {
  above: [0.15, -0.4, 0.9, 0, 0.8, -0.6, 0],
  below: [0.1, -0.45, -0.88, 0, 0.93, 0.35, 0],
  vh: [0.85, -0.5, 0, -0.25, 0.95, 0.1, 1],
};
const WEIGHT = [1, 0.5, 1.2, 0.5, 0.3, 0.7, 1];
const mirror = (m) => m.map((x, i) => (i === 0 || i === 3 || i === 6 ? -x : x));
export function complement(m, lefty = false) {
  m ||= {};
  const vh = m.vh || (m.rh ? mirror(m.rh) : lefty ? mirror(PATTERN.vh) : PATTERN.vh);
  return { vh, rh: m.rh || mirror(vh), above: m.above || PATTERN.above, below: m.below || PATTERN.below };
}
const spacing = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + WEIGHT[i] * (x - b[i]) ** 2, 0));

// The fastest point lies between two measurements, and they tremble. Therefore: fit an arc through all values
// around the peak and take its vertex (ms next to t0).
function peakPoint(L, t0) {
  if (L.length < 4) return 0;
  const n = L.length,
    m = L.reduce((a, e) => a + e.t - t0, 0) / n,
    f = [0, 0, 0, 0, 0],
    y = [0, 0, 0]; // Sums over u^0..u^4, shifted by the mean
  for (const e of L) {
    const u = e.t - t0 - m;
    let k = 1;
    for (let i = 0; i < 5; i++) {
      f[i] += k;
      if (i < 3) y[i] += k * e.v;
      k *= u;
    }
  }
  const [a, b, c, d, g] = f,
    det = a * (c * g - d * d) - b * (b * g - c * d) + c * (b * d - c * c);
  if (Math.abs(det) < 1e-6) return 0;
  const lin = (a * (y[1] * g - d * y[2]) - y[0] * (b * g - c * d) + c * (b * y[2] - c * y[1])) / det,
    quad = (a * (c * y[2] - d * y[1]) - b * (b * y[2] - c * y[1]) + y[0] * (b * d - c * c)) / det;
  return quad < 0 ? clamp(m - lin / (2 * quad), -25, 25) : 0;
}

export class Racket {
  constructor({ onSwing, onShape, onTarget }) {
    this.onSwing = onSwing;
    this.onShape = onShape;
    this.onTarget = onTarget;
    this.threshold = 320; // from this speed on it is a swing
    this.lefty = false;
    this.up = [0, 1, 0];
    this.q = [0, 0, 0, 1];
    this.yaw = 0;
    this.form = { ...STANDARD };
    this.log = [];
    this.active = false;
    this.last = -1e9;
    this.lastTime = null;
    this.open = false;
    this.id = Math.floor(Math.random() * 1e6) * 1000;
  }

  // orientation of the phone (deviceorientation)
  orient(alpha, beta, gamma) {
    this.up = upInDevice(beta, gamma);
    this.q = mul(mul(axisQ(2, alpha), axisQ(0, beta)), axisQ(1, gamma));
  }

  // orientation of the phone from the app: its three axes as seen from the room (z is up)
  axes(x, y, z) {
    const t = x[0] + y[1] + z[2];
    let q;
    if (t > 0) {
      const s = Math.sqrt(t + 1) * 2;
      q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4];
    } else if (x[0] > y[1] && x[0] > z[2]) {
      const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
      q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s];
    } else if (y[1] > z[2]) {
      const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
      q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s];
    } else {
      const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
      q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
    }
    this.q = q;
    this.up = [x[2], y[2], z[2]];
  }

  // Call while the phone points at the TV.
  align() {
    let d = rotate(this.q, [0, 1, 0]);
    if (Math.hypot(d[0], d[1]) < 0.4) d = rotate(this.q, [0, 0, -1]);
    this.yaw = Math.atan2(-d[0], d[1]) / WHEEL;
  }

  use(form) {
    this.form = { ...STANDARD, ...form };
    const f = this.form;
    if (form.full && !form.tempoFull) f.tempoFull = Math.max(1.4 * f.tempo, form.full / (f.leverArm + 0.08) / WHEEL); // calibration from an earlier version
    if (form.swingThreshold) this.threshold = form.swingThreshold;
  }
  // In the game people swing differently than during calibration, mostly faster. The first hits readjust
  // what is relaxed and full for you. After that it stays fixed.
  hit(s) {
    const f = this.form;
    if (!f.v || s.speed < this.threshold) return;
    const L = (f.playedOnce ||= []);
    if (L.length >= 24) return;
    L.push(Math.round(s.speed / (f.perKind?.[s.kind]?.measure ?? 1)));
    if (f.auto) return this.learn(s, L);
    if (L.length < 6 || L.length % 3) return;
    const a = [...L].sort((x, y) => x - y),
      above = a[Math.floor(a.length * 0.85)],
      below = a[Math.floor(a.length * 0.2)];
    f.calibration ||= [f.tempo, f.tempoFull];
    f.tempoFull = clamp(above, 0.8 * f.calibration[1], 1700);
    f.tempo = clamp((f.calibration[0] + below) / 2, 0.35 * f.tempoFull, 0.6 * f.tempoFull);
    try {
      localStorage.setItem('tennis.swingForm', JSON.stringify(f));
    } catch {}
  }

  // Never calibrated: from the third hit on only the real swing of this person counts, gentle or seated as well.
  learn(s, L) {
    const f = this.form,
      mid = (a, k) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * k)];
    (f.arm ||= []).push(s.leverArm / 100);
    // Own patterns, but only from swings that clearly come from the side
    if ((s.kind === 'vh' || s.kind === 'rh') && Math.abs(s.picture[6]) >= TUNE.clearlySideways) {
      const m = complement(f.pattern, this.lefty)[s.kind],
        z = ((f.num ||= {})[s.kind] = (f.num[s.kind] || 0) + 1);
      f.pattern = { ...f.pattern, [s.kind]: m.map((x, i) => x + (s.picture[i] - x) / (z + 1)) };
    }
    if (L.length >= 3) {
      f.tempoFull = clamp(mid(L, 0.85) * 1.1, 450, 1700);
      f.tempo = clamp(mid(L, 0.2), 0.35 * f.tempoFull, 0.6 * f.tempoFull);
      f.leverArm = clamp(mid(f.arm, 0.5), 0.24, 0.6);
      this.threshold = f.swingThreshold = Math.round(clamp(f.tempo * 0.5, 180, 300));
    }
    try {
      localStorage.setItem('tennis.swingForm', JSON.stringify(f));
    } catch {}
  }

  // Orientation for the game picture: x right, y up, -z to the TV.
  // ahead: rotated this many seconds further. That makes up for the time the transmission costs.
  pose(ahead = 0) {
    let q = this.q;
    const w = this.log.at(-1)?.w;
    if (ahead && w) {
      const n = Math.hypot(...w),
        a = Math.min(n * ahead, 0.6) / 2,
        k = n > 0.01 ? Math.sin(a) / n : 0;
      q = mul(q, [w[0] * k, w[1] * k, w[2] * k, Math.cos(a)]);
    }
    return mul(mul(axisQ(0, -90), axisQ(2, -this.yaw)), q);
  }

  // Lever: how far is the phone from the pivot? For a rotation around a fixed
  // point, acceleration = lever times (rotation speed squared, plus its change).
  // From the wrist that is about 0.1 to 0.15 m, from the shoulder 0.5 to 0.7 m.
  // Very hard moments overload the sensor and are therefore left out.
  lever(t) {
    const list = [];
    for (let i = 1; i < this.log.length; i++) {
      const p = this.log[i - 1],
        q = this.log[i],
        dt = (q.t - p.t) / 1000;
      if (q.t < t - 650 || q.a === null || dt <= 0 || dt > 0.05) continue;
      const w2 = q.w[0] ** 2 + q.w[2] ** 2,
        al = Math.hypot(q.w[0] - p.w[0], q.w[2] - p.w[2]) / dt,
        k = Math.hypot(w2, al * 0.8);
      if (w2 < 6 || q.a > 62) continue;
      list.push([Math.min(1, q.a / k), k]);
    }
    if (list.length < 3) return null;
    list.sort((a, b) => a[0] - b[0]);
    let half = list.reduce((s, e) => s + e[1], 0) / 2;
    for (const [r, k] of list) {
      half -= k;
      if (half <= 0) return r;
    }
    return list.at(-1)[0];
  }
  // Backswing: how far away was the racket before the swing, or how far back is it now?
  windup(t) {
    const dot = (a, b) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) / WHEEL,
      h = this.startHead;
    let far = dot(h, [-Math.sin(this.yaw * WHEEL), Math.cos(this.yaw * WHEEL), 0]);
    for (const e of this.log) if (e.t > t - 950 && e.t < this.last) far = Math.max(far, dot(h, e.h));
    return far;
  }

  // Sideways angle of the racket at any time, 0 = towards the TV, right is positive. No jump at 180 degrees.
  azimuth() {
    let alt = null;
    return this.log.map((e) => {
      let a = Math.atan2(e.h[0], e.h[1]) / WHEEL + this.yaw;
      if (alt !== null) a = alt + ((((a - alt) % 360) + 540) % 360) - 180;
      alt = a;
      return a;
    });
  }
  // The arc: from the turning point at the back until now
  arch() {
    const A = this.azimuth(),
      n = this.log.findIndex((e) => e.t === this.tPeak),
      s = Math.sign(this.turnBy) || 1;
    let j = n;
    while (j > 0 && (A[j - 1] - A[j]) * s > -0.05) j--; // rotating to the left (positive) means: the angle decreases
    const around = Math.round((A[j] + A.at(-1)) / 2 / 360) * 360;
    return { from: A[j] - around, until: A.at(-1) - around, reach: Math.abs(A.at(-1) - A[j]) };
  }
  report() {
    this.open = false;
    const b = this.arch();
    this.onTarget?.(this.id, { from: Math.round(b.from), until: Math.round(b.until) });
  }

  // Rotation speed around x, y, z in degrees/s, t in ms, a: acceleration without gravity in m/s2
  sample(x, y, z, t, a = null) {
    // Rotation around its own long axis (y) does not move the racket head.
    const v = Math.hypot(x, z),
      dt = Math.min(0.05, Math.max(0.001, (t - (this.t ?? t - 16)) / 1000)),
      head = rotate(this.q, [0, 1, 0]);
    this.t = t;
    // Speed of the racket head = rotation x head axis, as seen from the TV: right, forward, up
    const w = rotate(this.q, [-z, 0, x]),
      c = Math.cos(this.yaw * WHEEL),
      k = Math.sin(this.yaw * WHEEL),
      g = [w[0] * c + w[1] * k, w[1] * c - w[0] * k, w[2]];
    this.log.push({
      t,
      w: [x * WHEEL, y * WHEEL, z * WHEEL],
      a,
      h: head,
      v,
      g,
      turnBy: x * this.up[0] + z * this.up[2],
    });
    if (this.log.length > 170) this.log.shift();
    if (this.open && (v < this.peak * 0.5 || t - this.tPeak > 95 || x * this.axis[0] + z * this.axis[1] < 0))
      this.report();

    if (this.active) {
      const around = x * this.axis[0] + z * this.axis[1] < 0; // rotation reverses
      if (v < this.threshold * 0.5 || (this.shaped && around && v > this.threshold)) {
        if (!this.shaped) this.finished();
        this.active = false;
      } else if (!this.shaped && around && v > this.threshold && t - this.last > 60 && this.peak > v) this.finished();
    }
    if (!this.active) {
      // Only what goes forward is a shot. When swinging back the head moves sideways and backwards.
      if (v <= this.threshold || g[1] < TUNE.foremost * v || t - this.last < 120) return;
      // After the follow-through the arm comes back: slower and the other way round. That is no new shot.
      const z0 = this.lastTime;
      if (z0 && t - z0.t < 900 && v < z0.v * 0.6 && g[0] * z0.g[0] + g[1] * z0.g[1] < 0.2 * v * z0.v) return;
      if (this.open) this.report();
      this.active = true;
      this.shaped = false;
      this.last = t;
      this.id++;
      this.peak = 0;
      this.axis = [x, z];
      this.startHead = head;
      this.headUp = head[2]; // 1: points up, -1: down
      this.onSwing(this.id);
    }
    if (this.shaped) return;
    if (v > this.peak) {
      this.peak = v;
      this.tPeak = t;
    }
    // The fastest point has passed. A weak first attempt has to drop more clearly for that than a real swing.
    const correct = this.peak > (this.form.tempo || 450) * 0.7;
    if (
      (t - this.tPeak >= 15 && v < this.peak * (correct ? TUNE.peakPoint : 0.75)) ||
      t - this.last >= TUNE.measureTime
    )
      this.finished();
  }
  finished() {
    this.shaped = true;
    const s = this.classify();
    this.lastTime = { t: this.tPeak, v: this.peak, g: s.runtime };
    delete s.runtime;
    this.onShape(this.id, s);
    this.open = true;
  }

  classify() {
    // Evaluated around the fastest point, where the racket hits the ball.
    // That is always the same part of the path, no matter whether you swing slowly or fast.
    const runtime = [0, 0, 0];
    let turn = 0,
      total = 0;
    const L = this.log.filter((e) => e.t >= this.last),
      center =
        this.tPeak +
        peakPoint(
          L.filter((e) => e.v > this.peak * 0.86 && Math.abs(e.t - this.tPeak) < 70),
          this.tPeak,
        );
    // Average equally far before and after, otherwise the longer part pulls the direction towards itself
    const wide = Math.max(12, Math.min(this.t - center, 40));
    let S = 0,
      M = 0;
    for (const e of L) {
      const k = Math.max(0, 1 - Math.abs(e.t - center) / (wide + 10));
      if (!k) continue;
      S += k;
      M += k * (e.t - center);
      for (let i = 0; i < 3; i++) runtime[i] += (k * e.g[i]) / e.v;
      turn += (k * e.turnBy) / e.v;
      total += k;
    }
    if (S) for (let i = 0; i < 3; i++) runtime[i] = (runtime[i] / S) * this.peak;
    this.rest = S ? M / S : 0;
    const f = this.form,
      turnBy = turn / Math.max(0.01, total),
      n = Math.hypot(...runtime) || 1,
      h = this.startHead,
      c = Math.cos(this.yaw * WHEEL),
      k = Math.sin(this.yaw * WHEEL);
    const angle = Math.atan2(runtime[2], Math.hypot(runtime[0], runtime[1])) / WHEEL;
    // Which shot is it? The one with the closest pattern.
    const picture = [
        h[0] * c + h[1] * k,
        h[1] * c - h[0] * k,
        h[2],
        runtime[0] / n,
        runtime[1] / n,
        runtime[2] / n,
        turnBy,
      ],
      pattern = complement(f.pattern, this.lefty);
    // If the hand clearly turns sideways it is a forehand or a backhand, even if it pulls down a bit.
    const kind = Object.keys(pattern)
        .filter((a) => Math.abs(turnBy) < TUNE.clearlySideways || a === 'vh' || a === 'rh')
        .sort((a, b) => spacing(picture, pattern[a]) - spacing(picture, pattern[b]))[0],
      side = kind === 'vh' || kind === 'rh',
      own = f.perKind?.[kind];
    let heading =
      Math.atan2(runtime[0], runtime[1]) / WHEEL + (side ? ((Math.sign(turn) * this.rest) / 1000) * this.peak : 0);
    if (!side && f.pattern?.[kind]) heading -= Math.atan2(pattern[kind][3], pattern[kind][4]) / WHEEL; // straight is whatever is straight for you
    // Power: how fast do you rotate, compared with your relaxed and your full swing? That can be measured evenly.
    // Only the wrist counts for little: short lever AND short arc. Whoever follows through far uses the arm, even if
    // the elbow is bent and the measured lever therefore turns out small.
    this.turnBy = turn;
    const leverArm = own?.leverArm ?? f.leverArm,
      r = this.lever(this.t) ?? leverArm,
      back = this.windup(this.t),
      reach = side ? this.arch().reach : 0;
    const hand = this.peak * WHEEL * (r + 0.08),
      below = Math.min(f.seated ? 0.08 : TUNE.wrist, leverArm * 0.5);
    const v = this.peak / (own?.measure ?? 1),
      w = f.tempo,
      full = f.tempoFull;
    const tempo =
      v <= w
        ? 0.4 * clamp((v - 0.45 * w) / (0.55 * w), 0, 1)
        : v <= full
          ? 0.4 + (0.45 * (v - w)) / (full - w)
          : 0.85 + 0.15 * clamp((v - full) / (0.2 * full), 0, 1);
    const arm = Math.max(
      clamp((r - below) / Math.max(0.08, 0.8 * leverArm - below), 0, 1),
      clamp((Math.max(reach, back) - (f.seated ? 35 : 60)) / 40, 0, 1),
    );
    const power = clamp(tempo * (0.3 + 0.7 * arm), 0.03, 1),
      soft = power < TUNE.gentleUntil;
    // Wrist: rolled over the ball during the shot (topspin) or opened like scooping (slice).
    // Without intent it turns by 60 degrees at most.
    let role = 0;
    for (let i = 1; i < this.log.length; i++) {
      const e = this.log[i];
      if (e.t >= center - 120 && e.t <= center + 50) role -= ((e.w[1] / WHEEL) * (e.t - this.log[i - 1].t)) / 1000;
    }
    role *= Math.sign(turn) || 1;
    // Spin: pulled clearly from low to high or clearly from high to low
    let type = 'drive';
    if (kind === 'above') type = 'smash';
    else if (kind === 'below' || angle > TUNE.lobAb) type = 'lob';
    else if (role > TUNE.rollOff) type = 'topspin';
    else if (role < -TUNE.rollOff) type = soft ? 'stopShot' : 'slice';
    else if (angle > TUNE.topspinAb) type = 'topspin';
    else if (angle < TUNE.sliceAb) type = soft ? 'stopShot' : 'slice';
    return {
      type,
      kind,
      ccw: side ? turn > 0 : null,
      heading: Math.round(heading * 10) / 10,
      picture: picture.map((x) => Math.round(x * 100) / 100),
      angle: Math.round(angle),
      role: Math.round(role),
      speed: Math.round(this.peak),
      sinceT: Math.round(this.t - center),
      runtime,
      power,
      wrist: arm < 0.25,
      arch: Math.round(reach),
      leverArm: Math.round(r * 100),
      backswing: Math.round(back),
      hand,
    };
  }
}

// Has to be called from within a tap, otherwise iOS does not ask.
export async function startMotion(racket, onPose) {
  const DM = window.DeviceMotionEvent,
    DO = window.DeviceOrientationEvent;
  if (!DM || !DO) throw new Error(t('sensor.missing'));
  const asks = [DM, DO].filter((E) => typeof E.requestPermission === 'function').map((E) => E.requestPermission());
  if ((await Promise.all(asks)).some((a) => a !== 'granted')) {
    throw new Error(t('sensor.denied'));
  }
  return new Promise((resolve, reject) => {
    let motion = false,
      pose = false;
    const check = () => {
      if (motion && pose) resolve();
    };
    window.addEventListener('deviceorientation', (e) => {
      if (e.beta === null) return;
      racket.orient(e.alpha || 0, e.beta, e.gamma);
      pose = true;
      check();
      onPose?.(racket.pose());
    });
    window.addEventListener('devicemotion', (e) => {
      const r = e.rotationRate;
      if (!r || r.alpha === null) return;
      motion = true;
      check();
      const a = e.acceleration;
      racket.sample(r.alpha, r.beta, r.gamma, performance.now(), a && a.x !== null ? Math.hypot(a.x, a.y, a.z) : null);
    });
    setTimeout(() => reject(new Error(t('sensor.silent'))), 2000);
  });
}
