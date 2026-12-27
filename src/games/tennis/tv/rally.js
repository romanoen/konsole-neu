// One step of the game: where the ball is, who hits it next, who missed it.
import { t } from '@console/i18n';
import { runToNet } from './net-play.js';
import { ball, clamp, dust, lerp, netHit } from './graphics.js';
import { sounds } from './atmosphere.js';
import { FAR_TEAM, FRONT_Z, NEAR_TEAM, PLAYER_Z, atBaseline, duel, everyone, human, receiver } from './players.js';
import { HEAVY_LEGS, RETURN_PACE, markAsHit, movePlayer, poses, turnSide } from './movement.js';
import { markGround } from './cue.js';
import { LATE, PULLS, director, game, timingWindow } from './state.js';
import { ballAt } from './flight.js';
import { showCall, toPhone } from './hud.js';
import {
  CATCH_AFTER,
  IN_HAND_TIME,
  cpuServe,
  holdBall,
  holdToss,
  impactAt,
  scorch,
  serveFault,
  servePosition,
} from './serve.js';
import { foeShoots } from './opponent.js';
import { endPoint } from './points.js';
import { WHY, compensation, playShot, sense, strike } from './swing.js';
import { venue } from './camera.js';
import { figureLooks } from './menu-control.js';

// What was the reason? Short and always understandable.

