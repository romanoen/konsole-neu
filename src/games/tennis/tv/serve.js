// The serve of both sides, from holding the ball to the service fault.
import { t } from '@console/i18n';
import { ball, burst, clamp, dust, groundEmbers, impact, lerp, movable, netHit, setTrail } from './graphics.js';
import { LINE } from './shot.js';
import { claps, sounds } from './atmosphere.js';
import { FAR_TEAM, NEAR_TEAM, duel, everyone, human, humans, receiver } from './players.js';
import { callTurn, markAsHit, movePlayer, poses, runUp } from './movement.js';
import { markGround } from './cue.js';
import { EARLY, director, game, tempo } from './state.js';
import { giveTime, makeNetted, makeShot } from './flight.js';
import { drawScore, matchPoint, showCall, tag, tempoShown, toPhone } from './hud.js';
import { foeShoots } from './opponent.js';
import { endPoint } from './points.js';
import { WHY, comboRear, sense } from './swing.js';
import { venue } from './camera.js';

export function serve() {
  Object.assign(game, { hovers: null, rally: 0, queued: null, tried: null, state: 'play', slow: 1, serve: null });
  const warm = game.warm < game.warmUpHits;
  const ballIn = director.start(
    game.pts[0] - game.pts[1],
    game.level.foe * (FAR_TEAM.length > 1 ? (FAR_TEAM.formation ? 0.93 : 0.86) : 1),
  );
  for (const p of everyone) {
    p.act = null;
    p.mood = null;
    if (p.swingOf) {
      p.swingOf = null;
      p.g.rotation.y = p.near ? 0 : Math.PI;
    }
  }
  comboRear.isNew();
  // The player always opens a match, the warm-up as well. After that the computer starts the rallies there.
  const opened = !game.opened;
  game.opened = true;
  game.patience = opened ? 15 : 4;
  if (warm && !duel() && !opened) {
    game.serveBy = 1;
    Object.assign(ballIn, { kind: 'drive', x: 1.6, fast: 0 });
    game.foe = FAR_TEAM[0];
    foeShoots(ballIn, new THREE.Vector3(game.foe.g.position.x + 0.6, 1.9, Math.min(game.foe.g.position.z + 0.4, -8)));
  } else {
    // The server stands behind the baseline next to the middle, the ball has to go diagonally into the service box
    const receiving = warm ? (duel() ? ((game.serveBy *= -1) < 0 ? 0 : 1) : 0) : game.score.serveBy,
      d = receiving ? -1 : 1,
      side = warm ? 1 : game.score.side,
      ownSide = side * d,
      serveUp = receiving ? FAR_TEAM : NEAR_TEAM,
      returnTeam = receiving ? NEAR_TEAM : FAR_TEAM;
    const p = serveUp[((game.gamesWon[0] + game.gamesWon[1]) >> 1) % serveUp.length];
    if (serveUp.length > 1) for (const q of serveUp) q.homeX = q === p ? ownSide : -ownSide;
    const r = returnTeam.find((q) => q.homeX === -ownSide) || returnTeam[0];
    // The server and the one who returns stay at the back, the others go to the net
    for (const team of [serveUp, returnTeam]) if (team.formation) for (const q of team) q.front = q !== p && q !== r;
    if (receiving) {
      game.foe = p;
      game.me = r;
    } else {
      game.me = p;
      game.foe = r;
    }
    game.serve = { p, r, d, side: side, ownSide, target: -ownSide, attempt: warm ? 1 : game.score.attempt };
    drawScore();
    holdBall(p);
    if (opened && p.player === 'self') showCall(t('call.yourServe'), 2600);
    if (!warm && (matchPoint() || game.pts[0] + game.pts[1] === 0)) claps(5);
    if (matchPoint()) showCall(t('call.matchPoint'), 1000);
    return;
  }
  sounds.against(0.3);
  if (matchPoint()) showCall(t('call.matchPoint'), 1000);
  tag(game.warm < game.warmUpHits ? t('menu.warmUp') : matchPoint() ? t('score.matchPoint') : t('title'));
}

