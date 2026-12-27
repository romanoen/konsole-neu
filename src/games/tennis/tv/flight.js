// Flight of the ball: every shot is a finished path that is only played back.
import { ball, clamp, lerp } from './graphics.js';
import { FAR_TEAM, NEAR_TEAM, atNet, human } from './players.js';
import { MARGIN } from './movement.js';
import { GRAVITY, game, learned, tempo } from './state.js';
import { flightTime } from './shot.js';
import { IN_HAND_TIME, RELEASE_AT } from './serve.js';

export function makeShot(from, toX, dir, type, c) {
  const end = new THREE.Vector3(toX, c.high, dir * c.reach);
  const landZ = c.air ? end.z : dir * c.land;
  const bounce = c.air
    ? end.clone()
    : new THREE.Vector3(lerp(from.x, toX, (landZ - from.z) / (end.z - from.z)), 0.13, landZ);
  // Raise the arc if necessary: no ball gets stuck in the net.
  const k = -from.z / (landZ - from.z),
    tn = k * c.t1;
  const need = (1.12 - lerp(from.y, bounce.y, k)) / (0.5 * GRAVITY * tn * (c.t1 - tn));
  const bow = k > 0.02 && k < 0.98 ? Math.max(c.bow, need) : c.bow;
  const t2 = c.air ? 0 : c.t2;
  // Speed at the hitting point, for everything that flies on afterwards
  const v = c.air ? end.clone().sub(from).divideScalar(c.t1) : end.clone().sub(bounce).divideScalar(t2);
  v.y = c.air ? 0 : v.y - 0.5 * GRAVITY * t2;
  return {
    from: from.clone(),
    bounce,
    end,
    v,
    t0: game.T,
    t1: c.t1,
    t2,
    bow,
    dir,
    type,
    air: !!c.air,
    waiting: dir > 0 || human(game.foe),
    curve: (c.curve || 0) * (Math.sign(from.x - toX) || 1),
    tHit: game.T + c.t1 + t2,
    bounced: false,
    missedAt: null,
  };
}
// Minimum time in real seconds. Nobody has to hurry: like in the big console tennis games your ball takes about 1.35 s to the
// other side, a hard one a little less. For humans the reaction time and the delay of the TV come on top, otherwise AirPlay
// eats up most of it. Balls out of reach (after a dive) stay fast. Whether the computer reaches a ball is decided before
// this, with the times from shot.js. So a longer flight does not make it any harder to win a point.
export function giveTime(s, p) {
  if (s.fault === 'netTouch' || s.roller || s.ace || s.sluggish) return;
  const forHuman = human(p) && !s.fault;
  const reaction = forHuman
    ? game.level.reaction * (s.air ? 0.88 : 1) * (atNet(p.near ? NEAR_TEAM : FAR_TEAM) ? 1.15 : 1) +
      clamp(learned(p.player).learned, 0, 220) / 1000
    : 0;
  const factor =
    (Math.max(
      reaction,
      s.who?.player ? flightTime(s) * clamp((Math.abs(s.from.z) + Math.abs(s.end.z)) / 22, 0.6, 1) : 0,
    ) *
      tempo) /
    (s.t1 + s.t2);
  if (factor <= 1) return;
  s.t1 *= factor;
  s.t2 *= factor;
  s.bow /= factor;
  s.tHit = s.t0 + s.t1 + s.t2;
  s.v.x /= factor;
  s.v.z /= factor;
  if (!s.air) s.v.y = (s.end.y - s.bounce.y) / s.t2 - 0.5 * GRAVITY * s.t2;
  if (!forHuman) return;
  s.hurried = true;
  s.tight = Math.max(s.tight ?? 1, 0.95); // the green ring does not shrink on top of that
}
// Wide balls drift even further out after the bounce: that is how you have to leave the court
export function dragging(s, m) {
  const k = clamp((Math.abs(s.bounce.x) - 2.6) / 1.8, 0, 1);
  if (!m || !k || s.air || !(s.t2 > 0)) return;
  s.end.x = clamp(s.end.x + Math.sign(s.bounce.x) * m * k, -MARGIN + 0.6, MARGIN - 0.6);
  s.v.x = (s.end.x - s.bounce.x) / s.t2;
}
// Net roller: touches the tape and tumbles over
export function makeRoller(from, dir) {
  const s = makeShot(from, clamp(from.x * 0.4, -2, 2), dir, 'netRoller', {
    t1: 0.75,
    t2: 0.95,
    bow: 1,
    land: 0.02,
    reach: 1.3,
    high: 0.13,
  });
  s.bounce.y = 1.06;
  s.bow = 1;
  s.v.set(0, 0, 0.6 * dir);
  return s;
}
// The ball gets stuck in the net and falls down on my side
export function makeNetted(from, x, dir) {
  const s = makeShot(from, lerp(from.x, x, 0.45), dir, 'netTouch', {
    t1: 0.42,
    t2: 0.45,
    bow: 0.4,
    land: -0.16,
    reach: -0.5,
    high: 0.13,
  });
  s.bounce.y = 0.68;
  s.bow = 0.4;
  s.net = false;
  s.v.set(0, 0, 0);
  return s;
}
export function ballAt(s, T) {
  let t = T - s.t0;
  const out = new THREE.Vector3();
  if (s.type === 'holding') return out.copy(ball.position);
  // Serve: first the hand carries it up, then it rises freely to the highest point
  if (s.type === 'toss') {
    const k = Math.min(2, t / s.t1),
      h = IN_HAND_TIME,
      y0 = s.from.y,
      yr = RELEASE_AT,
      V = (2 * (s.end.y - yr)) / (1 - h);
    out.lerpVectors(s.from, s.end, Math.min(1, k));
    if (k < h) {
      const u = k / h,
        u2 = u * u,
        u3 = u2 * u;
      out.y = y0 + (yr - y0) * (3 * u2 - 2 * u3) + V * h * (u3 - u2) - 0.3 * (u3 - 2 * u2 + u);
    } else {
      const w = (k - h) / (1 - h);
      out.y = yr + (s.end.y - yr) * (2 * w - w * w);
    }
    return out;
  }
  if (t < s.t1) {
    const k = t / s.t1;
    out.lerpVectors(s.from, s.bounce, k);
    out.y += 0.5 * GRAVITY * s.bow * t * (s.t1 - t);
    out.x += s.curve * Math.sin(k * Math.PI);
    return out;
  }
  t -= s.t1;
  if (t < s.t2) {
    out.lerpVectors(s.bounce, s.end, t / s.t2);
    out.y = Math.max(0.13, out.y + 0.5 * GRAVITY * t * (s.t2 - t));
    return out;
  }
  t -= s.t2;
  let f = t;
  // Towards me: slightly slowed, so a late shot still visibly hits the ball.
  if (s.waiting)
    f =
      0.7 * (s.missedAt === null ? t - (s.haltAt || 0) : s.missedAt - s.tHit - (s.haltAt || 0)) +
      (s.missedAt !== null ? T - s.missedAt : 0);
  out.copy(s.end).addScaledVector(s.v, f);
  out.y =
    s.waiting && s.missedAt === null ? s.end.y - f * 0.6 : Math.max(0.13, s.end.y + s.v.y * f - 0.5 * GRAVITY * f * f);
  if (s.type !== 'smash') out.z = Math.max(out.z, -17.8);
  if (s.net) out.z = Math.max(out.z, 0.16);
  return out;
}