// Doubles with one figure at the net: where do they stand while the ball is on the other side?
function formationSpot(p, s) {
  const z = p.near ? 1 : -1;
  if (p.front) return [p.homeX * 2.1 + clamp(s.end.x, -5, 5) * 0.12, z * FRONT_Z];
  return [p.homeX * 0.9 + s.end.x * 0.12, z * (duel() ? 11.4 : p.near ? director.myDepth : -director.foeDepth)];
}
const inFormation = (p) => (p.near ? NEAR_TEAM : FAR_TEAM).formation;
// Everybody who is not at the ball holds their side
function updateContact(s, dt) {
  for (const p of everyone) {
    if (p === game.me || p === game.foe) continue;
    if (inFormation(p)) {
      const run = runToNet(p, s);
      if (run) movePlayer(p, ...run, dt);
      else movePlayer(p, ...formationSpot(p, s), 0.9, dt, RETURN_PACE);
      continue;
    }
    const depth = duel() ? 11.4 : p.near ? director.myDepth : human(p) ? 11.4 : -director.foeDepth;
    movePlayer(p, p.homeX * PLAYER_Z + s.end.x * 0.1, (p.near ? 1 : -1) * depth, 0.9, dt, RETURN_PACE);
  }
}
// It is a human's turn: wait for their swing, otherwise the point is lost
function waitForHuman(p, s, left) {
  const q = game.queued;
  if (q) {
    // The ball is there, the racket still swinging: the ball stays on the strings for a moment.
    if (left <= 0 && (q.shape || game.T - q.start > (PULLS + 0.06) * game.rate)) strike();
  } else if (left < -(LATE * Math.max(0.8, timingWindow()) + compensation() / 1000) * game.rate) {
    const why = s.ace
      ? t('call.wrongFooted')
      : game.tried === 'early'
        ? t('call.early')
        : game.tried === 'late'
          ? t('call.late')
          : t('call.missed');
    s.missedAt = game.T;
    p.charge = 0;
    if (p.act) p.act.done = game.T;
    toPhone({ type: 'miss', label: why }, p);
    sense(p, 'breeze', 1, 0, false);
    if (s.serveBy) endPoint(!p.near, t('call.ace'));
    else endPoint(!p.near, why);
  }
}
export function step(dt) {
  game.T += dt;
  const s = game.shot;
  // The ball waits on the strings for a swing that has started. For those who swing late because the TV is late it slows down as well.
  const late = s && game.T - s.tHit;
  if (
    s &&
    s.waiting &&
    late > 0 &&
    game.state === 'play' &&
    (game.queued || (human(receiver(s)) && !s.ace && !s.fault && late < (compensation() / 1000) * game.rate))
  )
    s.haltAt = Math.min(game.T - s.tHit, (s.haltAt || 0) + dt * 0.8);
  if (!s) {
    for (const p of everyone) movePlayer(p, ...figureLooks(p), 1, dt);
    return;
  }
  if (s.type === 'holding' || (s.type === 'toss' && !game.hovers)) {
    for (const p of everyone) if (p !== s.who) movePlayer(p, ...servePosition(p), 0.7, dt);
    if (s.type === 'holding') {
      if (game.state === 'play') holdToss(s, dt);
      return;
    }
    ball.position.copy(ballAt(s, game.T));
    const p = s.who,
      left = s.tHit - game.T,
      q = game.queued,
      inHand = (game.T - s.t0) / s.t1 < IN_HAND_TIME;
    if (inHand) {
      const g = p.g.position,
        d = s.dir;
      s.pressure *= Math.exp(-dt * 13);
      p.serving = {
        x: (ball.position.x - g.x) * d,
        y: ball.position.y - lerp(0.085, -0.09, s.pressure) - g.y,
        z: (ball.position.z - g.z) * d,
        pressure: 0,
        fixed: true,
      };
    }
    movePlayer(p, p.g.position.x, p.g.position.z, 1, dt);
    if (inHand) {
      venue.copy(p.palm);
      venue.y += lerp(0.085, -0.09, s.pressure);
      ball.position.lerp(venue, 1 - clamp(((game.T - s.t0) / s.t1 / IN_HAND_TIME - 0.55) / 0.45, 0, 1) ** 2);
    }
    if (game.state !== 'play') return;
    if (!human(p)) {
      if (left <= 0) cpuServe(p);
      return;
    }
    if (q) {
      if (left <= 0 && (q.shape || game.T - q.start > (PULLS + 0.06) * game.rate)) strike();
    } else if (left < -CATCH_AFTER * game.rate) holdBall(p, true);
    return;
  }
  ball.position.copy(ballAt(s, game.T));
  scorch.material.opacity = Math.max(0, scorch.material.opacity - dt * 0.22);
  // Just hit, the target is only certain with the follow-through: the ball is already on its way over
  if (game.hovers) {
    const w = game.hovers,
      t = game.T - w.T;
    if (game.state !== 'play') {
      game.hovers = null;
      return;
    }
    ball.position.copy(w.from);
    ball.position.z += game.hit.dir * w.v * t;
    ball.position.y += w.upright * t;
    if (t > 0.13 * game.rate) playShot();
    return;
  }
  if (!s.bounced && !s.air && game.T - s.t0 > s.t1) {
    s.bounced = true;
    sounds.bounce();
    if (!s.fault && !s.winner) sense(receiver(s), 'thud', 0.35 + 0.55 * (s.power ?? 0.3));
    if (s.power > 0.6) dust(s.bounce, 6);
  }
  const left = s.tHit - game.T;
  // Mistake: the point is lost as soon as you see it
  if (s.fault && game.state === 'play' && (s.bounced || (s.air && left <= 0))) {
    if (s.serveBy) serveFault(s);
    else {
      markGround(s.bounce, 0xff3d3d);
      if (s.fault === 'netTouch') {
        netHit(s.bounce.x);
        sense(s.who, 'netTouch');
      }
      toPhone({ type: 'miss', label: WHY[s.fault] }, s.who);
      endPoint(!s.who.near, WHY[s.fault]);
    }
  }
  if (s.bounced && !s.marked && game.hit) {
    s.marked = true;
    if (!s.fault && !s.air && game.hit.shot) {
      markGround(s.bounce, 0xffffff, s.power > 0.7);
      if (s.hot) impactAt(s);
    }
  }
  if (game.warmDone && game.state === 'play' && left <= 0) {
    game.warmDone = false;
    game.state = 'pause';
    game.next = performance.now() + 4200;
    game.opened = false;
    showCall(t('call.itCounts'), 3400);
    return;
  }
  updateContact(s, dt);

  if (s.dir > 0) {
    // the ball comes to the front
    // Racket held on the right: forehand side, left: backhand. The figure adjusts.
    if (!game.queued && !s.locked && left > 0.2) turnSide(game.me);
    if (s.locked) game.me.side = game.me.act?.dir || game.me.side;
    if (s.sluggish)
      movePlayer(game.me, s.end.x, s.end.z, Math.max(0.05, left), dt, HEAVY_LEGS); // runs after it until the end
    else if (s.ace)
      movePlayer(game.me, s.end.x * 0.45, s.end.z, Math.max(0.3, left), dt); // cannot get there any more
    else if (s.fault) movePlayer(game.me, game.me.g.position.x, game.me.g.position.z, 1, dt);
    else
      movePlayer(game.me, s.end.x - game.me.side * s.gap, s.end.z + (s.type === 'high' ? 0.5 : 0.75), left - 0.08, dt);
    const h = game.foe.homeX ? game.foe.homeX * PLAYER_Z : null;
    if (inFormation(game.foe)) movePlayer(game.foe, ...formationSpot(game.foe, s), 0.9, dt, RETURN_PACE);
    else
      movePlayer(
        game.foe,
        director.foeStays ? s.end.x * 0.35 : (h ?? s.recover),
        director.foeStays ? -3.9 : game.foe.player ? -11.4 : director.foeDepth + s.shift0,
        director.foeStays ? 0.75 : 0.9,
        dt,
        RETURN_PACE,
      );
    if (game.state === 'play' && !s.fault) {
      waitForHuman(game.me, s, left);
    }
    return;
  }
  // the ball flies to the back
  const across = human(game.foe);
  if (across && !game.queued && left > 0.2 && turnSide(game.foe));
  else if (!(across && (left < 0.12 || poses.has(game.foe.player))))
    game.foe.side = s.end.x <= game.foe.g.position.x ? 1 : -1;
  if (game.state === 'play') {
    const short = s.winner ? 1.9 : 1.1; // on a winner they fall a bit short
    const goX = s.end.x + game.foe.side * short,
      goZ = s.type === 'netRoller' ? -4.2 : s.end.z - 0.6;
    if (s.fault) movePlayer(game.foe, game.foe.g.position.x, game.foe.g.position.z, 1, dt);
    else movePlayer(game.foe, goX, goZ, Math.max(0.05, left - 0.05), dt);
  } else movePlayer(game.foe, game.foe.g.position.x, game.foe.g.position.z, 1, dt);
  // Hit at the net with pressure: your figure stays there. Otherwise it runs back.
  const h = game.hit?.shot,
    frontSide = game.hit && game.hit.from.z < 7.5;
  // Both at the net at the same time does not happen: if they are there, you stay back.
  const stay =
    !duel() &&
    frontSide &&
    h &&
    !game.hit.high &&
    game.foe.g.position.z < -6.5 &&
    !director.foeStays &&
    (h.look === 'stopShot' || (h.err === 0 && h.power > 0.4));
  // Otherwise the figure moves back and forth with the balance of the rally and covers the side of the ball.
  if (inFormation(game.me)) movePlayer(game.me, ...formationSpot(game.me, s), 0.8, dt, RETURN_PACE);
  else
    movePlayer(
      game.me,
      game.me.homeX ? game.me.homeX * PLAYER_Z : s.end.x * 0.16 + game.me.g.position.x * 0.2,
      stay ? 4.3 : duel() ? 11.4 : game.state === 'play' && game.hit?.high ? 8.6 : director.myDepth,
      0.8,
      dt,
      RETURN_PACE,
    );
  if (game.state !== 'play' || s.fault) return;
  if (across && !s.winner) return waitForHuman(game.foe, s, left);
  if (left > 0) return;
  if (game.foe.act) game.foe.act.done = game.T;
  markAsHit(game.foe);
  if (s.winner) {
    endPoint(
      true,
      s.serveBy
        ? t('call.ace')
        : s.type === 'smash'
          ? t('call.smashed')
          : s.roller
            ? t('call.netRoller')
            : s.sluggish
              ? t('call.wrongFooted')
              : t('call.point'),
    );
    return;
  }
  sounds.against(0.4);
  if (s.type === 'smash' || game.rally === 7 || game.rally === 11) sounds.gasp();
  let next =
    game.warm < game.warmUpHits
      ? { kind: 'drive', x: game.warm % 2 ? -2.2 : 2.2, fast: 0, tight: 1.4 } // alternating forehand, backhand
      : director.reply({
          look: s.type,
          stretch: s.stretch || 0,
          err: game.hit?.shot?.err || 0,
          power: game.hit?.shot?.power,
          wrist: !!game.hit?.shape?.wrist,
          land: game.hit?.shot?.c.land,
          foe: game.foe.g.position,
          me: (atBaseline(NEAR_TEAM) || game.me).g.position,
        });
  if (game.warm >= game.warmUpHits && game.me.fell && game.T - game.me.fell.T < 2)
    next = director.pressOn(next, game.me.fell.dir, game.hit?.shot?.err === 0);
  if (game.warm >= game.warmUpHits && next.kind !== 'high' && !next.ace) {
    // Nobody enjoys a point that is given away. Most mistakes of the opponent become a high ball that you have to smash yourself.
    const mistake = director.blunder(Math.max(s.stretch || 0, game.foe.front ? 0.55 : 0)); // volleys are difficult
    if (mistake && (game.rally < 4 || Math.random() < 0.8))
      next = director.ball('high', (Math.random() - 0.5) * 3.2, 0, 1.15);
    else next.mistakes = mistake;
  }
  foeShoots(next, ball.position.clone());
}