// Your own serve: you hold the ball until you raise the phone. Then it flies up, and hit at the highest point
// it becomes a rocket. A failed attempt costs nothing, then you hold it again.
const TOSS_TIME = 0.92;
export const CATCH_AFTER = 0.42; // the ball comes down again and is caught this many seconds after the top
const RAISED = 0.3; // so far up the phone has to point
export const IN_HAND_TIME = 0.36;
export const RELEASE_AT = 1.98; // rises this long, stays in the hand this long of it, and is released there
// Who stands where for the serve?
export function servePosition(p) {
  const { p: serveUp, r, d, ownSide } = game.serve;
  if (p === serveUp) return [ownSide * 1.05, 12.25 * d];
  if (p === r) return [-ownSide * 3.2, -12 * d];
  return p.near === serveUp.near ? [-ownSide * 2.4, 5 * d] : [ownSide * 2.4, -(p.front ? 6 : 8) * d];
}
export function holdBall(p, again = false) {
  const d = p.near ? 1 : -1,
    [x, z] = servePosition(p),
    venue = new THREE.Vector3(x, 1.2, z);
  Object.assign(game, { queued: null, tried: null, state: 'play' });
  game.hit = null;
  p.act = null;
  game.shot = {
    type: 'holding',
    who: p,
    dir: d,
    from: venue,
    bounce: venue,
    end: venue,
    v: new THREE.Vector3(),
    t0: game.T,
    t1: 1e9,
    t2: 0,
    tHit: 1e9,
    bow: 0,
    curve: 0,
    air: true,
    waiting: true,
    bounced: false,
    missedAt: null,
    sinceT: game.T,
    upright: 0,
    onTap: again ? 2 : 0,
    bounces: again ? -9 : 0,
    catching: again ? ball.position.clone() : null,
  };
  setTrail('matt', 0);
  for (const q of everyone) q.nameTag.classList.toggle('onTurn', q === p && human(p));
  toPhone({ type: 'toss', attempt: game.serve.attempt }, p);
}
const BOUNCE_TIME = 0.66,
  TOP_Y = 1.0,
  BOTTOM_Y = 0.8; // length of one bounce, the hand leads between these heights
