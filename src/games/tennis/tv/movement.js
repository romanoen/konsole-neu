// How the figures run, stretch, dive and hold the racket.
import { ball, clamp, dust, lerp, spark } from './graphics.js';
import { FAR_TEAM, everyone, human, receiver } from './players.js';
import { director, game } from './state.js';
import { toPhone } from './hud.js';
import { sense } from './swing.js';

// Runs so fast that the figure is there in time. left: seconds until the hit.
// The figure has momentum: it starts, sprints, brakes and turns. highest: running speed on the way back, so whoever was far outside leaves a gap for a moment.
export const RETURN_PACE = 6.6,
  MARGIN = 9;
export function movePlayer(p, x, z, left, dt, highestOf = 24) {
  x = clamp(x, -MARGIN, MARGIN);
  if (highestOf === RETURN_PACE && p.fell && game.T - p.fell.T < 1.5) highestOf = 4; // after a dive it takes a moment to get going again
  const pos = p.g.position,
    dx = x - pos.x,
    dz = z - pos.z,
    dist = Math.hypot(dx, dz);
  const speed = Math.min(
      highestOf,
      clamp(
        (dist / Math.max(left, 0.05)) * (p.act?.kind === 'bound' || p.act?.kind === 'dive' ? 1.03 : 1.14),
        Math.min(3.5, dist * 9),
        24,
      ),
    ),
    k = speed / Math.max(dist, 1e-6);
  p.gx ??= 0;
  p.gz ??= 0;
  const ax = dx * k - p.gx,
    az = dz * k - p.gz,
    a0 = Math.hypot(ax, az),
    grasp = Math.min(1, ((dist < 0.6 || left < 0.12 ? 190 : 62) * dt) / Math.max(a0, 1e-6));
  const turnsBack =
    p.act?.kind !== 'dive' &&
    game.state === 'play' &&
    dist > 0.8 &&
    p.gx * dx + p.gz * dz < 0 &&
    Math.hypot(p.gx, p.gz) > 3.2;
  // After a dive the figure slides and lies there for a moment, only then does it run again
  const slips = p.act?.kind === 'dive' && p.act.done !== null && game.T - p.act.done < p.act.lies;
  if (slips) {
    if (!p.act.slips) {
      p.act.slips = true;
      p.gx = p.act.dir * 5.2;
    }
    const b = Math.exp(-dt * 6.5);
    p.gx *= Math.abs(pos.x + p.gx * dt) > MARGIN + 0.6 ? 0 : b;
    p.gz *= b;
  } else {
    p.gx += ax * grasp;
    p.gz += az * grasp;
  }
  pos.x += p.gx * dt;
  pos.z += p.gz * dt;
  const moving = Math.hypot(p.gx, p.gz);
  if (dt && ((turnsBack && Math.random() < 0.7) || (moving > 6 && Math.random() < dt * 9))) dust(pos); // brakes and turns, or sprints
  p.vx = lerp(p.vx, p.gx, 0.25);
  p.vz = lerp(p.vz, p.gz, 0.25);
  const run = clamp(moving / 5, 0, 1);
  p.phase += dt * (6 + moving * 1.35) * (run > 0.05 ? 1 : 0);
  // Diving, sliding, jumping: the climax is exactly at the hit, it waits for you.
  let lean = clamp(-p.vx * 0.045, -0.4, 0.4),
    up = 0,
    kind = null,
    power = 0,
    flight = 0,
    ducks = 0,
    lies = 0;
  const a = p.act;
  if (a) {
    let tauT = game.T - a.T;
    if (a.done !== null) tauT = game.T - a.done;
    else if (tauT > 0) tauT = 0;
    const before = clamp(1 + tauT / a.lead, 0, 1),
      after = clamp(1 - tauT / a.tail, 0, 1);
    let e = tauT < 0 ? before * before * (3 - 2 * before) : after * after * (3 - 2 * after);
    if (a.kind === 'dive' && tauT > 0) {
      const k = clamp((tauT - a.lies) / (a.tail - a.lies), 0, 1);
      e = 1 - k * k * (3 - 2 * k);
    }
    kind = a.kind;
    power = e;
    if (a.kind === 'dive') {
      // Dive: duck, fly flat through the air, land and slide, push up again with the hand
      const prior = (tauT + a.lead + 0.12) / 0.12,
        k = clamp((tauT - 0.1) / 0.14, 0, 1),
        serveUp = clamp((tauT - a.lies) / (a.tail - a.lies), 0, 1);
      lies = k * k * (3 - 2 * k) * (1 - serveUp);
      lean = lerp(lean, -a.dir * (1.12 + 0.24 * lies), e);
      up += Math.max(0, 0.36 * (1 - (tauT / (tauT < 0 ? a.lead : 0.22)) ** 2));
      ducks = prior > 0 && prior < 1 ? Math.sin(prior * Math.PI) : 1.5 * Math.sin(serveUp * Math.PI);
      if (tauT > 0.2 && !a.lag) {
        a.lag = true;
        p.fell = { T: game.T, dir: a.dir };
        dust(pos, 5);
        sense(p, 'thud', 0.75, 40, false);
      }
      if (slips && tauT > 0.2 && Math.random() < 0.55) dust(pos);
    }
    if (a.kind === 'slide') {
      lean = lerp(lean, a.dir * 0.36, e);
      if (e > 0.5 && Math.random() < 0.6) dust(pos);
    }
    if (a.kind === 'leap') {
      up += 1.15 * Math.sin((e * Math.PI) / 2);
      lean *= 0.4;
    }
    // Jumps follow a real ballistic path around the hitting point: take-off before, landing after, even if the swing comes later
    if (a.h) {
      flight = game.T - a.T;
      const w = flight < 0 ? flight / a.startAt : flight / a.serve;
      up += Math.max(0, a.h * (1 - w * w));
      const prior = (flight + a.startAt + 0.13) / 0.13;
      if (prior > 0 && prior < 1) ducks = Math.sin(prior * Math.PI);
      if (flight > -a.startAt && !a.gone) {
        a.gone = true;
        dust(pos, 2);
      }
    }
    if (a.kind === 'bound') lean = lerp(lean, a.dir * (flight < a.serve * 0.8 ? -0.5 : 0.2), e);
    if (a.kind === 'bound' && flight > a.serve && flight < a.serve + 0.16 && Math.random() < 0.5) dust(pos); // slides out after landing
    if (a.kind === 'serve') {
      up = 0.44 * Math.exp(-(((tauT - 0.03) / (tauT < 0.03 ? 0.13 : 0.19)) ** 2));
      lean = 0;
      power = tauT;
    } // Serve: the figure gets the time until the hit
    if (tauT > a.tail) {
      p.act = p.afterwards || null;
      p.afterwards = null;
    }
    if (a.kind !== 'serve' && power < 0.01) kind = null; // the ball is still far away: keep running and dancing
  }
  // Small hop when the other one hits: that is how all tennis players get ready
  const sinceT = game.T - (p.hopAt ?? -9);
  if (sinceT < 0.32 && !a) up += 0.24 * Math.sin((sinceT / 0.32) * Math.PI);
  // Full power: the figure jumps into the shot, a fireball spins it around once. Whoever receives one slides back.
  const S = p.swingOf;
  let stretchBy = 0;
  if (S) {
    const t = clamp((game.T - S.T) / S.duration, 0, 1),
      arc = Math.sin(t * Math.PI);
    if (!a || a.kind === 'slide' || a.kind === 'deep') up += S.k * 0.6 * arc;
    else if (a.h) up = Math.max(up, S.k * 0.75 * arc);
    stretchBy =
      S.k *
      (t < 0.3 ? 0.16 * Math.sin((t / 0.3) * Math.PI) : t > 0.8 ? -0.13 * Math.sin(((t - 0.8) / 0.2) * Math.PI) : 0);
    const e = 1 - (1 - t) ** 2.4;
    p.g.rotation.y = (p.near ? 0 : Math.PI) + (t < 1 ? S.turnBy * 6.2832 * e : 0);
    if (t >= 1) {
      p.swingOf = null;
      if (S.k > 0.6) dust(pos, 4);
    }
  }
  // In flight it stretches, on landing it is squeezed for a moment
  if (dt) {
    const vy = (up - (p.heightOf || 0)) / dt,
      sinceL = game.T - (p.landedAt ?? -9);
    p.stretches = lerp(
      p.stretches || 0,
      clamp(Math.abs(vy) * 0.02, 0, 0.07) - (sinceL < 0.16 ? 0.09 * Math.sin((sinceL / 0.16) * Math.PI) : 0),
      1 - Math.exp(-dt * 30),
    );
  }
  stretchBy += p.stretches || 0;
  p.g.scale.set(1 - stretchBy * 0.5, 1 + stretchBy, 1 - stretchBy * 0.5);
  if (p.pushOf > 0.05) {
    pos.z += (p.near ? 1 : -1) * p.pushOf * dt;
    p.pushOf *= Math.exp(-dt * 7);
    if (Math.random() < 0.7) dust(pos);
  }
  const L = p.mood;
  let mood = null;
  if (L) {
    const t = game.T - L.T,
      k = clamp(t / 0.25, 0, 1) * clamp((L.duration - t) / 0.3, 0, 1);
    if (t > L.duration) p.mood = null;
    else {
      mood = { kind: L.kind, k, t, large: L.large };
      if (L.kind === 'cheering' && L.large) up += 0.34 * k * Math.abs(Math.sin(t * 5.2));
    }
  }
  if ((p.heightOf || 0) > 0.1 && up < 0.03) {
    p.landedAt = game.T;
    dust(pos, 2);
  }
  p.heightOf = up;
  pos.y = up;
  // Around the hit the racket head goes to the ball.
  const s = game.shot,
    mine = p.near || human(p);
  const coming = s && !s.fault && p === receiver(s) && game.state === 'play';
  const early = s?.early?.p === p && game.state === 'play' && game.T < s.early.t + 0.1 ? s.early : null; // could take it at the net
  p.next = coming ? Math.max(s.tHit, mine ? game.T : s.tHit) : early ? Math.max(early.t, game.T) : null;
  if (coming || early) p.high = (early || s).end?.y > (p.near ? 2.5 : 1.7) && kind !== 'dive';
  let near = Math.exp(-(((game.T - p.last) / 0.07) ** 2));
  let where = p.lastPos || ball.position;
  if (coming && s.tHit - game.T < 0.14 && !s.winner) {
    near = Math.max(near, 1 - (s.tHit - game.T) / 0.14);
    where = ball.position;
  }
  p.animate(dt, {
    lean,
    run,
    kind,
    e: power,
    closed: a?.dir || 1,
    shallow: a?.shallow || 0,
    flight,
    landed: a?.h ? flight > a.serve : false,
    sinceLanding: game.T - (p.landedAt ?? -9),
    ducks,
    lies,
    awake: game.state === 'play',
    T: game.T,
    ball: where,
    near: clamp(near, 0, 1) * 0.95,
    mood,
    serving: p.serving || null,
  });
  p.serving = null;
}
export function markAsHit(p) {
  p.last = game.T;
  p.next = null;
  p.lastPos = ball.position.clone();
}

