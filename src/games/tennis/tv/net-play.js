// Doubles, the heart of it: every ball simply comes over, and you decide with your timing who takes it. Swing early and the
// figure at the net volleys it. Let it pass and the one at the baseline gets it. Nothing is chosen by chance.
import { ball, clamp } from './graphics.js';
import { FAR_TEAM, FRONT_Z, NEAR_TEAM, atNet, human, receiver } from './players.js';
import { callTurn, chooseMove, poses } from './movement.js';
import { game } from './state.js';
import { ballAt } from './flight.js';

const PLANE = FRONT_Z - 0.4; // here the figure at the net meets the ball
const EARLIEST = -0.26,
  LATEST = 0.24; // real seconds next to the moment when the ball passes the figure at the net

/** Can the figure at the net get to this ball as well? Then s.early says when and where. Call it when the flight is final. */
export function offerEarly(s) {
  s.early = null;
  const p = atNet(s.dir > 0 ? NEAR_TEAM : FAR_TEAM);
  // A serve has to bounce first
  if (!p || !human(p) || receiver(s) === p || s.fault || s.roller || s.ace || s.winner || s.serveBy) return;
  let t = s.t0;
  while (t < s.tHit && ballAt(s, t).z * s.dir < PLANE) t += 0.01;
  const point = ballAt(s, t),
    far = Math.abs(point.x - p.g.position.x);
  if (t >= s.tHit - 0.15 || point.y > 2.9 || point.y < 0.25) return; // a lob flies over it
  if (far > Math.min(3.4, 1.3 + (t - game.T) * 3)) return; // passed on the other side
  const h = poses.get(p.player);
  s.early = {
    p,
    t,
    point,
    end: point,
    far,
    side: h && Math.abs(h.dir.x) > 0.4 ? Math.sign(h.dir.x) : point.x * s.dir >= p.g.position.x * s.dir ? 1 : -1,
  };
}
/** at: game time of the swing, shift: how late this player usually swings in seconds. Takes the ball at the net if that is closer. */
export function swungAtNet(s, at, shift) {
  if (!s.early) return false;
  const front = (at - s.early.t) / game.rate - shift,
    back = (at - s.tHit) / game.rate - shift;
  if (front < EARLIEST || front > LATEST || Math.abs(front) > Math.abs(back)) return false;
  const { p, t, point, far, side } = s.early,
    other = receiver(s);
  if (other.act && other.act.done === null) other.act = null; // stops running for it
  if (s.dir > 0) game.me = p;
  else game.foe = p;
  Object.assign(s, { early: null, atNet: true, tHit: t, end: point.clone(), reach: far, gap: 0.9, locked: false });
  p.side = side;
  p.act = t - game.T > 0.12 ? chooseMove(s, p, far) : null;
  callTurn();
  return true;
}
/** Where the figure at the net runs while the ball comes: [x, z, seconds left], null if there is nothing to get */
export function runToNet(p, s) {
  const e = s.early;
  if (e?.p !== p || game.T > e.t + 0.08) return null;
  return [e.point.x - e.side * 0.9 * s.dir, e.point.z + 0.5 * s.dir, clamp(e.t - game.T - 0.05, 0.05, 2)];
}
/** The TV shows the ball late, so the swing for it comes late too. It is hit where it was. */
export const hitPoint = (s) => (s.atNet && game.T > s.tHit ? ball.position.copy(s.end) : ball.position);