export function holdToss(s, dt) {
  const p = s.who,
    d = s.dir,
    h = poses.get(p.player),
    t = (game.T - s.sinceT) / game.rate,
    here = Math.hypot(p.g.position.x - s.end.x, p.g.position.z - s.end.z) < 0.35;
  if (!here && t < 2 && s.bounces >= 0) s.bounces = t + 0.18;
  const tauT = t - s.bounces,
    bounces = here && tauT >= 0 && tauT < 2 * BOUNCE_TIME,
    f = bounces ? (tauT / BOUNCE_TIME) % 1 : 0,
    free = bounces && f > 0.22 && f < 0.78,
    n = Math.floor(tauT / BOUNCE_TIME + 0.5);
  if (bounces && n > s.onTap) {
    s.onTap = n;
    sounds.bounce();
    sense(p, 'thud', 0.4);
  }
  if (matchPoint() && game.state === 'play' && performance.now() - (s.heart || 0) > 880) {
    s.heart = performance.now();
    for (const q of humans()) sense(q, 'heart', 1, 0, false);
  } // bounce twice, like everybody does
  // The hand pushes the ball down, waits and catches it again. When the ball is in the hand it really sticks to it.
  const y = !bounces
    ? TOP_Y
    : f < 0.22
      ? lerp(TOP_Y, BOTTOM_Y, (f / 0.22) ** 2)
      : free
        ? BOTTOM_Y + 0.03 * Math.sin(((f - 0.22) / 0.56) * Math.PI)
        : lerp(BOTTOM_Y, TOP_Y, 1 - ((1 - f) / 0.22) ** 2);
  s.pressure = lerp(s.pressure || 0, bounces && tauT < 2 * BOUNCE_TIME - 0.1 ? 1 : 0, 1 - Math.exp(-dt * 13));
  p.serving = { x: -0.36, y, z: -0.54, pressure: s.pressure * (y < TOP_Y - 0.02 ? 1 : 0.5) };
  movePlayer(p, s.end.x, s.end.z, 0.5, dt);
  if (free) {
    const x = 1 - Math.abs(f - 0.5) / 0.28;
    ball.position.y = lerp(s.start ?? 0.75, 0.125, 0.62 * x + 0.38 * x * x);
  } else {
    venue.copy(p.palm);
    venue.y += lerp(0.085, -0.09, s.pressure);
    const w = s.catching ? clamp(t / 0.24, 0, 1) : 1;
    if (w < 1) ball.position.lerpVectors(s.catching, venue, w * w * (3 - 2 * w));
    else {
      ball.position.copy(venue);
      s.catching = null;
    }
    s.start = ball.position.y;
  }
  s.upright = h && h.dir.y > RAISED ? s.upright + dt : 0;
  const cpu = !human(p);
  if (
    !here ||
    t < 0.3 ||
    (cpu
      ? tauT < 2 * BOUNCE_TIME + 0.3 || (bounces && f > 0.04)
      : (s.upright < 0.05 && !s.swung && t < (h ? game.patience : 2.3)) || free)
  )
    return;
  const w = makeShot(ball.position.clone(), p.g.position.x + 0.3 * d, d, 'toss', {
    air: true,
    t1: TOSS_TIME * tempo,
    bow: 0,
    reach: Math.abs(p.g.position.z) - 0.55,
    high: 3,
  });
  w.waiting = true;
  w.tight = 1.05;
  w.who = p;
  game.shot = w;
  p.act = { kind: 'serve', dir: 1, lead: 1.15, tail: 0.9, T: w.tHit, done: null };
  p.side = 1;
  w.pressure = s.pressure;
  // Swung while the ball was still in the hand: that is enough, it is hit at the top. A better timed swing replaces it.
  if (s.swung) game.queued = { ...s.swung, start: game.T, dt: -EARLY, raw: -EARLY };
  sounds.toss();
  sense(p, 'toss', 1, 0, false);
}
// The computer serves: diagonally, faster depending on its strength. It fails now and then as well.
export function cpuServe(p) {
  const A = game.serve,
    d = -A.d,
    two = A.attempt === 2,
    skill = clamp((game.level.foe - 0.8) / 0.3, 0, 1),
    fast = two ? 0.05 : lerp(0.05, 0.6, skill) + Math.random() * 0.25,
    warm = game.warm < game.warmUpHits;
  const from = ball.position.clone(),
    x = A.target * [0.9, 2.1, 3.3][(Math.random() * 3) | 0] + (Math.random() - 0.5) * 0.5,
    fault = !warm && Math.random() < (two ? 0.05 : 0.12) ? (Math.random() < 0.5 ? 'netTouch' : 'lang') : null;
  const c = {
      t1: 0.84 - 0.2 * fast,
      t2: 0.44 - 0.08 * fast,
      bow: 1,
      land: fault ? LINE.t + 0.4 + Math.random() * 0.8 : 5 + Math.random() * 1.1,
      reach: 11.8,
      high: 1.05 + 0.25 * fast,
    },
    k = (Math.abs(from.z) + c.land) / (Math.abs(from.z) + c.reach);
  const s = fault === 'netTouch' ? makeNetted(from, x, d) : makeShot(from, from.x + (x - from.x) / k, d, 'drive', c);
  Object.assign(s, {
    fault,
    who: p,
    serveBy: true,
    power: 0.35 + 0.5 * fast,
    winner: false,
    ace: false,
    stretch: 0.3,
    tight: 1.15,
    shift0: 0,
    recover: 0,
  });
  game.shot = s;
  game.hit = null;
  if (p.act) p.act.done = game.T;
  markAsHit(p);
  setTrail(fast > 0.6 ? 'fire' : 'topspin', 1 + fast * 0.6);
  sounds.against(0.6 + 0.4 * fast);
  tempoShown(95 + 90 * fast);
  game.shake = Math.max(game.shake, 0.12);
  burst(from, 6, 0xfff27a);
  if (fault) return;
  giveTime(s, receiver(s));
  receiver(s).hopAt = game.T;
  if (d > 0) runUp(s, 'drive');
  callTurn();
}
// Serve missed: the first time there is another attempt, the second time the point is lost
export function serveFault(s) {
  const p = s.who,
    where = WHY[s.fault];
  markGround(s.bounce, 0xff3d3d);
  if (s.fault === 'netTouch') {
    netHit(s.bounce.x);
    sense(s.who, 'netTouch');
  }
  toPhone({ type: 'miss', label: where }, p);
  if (game.score.mistakes()) return endPoint(!p.near, t('call.doubleFault'));
  drawScore();
  showCall(where, 1000, t('score.secondServe'));
  game.state = 'pause';
  game.next = performance.now() + 900;
}
// The smash strikes: embers, dust and a scorch mark that slowly fades
export const scorch = new THREE.Mesh(
  new THREE.CircleGeometry(0.62, 28),
  new THREE.MeshBasicMaterial({ color: 0x2a1208, transparent: true, opacity: 0, depthWrite: false }),
);
scorch.rotation.x = -Math.PI / 2;
scorch.position.y = 0.032;
movable.add(scorch);
export function impactAt(s) {
  scorch.position.x = s.bounce.x;
  scorch.position.z = s.bounce.z;
  scorch.material.opacity = 0.75;
  burst(s.bounce, 26, 0xff6a12, 1.9);
  dust(s.bounce, 6);
  groundEmbers(s.bounce);
  sense(s.who, 'impactAt');
  if (human(receiver(s))) sense(receiver(s), 'closing');
  impact(s.bounce, 0.5, 0xff8a2a);
  game.shake = Math.max(game.shake, 0.7);
}
