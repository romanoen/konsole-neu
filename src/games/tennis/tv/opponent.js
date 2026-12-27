// Shots of the computer players.
import { ball, burst, clamp, impact, setTrail } from './graphics.js';
import { FOE } from './director.js';
import { LINE } from './shot.js';
import { sounds } from './atmosphere.js';
import { FRONT_Z, NEAR_TEAM, atNet, whoTakes } from './players.js';
import { director, game } from './state.js';
import { dragging, giveTime, makeNetted, makeShot } from './flight.js';
import { callTurn, isTooSlow, runUp } from './movement.js';
import { sense } from './swing.js';

// A fireball arrives: sparks at the racket, and it pushes the figure back
function hitPointOf(p) {
  p.pushOf = 7;
  burst(ball.position, 16, 0xff8a1f, 1.2);
  impact(ball.position, 0.55, 0xff9a2a);
  game.shake = Math.max(game.shake, 0.35);
}
// The opponent plays the ball the director asks for.
export function foeShoots(b, from) {
  if (game.shot?.hot) hitPointOf(game.foe);
  if (b.mistakes) return foeFault(b, from);
  // Doubles: some balls go to your figure at the net, always so that it can reach them
  const front = !b.ace && game.warm >= game.warmUpHits && atNet(NEAR_TEAM);
  if (front && Math.sign(b.x) === front.homeX && !['high', 'overOf', 'short', 'attack', 'volley'].includes(b.kind))
    if (Math.random() < 0.3) b = { ...b, kind: 'volley' };
  const forFront = front && ['volley', 'high', 'short'].includes(b.kind);
  const c = FOE[b.kind](b.fast || 0),
    toNet = forFront && b.kind === 'volley';
  if (toNet) {
    c.reach = FRONT_Z - 0.3;
    b.x = front.g.position.x + (Math.random() - 0.5) * 3;
  }
  const way = -from.z + (c.air ? c.reach : c.land);
  if (b.kind === 'volley') c.t1 = Math.max(0.42, way * 0.052 * (1 - 0.2 * (b.fast || 0)));
  else if (!['high', 'overOf', 'short'].includes(b.kind)) c.t1 *= clamp(way / 18, 0.62, 1.1);
  game.me = forFront ? front : whoTakes(NEAR_TEAM, b.x);
  const k = c.air ? 1 : (c.land - from.z) / (c.reach - from.z),
    s = makeShot(from, from.x + (b.x - from.x) / k, 1, b.kind, c); // b.x is the bounce
  // Out is out, for them as well: their balls always bounce inside the court
  if (!s.air && Math.abs(s.bounce.x) > LINE.x - 0.05) {
    const closed = Math.sign(s.bounce.x) * (LINE.x - 0.05) - s.bounce.x;
    s.bounce.x += closed;
    s.end.x += closed;
  }
  dragging(s, { angleOf: 1.5, topspin: 1.0, slice: 1.1, drive: 0.6, deep: 0.4 }[b.kind] || 0);
  s.tight = b.tight;
  s.sluggish = director.focus === 'everything' && game.warm >= game.warmUpHits && isTooSlow(game.me, s) > 1;
  s.ace = !!b.ace || s.sluggish;
  giveTime(s, game.me);
  game.me.hopAt = game.T;
  s.shift0 = Math.random() * 1.6 - 0.6; // never stands in exactly the same place
  s.recover = game.foe.g.position.x * 0.45 + b.x * 0.12; // the opponent does not make it all the way back to the middle
  game.shot = s;
  game.hit = null;
  setTrail(b.kind === 'attack' ? 'fire' : b.kind, b.kind === 'attack' ? 1.7 : 1);
  if (b.kind === 'attack') {
    sounds.smash();
    game.shake = 0.25;
    game.foe.act = { kind: 'leap', dir: 1, T: game.T, done: game.T, lead: 0.2, tail: 0.35 };
  }
  // An attack is felt at once, before the TV shows it
  sense(game.me, b.kind === 'attack' ? 'closing' : 'distant', 0.3 + 0.4 * (b.fast || 0), 0, b.kind !== 'attack');
  runUp(s, b.kind);
  callTurn();
}
// They miss: into the net or beyond the baseline
function foeFault(b, from) {
  const lang =
    b.mistakes === 'lang'
      ? { ...FOE.drive(0.3), land: LINE.z + 0.4 + Math.random() * 0.9, reach: 14.5, high: 0.9 }
      : null;
  if (lang) lang.t1 *= clamp((lang.land - from.z) / 18, 0.7, 1.15);
  const s = lang ? makeShot(from, clamp(b.x, -4.4, 4.4), 1, 'drive', lang) : makeNetted(from, b.x, 1);
  Object.assign(s, { fault: b.mistakes, who: game.foe, shift0: 0, recover: game.foe.g.position.x * 0.5, tight: 1 });
  game.me = whoTakes(NEAR_TEAM, s.end.x);
  game.me.act = null;
  game.shot = s;
  game.hit = null;
  setTrail('matt', 0.8);
}
