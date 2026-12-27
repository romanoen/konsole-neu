// From the swing on the phone to the shot: timing, quality, direction, fireball.
import { t } from '@console/i18n';
import { hitPoint, offerEarly, swungAtNet } from './net-play.js';
import { api } from '@console/game';
import { ball, burst, clamp, impact, lerp, setTrail } from './graphics.js';
import { Combo, FOE } from './director.js';
import { playerShot, timedAim } from './shot.js';
import { sounds } from './atmosphere.js';
import { FAR_TEAM, FRONT_Z, NEAR_TEAM, atNet, human, receiver, self, whoTakes } from './players.js';
import { callTurn, chooseMove, diveFor, isTooSlow, justDived, markAsHit, move, runUp } from './movement.js';
import { GOLD, GREEN, cuePop } from './cue.js';
import {
  EARLY,
  LATE,
  PULLS,
  autoCompensate,
  byTiming,
  current,
  delay,
  director,
  freeWindow,
  game,
  learned,
  remember,
  ringMode,
  setup,
  timingWindow,
} from './state.js';
import { dragging, giveTime, makeNetted, makeRoller, makeShot } from './flight.js';
import { shout, tempoShown, toPhone } from './hud.js';

// learned: how late your swings arrive (TV, wifi, reaction together), in ms.
// For part of that the ring simply turns green earlier, the rest moves the window.
// Everything that happens in the picture can be felt in the hand. Your own hit has priority: the rest stays silent shortly after it.
// delay: milliseconds to wait. picture: wait until the TV shows it.
export function sense(p, effect, strength = 1, startAt = 0, picture = true) {
  if (!p?.player) return;
  const start = () => {
      const nowAt = performance.now();
      if (nowAt < (p.silent || 0) || (effect === 'embers' && nowAt - (p.feltAt || 0) < 450)) return;
      p.feltAt = nowAt;
      if (p.player === 'self') api.haptics(effect, strength);
      else toPhone({ type: 'haptics', effect, strength }, p);
    },
    ms = startAt + (picture ? Math.min(150, soundLead() * 1000) : 0);
  if (ms > 4) setTimeout(start, ms);
  else start();
}
export function soundLead() {
  return autoCompensate ? Math.min(current().learned, 220) / 1000 : 0;
}
// Some swing when the ring turns green. Others watch the ball, and the TV shows that late, so they always swing later. Both are
// right: `habit` is how late this player usually is, and the window moves along with it.
export function compensation() {
  return autoCompensate ? current().habit : 0;
}
// raw: real seconds next to the hitting point
function recordTiming(raw) {
  const L = current(),
    ms = (raw + soundLead()) * 1000;
  L.raws.push(raw * 1000);
  if (L.raws.length > 7) L.raws.shift();
  if (L.raws.length >= 2) {
    const usual = [...L.raws].sort((a, b) => a - b)[Math.floor((L.raws.length - 1) / 2)];
    L.habit = clamp(usual, 0, 260);
  }
  L.n++;
  L.timings.push(ms);
  if (L.timings.length > 9) L.timings.shift();
  const sorted = [...L.timings].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  // Learn quickly during the first shots, then only slowly, so nothing shifts under you.
  if (L.timings.length >= 3) L.learned = lerp(L.learned, clamp(median, 0, 260), ++L.since <= 6 ? 0.7 : 0.08);
}
// Messages from the phone, including the artificial delay.
const later =
  (fn) =>
  (...a) => {
    if (delay) setTimeout(fn, delay, ...a);
    else fn(...a);
  };
export const onSwing = later(applySwing),
  onShape = later(applyShape);
// There is no artificial delay here any more, the real one is learned (see lead)
const NAME = {
  serveBy: t('shots.serveBy'),
  drive: t('shots.drive'),
  topspin: t('shots.topspin'),
  slice: t('shots.slice'),
  lob: t('shots.lob'),
  stopShot: t('shots.stopShot'),
  smash: t('shots.smash'),
};
export const WHY = { side: t('call.out'), lang: t('call.tooLong'), netTouch: t('call.net') };