/* The racket follows the phone, for everybody who swings with the app */
export const poses = new Map();
export function setPose(q, from) {
  if (!Array.isArray(q) || q.length !== 4 || !q.every(Number.isFinite)) return;
  let p = poses.get(from);
  if (!p)
    poses.set(
      from,
      (p = {
        goal: new THREE.Quaternion(...q).normalize(),
        actual: new THREE.Quaternion(...q).normalize(),
        dir: new THREE.Vector3(),
      }),
    );
  p.goal.set(...q).normalize();
}
export function updateRacket(dt) {
  for (const p of everyone) {
    const h = p.player && poses.get(p.player);
    if (!h) {
      p.liveQ = null;
      continue;
    }
    h.actual.slerp(h.goal, 1 - Math.exp(-dt * 110));
    h.dir.set(0, 1, 0).applyQuaternion(h.actual);
    // You lead the racket. Around the hit the game helps, so the shot looks good.
    const before = p.next !== null ? clamp(1 + (game.T - p.next) / (p.high ? 0.3 : 0.09), 0, 1) : 0;
    const after = p.next === null ? clamp(1 - (game.T - p.last - 0.05) / 0.12, 0, 1) : 0;
    p.liveQ = h.actual;
    p.liveK = 1 - Math.max(before * (p.high ? 0.8 : 0.45), after * 0.55);
  }
}
// racket held on the right: forehand side, left: backhand
export function turnSide(p) {
  const h = p.player && poses.get(p.player);
  if (h && Math.abs(h.dir.x) > 0.4) p.side = h.dir.x > 0 ? 1 : -1;
  return !!h;
}
export const head = new THREE.Vector3();
export function sweat(dt) {
  if (director.pressure < 0.75 || game.state !== 'play' || Math.random() > dt * 14) return;
  for (const p of FAR_TEAM)
    if (!p.player) {
      head.copy(p.g.position);
      head.y += 2;
      spark(head, 0x8fe3ff, 0.55, (Math.random() - 0.5) * 3, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 2, 0.17);
    }
}
// Tells the phone that the ball is coming to it
export function callTurn() {
  const p = receiver(game.shot);
  for (const q of everyone) q.nameTag.classList.toggle('onTurn', human(p) && q.player === p.player);
  if (human(p) && p.player !== 'self') toPhone({ type: 'onTurn' }, p);
}
// How does the front figure get there?
// Every shot gets movement: wide balls in a flying leap, low ones in a lunge, the rest jumped. Only for the eye, reach and time stay the same.
export function chooseMove(s, p, reach) {
  const dir = Math.sign(s.end.x - p.g.position.x) || 1,
    y = s.end.y,
    A = { dir, T: s.tHit, done: null };
  if (reach > 2.8)
    return {
      ...A,
      kind: 'bound',
      h: clamp((y - 0.5) * 0.75, 0.14, 0.75),
      shallow: clamp(Math.max((1.15 - y) / 0.6, (reach - 3.2) / 2), 0, 1),
      startAt: 0.24,
      serve: 0.25,
      lead: 0.3,
      tail: 0.6,
    };
  if (y < 0.75 || (y < 1.05 && s.type === 'slice')) return { ...A, kind: 'deep', lead: 0.36, tail: 0.42 };
  return {
    ...A,
    kind: 'jump',
    h: clamp(0.2 + (y - 0.75) * 0.6, 0.2, 0.65),
    startAt: 0.2,
    serve: 0.24,
    lead: 0.26,
    tail: 0.46,
  };
}
// A real dive only for really wide balls, and right after one only if there is no other way. That keeps it special.
export const diveFor = (s, p, ending) => {
  p.divedAt = game.T;
  return {
    kind: 'dive',
    dir: Math.sign(s.end.x - p.g.position.x) || 1,
    T: s.tHit,
    done: null,
    lead: 0.3,
    lies: ending ? 1.3 : 0.58,
    tail: ending ? 1.8 : 1.0,
  };
};
// A dive costs time: get up, turn, start running. If the next ball goes straight to the other side it is not enough.
// Above 1: out of reach. Balls to the middle, to the same side or high balls can be reached further. The same for all figures.
const HIGH_TO = 0.85;
export const HEAVY_LEGS = 5.5;
export const isTooSlow = (p, s) => {
  const f = p.fell,
    dx = s.end.x - p.g.position.x;
  if (!f || game.T - f.T > 2 || dx * f.dir > 0) return 0;
  return Math.max(0, Math.abs(dx) - 1.3) / HEAVY_LEGS / Math.max(0.1, s.tHit - Math.max(game.T, f.T + HIGH_TO));
};
// Next movement. If the figure is still lying there it gets up first.
export const move = (p, a) => {
  const l = p.act;
  p.afterwards = null;
  if (a && l?.kind === 'dive' && l.done !== null && l.done + l.tail < a.T - a.lead) p.afterwards = a;
  else p.act = a;
};
export const justDived = (p) => game.T - (p.divedAt ?? -9) < 4;
export function runUp(s, kind) {
  game.me.side = s.end.x >= game.me.g.position.x - 0.2 ? 1 : -1;
  const far = Math.abs(s.end.x - game.me.g.position.x);
  let a = null;
  s.gap = 1.1;
  s.reach = far;
  if (s.sluggish) {
    /* scrambles up and runs, but is too late */
  } else if (kind === 'high') {
    a = { kind: 'leap', dir: 1, lead: 0.34, tail: 0.42 };
    s.gap = 0.45;
  } else if (
    (kind !== 'overOf' && far > (justDived(game.me) ? 6.9 : 5)) ||
    (kind === 'attack' && far > 3.8) ||
    (kind === 'volley' && far > 2.6)
  ) {
    a = diveFor(s, game.me);
    s.gap = 2;
    s.locked = true;
  } else a = chooseMove(s, game.me, far);
  if (a) {
    a.T = s.tHit;
    a.done = null;
    move(game.me, a);
  } else if (!(game.me.act?.kind === 'dive' && game.me.act.done !== null)) game.me.act = null;
}