const onTurn = (from) => {
  const s = game.shot;
  return (
    game.state === 'play' &&
    !game.hovers &&
    s &&
    !s.ace &&
    !s.winner &&
    !s.fault &&
    human(receiver(s)) &&
    receiver(s).player === from
  );
};
// Serving is easy: every swing brings the ball over, the timing only decides how fast it gets. Some hit when the ring turns
// green, others when they see the ball at the top, which is later by the delay of the TV. Both are right.
const serveTiming = (raw) => (raw > 0 ? Math.max(0, raw - Math.max(soundLead(), compensation() / 1000)) : raw);
// Raising the arm for the toss is fast as well, but it goes up
const isServeSwing = (shape) => (shape.angle ?? 0) < 25 && shape.power > 0.12;
const serveShape = (shape) => ({ ...shape, power: clamp(Number(shape.power) || 0, 0.03, 1), aim: 0 });
// The swing starts. Whether it fits is only decided by its fastest point (applyShape).
export function applySwing(id, from = 'self') {
  if (!onTurn(from)) return; // only whoever is due
  const raw = (game.T - game.shot.tHit) / game.rate; // real seconds, < 0 too early, > 0 too late
  if (game.shot.type === 'holding') return;
  if (game.shot.type === 'toss') {
    if (!(game.queued?.shape && game.queued.dt > -0.16))
      game.queued = {
        id,
        from,
        start: game.T,
        dt: serveTiming(raw),
        raw,
        shape: null,
        earlier: game.queued?.shape && game.queued,
      };
    return;
  }
  const { early, tHit } = game.shot;
  if ((game.T - (early ? early.t : tHit)) / game.rate < -EARLY - PULLS) return;
  if (raw - compensation() / 1000 > LATE * Math.max(0.8, timingWindow())) {
    game.tried = 'late';
    return;
  }
  if (game.queued?.shape && game.queued.dt > -0.16) return; // the shot is already decided, wobbling afterwards changes nothing
  game.queued = { id, from, start: game.T, dt: raw - compensation() / 1000, raw, shape: null };
}
// Now it is clear when and how the racket was at its fastest.
export function applyShape(id, shape, from = 'self') {
  const q = game.queued;
  if (!shape || !NAME[shape.type]) return;
  if (game.shot?.type === 'holding' && onTurn(from)) {
    if (isServeSwing(shape)) game.shot.swung = { id, from, shape: serveShape(shape) };
    return;
  }
  if (q?.id !== id) return; // swing at the air
  if (!onTurn(from)) {
    game.queued = null;
    return;
  }
  if (Number.isFinite(shape.sinceT)) q.raw = (game.T - game.shot.tHit) / game.rate - clamp(shape.sinceT, 0, 200) / 1000; // finger in the browser: the start counts
  if (game.shot.type === 'toss') {
    q.dt = serveTiming(q.raw);
    if (q.dt < -0.16 && !isServeSwing(shape))
      game.queued = q.earlier || null; // that was only the arm going up
    else {
      q.shape = serveShape(shape);
      q.shape.aim = timedAim(q.dt, game.level.win, 1);
      if (game.T >= game.shot.tHit) strike();
    }
    return;
  }
  // Doubles: swung early, so the figure at the net takes it
  if (swungAtNet(game.shot, game.shot.tHit + q.raw * game.rate, compensation() / 1000))
    q.raw = (game.T - game.shot.tHit) / game.rate - clamp(shape.sinceT || 0, 0, 200) / 1000;
  q.dt = q.raw - compensation() / 1000;
  const w = Math.max(0.8, timingWindow());
  if (q.dt < -EARLY * w || q.dt > LATE * w) {
    game.tried = q.dt < 0 ? 'early' : 'late';
    game.queued = null;
    return;
  }
  if (q.dt > -0.25) recordTiming(q.raw);
  const high = game.shot.type === 'high';
  q.shape = { ...shape, power: clamp(Number(shape.power) || 0, 0.03, 1), aim: clamp(Number(shape.aim) || 0, -1, 1) };
  q.waiting = Number.isFinite(shape.heading); // where to is told by aimsAt() in a moment
  if (q.waiting && byTiming()) {
    q.waiting = false;
    q.shape.aim = timedAim(
      q.dt,
      game.level.win,
      shape.ccw === true ? 1 : shape.ccw === false ? -1 : receiver(game.shot).side,
    );
  } // or already the timing
  if (from !== 'self' && high && shape.type === 'topspin') q.shape.type = 'smash';
  if (game.T >= game.shot.tHit) strike(); // otherwise it hits when the ball is there
}
// The swing fades: now it is certain where it went. The ball has usually only just left the racket.
export function aimsAt(id, swingPath, from = 'self') {
  const e = game.queued?.id === id ? game.queued : game.hit?.id === id && game.hovers ? game.hit : null;
  if (!e?.waiting || !e.shape) return;
  e.waiting = false;
  e.swingPath = Number.isFinite(swingPath?.from + swingPath?.until) ? swingPath : null;
  targets(e, from);
  if (e === game.hit) playShot();
}
function targets(e, from) {
  const high = e === game.hit ? game.hit.high : game.shot.type === 'high',
    Z = learned(from).target;
  e.shape.aim = Z.rate(e.shape, e.swingPath);
}
export function strike() {
  const q = game.queued,
    s = game.shot,
    p = receiver(s),
    across = p.near ? game.foe : game.me;
  game.queued = null;
  game.hit = {
    id: q.id,
    dt: q.dt,
    shape: q.shape || { type: 'drive', power: 0.45, aim: 0 },
    from: hitPoint(s).clone(),
    T: game.T,
    high: s.type === 'high',
    toss: s.type === 'toss' ? { target: -game.serve.side, attempt: game.serve.attempt } : null,
    who: p,
    dir: -s.dir,
    volley: !(p.near ? FAR_TEAM : NEAR_TEAM).formation && Math.abs(across.g.position.z) < 6.5,
    side: p.side,
    reach: s.reach || 0,
    win: timingWindow(),
    shot: null,
    waiting: q.waiting && !!q.shape,
  };
  if (p.act) p.act.done = game.T;
  markAsHit(p);
  game.rally++;
  game.tried = null;
  director.rally = game.rally;
  const trial = currentSwing();
  contact(trial); // Sound and vibration immediately
  if (game.hit.waiting)
    game.hovers = {
      T: game.T,
      from: game.hit.from.clone(),
      v: Math.min(26, (Math.abs(game.hit.from.z) + (trial.c.air ? trial.c.reach : trial.c.land)) / trial.c.t1),
      upright: trial.look === 'smash' ? -1 : 1.6,
    };
  else playShot();
}
// How far does somebody have to stretch? For humans a fixed running speed counts, so nobody is at a disadvantage.
const distance = (p, s, look) => {
  const q = p.g.position;
  return director.stretch(
    { x: q.x, z: -Math.abs(q.z) },
    { x: s.end.x, z: -Math.abs(s.end.z) },
    s.tHit - game.T,
    look,
    p.near || human(p) ? 12.2 : undefined,
  );
};
// Ball contact: the phone sounds and vibrates exactly now, the TV joins in more quietly.
function contact(shot) {
  // How well was it hit? Only your timing decides, and exactly that is what you feel in your hand.
  const inner = Math.abs(game.hit.dt) < freeWindow() * game.hit.win * (byTiming() ? 0.75 : 0.55),
    smash = game.hit.high && shot.err === 0 && shot.power > 0.5;
  const impactForce = embers() && !game.hit.toss && shot.err === 0 && !['lob', 'stopShot'].includes(shot.look),
    hitQuality =
      smash || shot.rocketServe
        ? 'smashHit'
        : impactForce
          ? 'power'
          : game.hit.toss && !shot.fault
            ? 'good'
            : shot.err === 0
              ? inner
                ? 'perfect'
                : 'good'
              : shot.err < 0.45
                ? 'barely'
                : shot.err < 1
                  ? 'poor'
                  : 'frameHit';
  game.hit.who.silent = performance.now() + 240;
  game.hit.hitQuality = hitQuality;
  const m = {
    type: 'hit',
    power: shot.raw ?? shot.power,
    dull: shot.err > 0,
    ms: Math.round(game.hit.dt * 1000),
    perfect: shot.err === 0,
    smash,
    hitQuality,
    combo: shot.err === 0 ? combo().n : 0,
    earlyAt: game.hit.dt < 0,
  };
  if (game.hit.who.player === 'self')
    api.haptics(hitQuality === 'power' ? 'fireHit' : hitQuality, Math.max(0.6, m.power));
  toPhone(m, game.hit.who);
  sounds.contact({ ...m, self: game.hit.who.player === 'self' }, 1); // Vibration first, it goes to iOS without a detour
  // A clean hard shot pushes once more right away
  if (game.hit.who.player && shot.err === 0 && m.power > 0.6) {
    const w = game.hit.who;
    setTimeout(
      () =>
        w.player === 'self'
          ? api.haptics('afterPress', m.power)
          : toPhone({ type: 'afterPress', strength: m.power }, w),
      90,
    );
  }
}
// Combos: at the front the director counts along, at the back (a human on the other side) a separate counter does. The ring stores power: every green hit charges it, a combo step twice. When it is full the next green hit becomes a power shot.
export const FULL_CHARGE = 3;
export const comboRear = new Combo();
const combo = () => (game.hit.who.near ? director.combo : comboRear);
const embers = () => (game.hit.who.charge || 0) >= FULL_CHARGE;
const currentSwing = () =>
  playerShot({
    type: game.hit.shape.type,
    power: game.hit.shape.power,
    dt: game.hit.dt,
    aim: game.hit.shape.aim,
    side: game.hit.side,
    high: game.hit.high,
    volley: game.hit.volley,
    fire: embers(),
    win: game.hit.win,
    wrist: game.hit.shape.wrist,
    time: byTiming(),
    toss: game.hit.toss,
    combo: combo().n,
  });
export function playShot() {
  if (game.hit.waiting) {
    game.hit.waiting = false;
    targets(game.hit, game.hit.who.player);
  }
  if (game.hovers) {
    game.hit.from = ball.position.clone();
    game.hovers = null;
  }
  const shape = game.hit.shape,
    shot = currentSwing();
  if (!game.hit.who.near) {
    shot.x *= -1;
    shot.side *= -1;
  } // computed as seen by the figure, at the back right is left
  const warm = game.warm < game.warmUpHits,
    impactForce =
      embers() && !game.hit.toss && shot.err === 0 && !shot.fault && !['lob', 'stopShot'].includes(shot.look);
  game.hit.impactForce = impactForce;
  if (impactForce) shot.c = { ...shot.c, t1: shot.c.t1 * 0.86 };
  if (warm && game.hit.toss) {
    shot.err = 0;
    shot.c.land = Math.min(shot.c.land, 6);
  }
  if (warm) {
    shot.fault = null;
    shot.roller = false;
    shot.x = clamp(shot.x, -5.2, 5.2);
    if (!shot.c.air) shot.c.land = Math.min(shot.c.land, 10.5);
  }
  const { look, power, fault } = shot,
    off = shot.err > 0,
    fire = !off && (look === 'smash' || (power > 0.3 && embers()) || power > 0.8);
  let s,
    taker = null; // whoever stands at the net and gets to the ball there
  if (shot.roller) s = makeRoller(game.hit.from, game.hit.dir);
  else if (fault === 'netTouch') s = makeNetted(game.hit.from, shot.x, game.hit.dir);
  else {
    // The target is the bounce. After that the ball flies on straight.
    let c = shot.c;
    const deep = Math.abs(game.hit.from.z),
      across = whoTakes(game.hit.dir > 0 ? NEAR_TEAM : FAR_TEAM, shot.x);
    // A high emergency shot is an invitation to smash for the human on the other side
    const invitation =
      look === 'rescue' && !fault && !warm && human(across) && !(game.hit.dir > 0 && !game.hit.who.player);
    if (invitation) {
      c = { ...FOE.high(0), t1: 1.15 };
      shot.x = clamp(shot.x, -2, 2);
    }
    const front = !warm && !fault && !invitation && !game.hit.toss && atNet(game.hit.dir > 0 ? NEAR_TEAM : FAR_TEAM);
    if (front && look === 'stopShot') {
      if (Math.abs(shot.x - front.g.position.x) < 2.4) taker = front;
    } else if (front && !human(front) && !['lob', 'smash', 'rescue'].includes(look)) {
      // The computer at the net takes whatever passes closely. The harder the ball, the less it reaches. A lob goes over it.
      const x = lerp(game.hit.from.x, shot.x, (deep + FRONT_Z) / (deep + c.land));
      if (Math.abs(x - front.g.position.x) < 1.9 - power) {
        taker = front;
        shot.x = x;
        c = { t1: c.t1 * 0.8, bow: 0.9, reach: FRONT_Z - 0.3, high: 1.25, air: true };
      }
    }
    // From close up the ball gets there faster
    if (look !== 'smash' && !invitation)
      c.t1 *= clamp((deep + (c.air ? c.reach : c.land)) / 18, c.air ? 0.75 : 0.55, 1.1);
    const k = c.air ? 1 : (deep + c.land) / (deep + c.reach);
    s = makeShot(
      game.hit.from,
      game.hit.from.x + (shot.x - game.hit.from.x) / k,
      game.hit.dir,
      invitation ? 'high' : look,
      c,
    );
    s.curve =
      c.air || look === 'smash' ? 0 : (look === 'topspin' ? 0.9 : 0.4) * power * Math.sign(game.hit.from.x - shot.x);
  }
  if (look === 'slice' && !off && !fault && s.t2 > 0) {
    const gone = (0.8 + 1.3 * power) * (Math.sign(shot.x) || 1);
    s.end.x += gone;
    s.v.x = (s.end.x - s.bounce.x) / s.t2;
  }
  if (!off && !fault && !warm && (look === 'topspin' || look === 'drive')) dragging(s, 0.5 + 0.7 * power);
  s.fault = fault;
  s.roller = shot.roller;
  s.power = power;
  s.hot = (look === 'smash' || impactForce || shot.rocketServe) && !off && !!game.hit.who.player;
  s.winner = false;
  s.who = game.hit.who;
  s.serveBy = !!game.hit.toss;
  // Who takes the ball over there?
  // Does the combo go on?
  const K = combo(),
    followUp =
      warm || fault || !game.hit.who.player
        ? ''
        : K.swingHit({
            x: s.bounce.x,
            land: taker ? shot.c.land : Math.abs(s.bounce.z),
            look,
            power: shot.raw ?? power,
            err: shot.err,
          });
  if (game.hit.dir < 0) {
    game.foe = taker || (game.hit.toss ? game.serve.r : whoTakes(FAR_TEAM, s.end.x));
    s.waiting = human(game.foe);
  } else {
    game.me = taker || (game.hit.toss ? game.serve.r : whoTakes(NEAR_TEAM, s.end.x));
    Object.assign(s, { shift0: 0, recover: game.foe.g.position.x * 0.4 });
  }
  const toHuman = human(game.hit.dir < 0 ? game.foe : game.me);
  if (toHuman || game.hit.dir > 0)
    s.tight = Math.max(0.6, Math.max(0.75, 1 - 0.015 * game.rally) * (1 - 0.06 * Math.min(4, Math.max(0, K.n - 1)))); // Combos make it harder for a human on the other side as well
  game.shot = s;
  game.hit.shot = shot;
  if (game.hit.who.player) {
    toPhone({ type: 'flight', target: Math.round(shape.aim * 100) / 100, followUp, combo: K.n }, game.hit.who);
    if (followUp && game.hit.who.player === 'self')
      setTimeout(() => api.haptics('afterPress', Math.min(1, 0.5 + 0.12 * K.n)), 170);
  }
  setTrail(fire ? 'fire' : off ? 'matt' : look, s.hot ? 2.8 : fire ? 1.5 + power * 0.8 : off ? 0.7 : 0.7 + power * 1.1);
  if (warm && ++game.warm === game.warmUpHits) {
    game.warmedUp = true;
    remember();
    game.warmDone = true;
  }
  if (game.hit.dir < 0) {
    // Does the opponent get there? Only that decides about your point.
    const fp = game.foe.g.position;
    const lf = isTooSlow(game.foe, s);
    s.stretch = shot.roller ? 2 : Math.max(lf, distance(game.foe, s, look));
    s.sluggish = lf > 1;
    giveTime(s, game.foe);
    s.winner = !fault && !warm && director.focus === 'everything' && s.stretch > 1;
    if (s.winner) s.waiting = false;
    if (s.winner && look === 'smash') s.v.y = 6.5; // bounces into the crowd
    if (!fault) s.reach = Math.abs(s.end.x - game.foe.g.position.x);
    director.shift({ err: shot.err, power: shot.raw, stretch: s.stretch });
    // Taken early at the net: the other side has less time, that soon brings a ball to smash
    if (game.hit.who.front && !game.hit.high && shot.err === 0 && power > 0.25) {
      director.rushed = true;
      director.pressure += 0.35;
    }
    if (impactForce) director.pressure = Math.min(director.pressure + 0.25, director.rushed ? 9 : 1); // that costs them strength
    if (fault || (s.sluggish && s.winner)) {
      if (!(game.foe.act?.kind === 'dive' && game.foe.act.done !== null)) game.foe.act = null;
    } // too late: gets up and can only run after it
    else if (s.stretch > 0.45)
      move(
        game.foe,
        s.stretch > (justDived(game.foe) ? 0.62 : 0.52)
          ? diveFor(s, game.foe, s.winner)
          : chooseMove(s, game.foe, Math.max(4, s.reach)),
      );
    else move(game.foe, chooseMove(s, game.foe, Math.abs(s.end.x - fp.x)));
  } else {
    const lm = isTooSlow(game.me, s);
    s.stretch = shot.roller ? 2 : Math.max(lm, distance(game.me, s, look));
    s.sluggish = !fault && !warm && lm > 1;
    s.ace = !fault && !warm && s.stretch > 1;
    giveTime(s, game.me);
    runUp(s, s.type);
  }
  offerEarly(s);
  if (!fault) {
    callTurn();
    if (toHuman && !s.hot) sense(game.hit.dir < 0 ? game.foe : game.me, 'distant', 0.3 + 0.5 * power);
  }
  if (!warm && game.hit.who.player) gainCharge(game.hit.who, shot, impactForce, followUp);

  const dive0 = game.hit.who.act?.kind === 'dive',
    clean = shot.err === 0 && power > 0.25,
    smash = look === 'smash' && power > 0.5;
  if (shot.err === 0 && ringMode && game.hit.who.player) {
    cuePop.position.copy(game.hit.from);
    cuePop.scale.setScalar(impactForce ? 1.15 : 1);
    cuePop.material.color.copy(impactForce ? GOLD : GREEN);
    cuePop.material.opacity = 1;
  }
  tempoShown(40 + 150 * power + (smash && clean ? 55 * power : 0), off);
  (game.hit.dir < 0 ? game.foe : game.me).hopAt = game.T;
  ball.scale.setScalar(clean ? 1.5 + 0.5 * power : 1.2);
  if (game.hit.who.smear)
    game.hit.who.smear.mat.uniforms.fireHit.value = impactForce || shot.rocketServe || (smash && clean) ? 1 : 0;
  if (game.hit.who.smear)
    game.hit.who.smear.mat.uniforms.c.value.set(
      impactForce || shot.rocketServe ? 0xffb01f : shot.err === 0 ? 0x8dffb4 : 0xf4fbff,
    );
  game.shake = Math.max(game.shake, 0.05 + 0.2 * power * power);
  game.kick = Math.max(game.kick, 0.6 * power);
  game.cheer = Math.max(game.cheer, Math.min(0.5, game.rally * 0.05));
  if (power > 0.55 && !dive0 && !game.hit.toss)
    game.hit.who.swingOf = {
      T: game.T,
      k: impactForce || smash ? 1 : (power - 0.4) * 0.8,
      turnBy: impactForce && !smash ? game.hit.who.side * (game.hit.who.near ? 1 : -1) : 0,
      duration: impactForce ? 0.55 : 0.42,
    };
  if (clean) {
    burst(game.hit.from, Math.round(3 + 22 * power * power), fire ? 0xffa51f : 0xfff27a);
    impact(
      game.hit.from,
      0.12 + 0.4 * power * power,
      fire ? 0xffa02a : game.hit.hitQuality === 'perfect' ? 0x7dffb0 : 0xe8ff7a,
    );
  }
  // Nothing that changes the whole picture at once (darkening, speed lines, a strong zoom): AirPlay sends a video, and that is
  // exactly what makes it stutter. The force is in the trail, the sparks, the sound and the vibration.
  const now = performance.now(),
    dive = game.hit.who.act?.kind === 'dive',
    frontSide = Math.abs(game.hit.from.z) < 6.8;
  if (smash && clean) {
    game.shake = 0.3;
    game.kick = 0.9;
    shout(t('banners.smash'));
    game.cheer = 1.2;
    burst(game.hit.from, 28, 0xff4a12, 1.6);
    impact(game.hit.from, 0.68, 0xff7a1f);
  } else if (shot.rocketServe) {
    game.shake = 0.25;
    game.kick = 0.8;
    shout(t('board.rocket'));
    game.cheer = 1;
    burst(game.hit.from, 24, 0xffa51f, 1.4);
    impact(game.hit.from, 0.62, 0xffc23a);
  } else if (impactForce) {
    game.shake = 0.25;
    game.kick = 0.8;
    shout(t('board.fireball'));
    game.cheer = 1;
    burst(game.hit.from, 28, 0xffa51f, 1.5);
    impact(game.hit.from, 0.68, 0xffc23a);
  } else if (!warm && savedBall(shot)) {
    game.kick = Math.max(game.kick, 0.9);
    shout(t('board.saved'));
    game.cheer = Math.max(game.cheer, 0.95);
    sounds.gasp();
    if (game.hit.who.player) sense(game.hit.who, 'point', 0.7, 300, false);
  } else if (game.hit.toss && !shot.fault) {
    game.kick = Math.max(game.kick, 0.9);
    game.shake = Math.max(game.shake, 0.18);
  } else if (fire && clean) {
    game.kick = Math.max(game.kick, 0.7);
  }
}
// Ran far or dived and still hit in the green: that charges the ring twice, and the stadium gasps.
const savedBall = (shot) => !game.hit.toss && !game.hit.high && shot.err === 0 && !shot.fault && game.hit.reach > 6;
function gainCharge(p, shot, impactForce, followUp) {
  const previous = p.charge || 0;
  if (game.hit.toss && !shot.rocketServe) return;
  p.ignited = !!impactForce;
  p.charge = impactForce
    ? 0
    : shot.err > 0 || shot.fault
      ? setup.skill === 'relaxed' && !shot.fault
        ? Math.max(0, previous - 1)
        : 0
      : Math.min(FULL_CHARGE, previous + (followUp || savedBall(shot) ? 2 : 1));
  if (p.charge > previous && p.charge < FULL_CHARGE) sense(p, 'arch', p.charge / FULL_CHARGE, 300, false);
  if (previous > 0 && !p.charge && !impactForce) sense(p, 'empty', 1, 320, false);
  if (p.charge === FULL_CHARGE && previous < FULL_CHARGE) {
    if (p.player === 'self') setTimeout(() => api.haptics('full'), 260);
    else toPhone({ type: 'full' }, p);
  }
}
