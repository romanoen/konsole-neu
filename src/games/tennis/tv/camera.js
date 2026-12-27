// Draws one frame: camera, celebration and name tags.
import { adapt, ball, camera, clamp, draw, fountain, lerp, updateBall, updateSmear, updateStage } from './graphics.js';
import { $ } from './ui.js';
import { FAR_TEAM, NEAR_TEAM, atBaseline, everyone, receiver, splitScreen } from './players.js';
import { feel } from './atmosphere.js';
import { sweat, updateRacket } from './movement.js';
import { arcs, cue, cueHeld, cuePop, disc, flame, target, updateCue } from './cue.js';
import { game, menu, onBeach, tempo } from './state.js';
import { hasFireball, showCharge, showStrength } from './hud.js';
import { IN_HAND_TIME, serve } from './serve.js';
import { step } from './rally.js';
import { choice, openMenu, switchLight } from './menu-control.js';

/* ---------- Picture ---------- */
const newView = () => ({ x: 0, y: 8.2, z: 24.2, lx: 0, ly: 0.9, lz: 0, roll: 0, near: 0, fov: 0 });
export const views = [newView(), newView()];
const HALF = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const mp = new THREE.Vector3();
export const venue = new THREE.Vector3();
let menuT = 0,
  push = 0;
let last = performance.now();
export function frame(now) {
  // Little happens in the menu, 30 frames/s are enough there. While calibrating and when the ball flies in it stays smooth.
  const leisurely = menu.open && !game.intro && !choice.flight && $('calibration').hidden;
  if (leisurely && now - last < 26) return;
  if (!leisurely) adapt(now - last, game.state !== 'play' || menu.open);
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  // Slow motion only very briefly after a winner. Smashes run at full speed.
  const want = game.state === 'pause' && now < game.replay ? 0.25 : 1;
  game.slow = lerp(game.slow, want, 1 - Math.exp(-dt * 14));
  game.rate = game.slow * tempo;
  step(dt * game.rate); // The ball never stops for effect: together with the delay of the TV that looks like stuttering
  target.material.opacity = Math.max(0, target.material.opacity - dt * 1.1);
  target.scale.setScalar(lerp(target.scale.x, 1, 0.12));
  game.kick *= 0.9;
  if (game.state === 'pause' && now > game.next) {
    game.slow = 1;
    if (game.isOver) openMenu(game.outcome);
    else serve();
  }

  game.cheer = Math.max(0, game.cheer - dt * 0.6);
  updateRacket(dt);
  game.shake *= 0.86;
  if (!menu.open && camera.view) {
    camera.clearViewOffset();
    push = 0;
  }
  const two = splitScreen();
  $('tennis').classList.toggle('splitScreen', two);
  camera.aspect = innerWidth / innerHeight / (two ? 2 : 1);
  moveCamera(views[0], NEAR_TEAM, 1, dt);
  if (two) moveCamera(views[1], FAR_TEAM, -1, dt);
  else Object.assign(views[1], newView());
  if (menu.open) {
    // lineup at the net, seen from the side
    menuT += dt;
    const w = Math.sin(menuT * 0.35);
    const wide = everyone.length > 2 ? 1 : 0;
    camera.position.set(8.6 + 1.6 * wide, 1.95 + 0.12 * w, w * 0.9);
    camera.lookAt(0, 1.32, 0);
    camera.fov = 43 + 15 * wide;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    game.intro?.picture(dt);
    // The text is on the left, so the picture with the figures moves to the right
    push = lerp(push, game.intro || !$('calibration').hidden ? 0 : 1, 1 - Math.exp(-dt * 5));
    camera.setViewOffset(innerWidth, innerHeight, -0.215 * innerWidth * push, 0, innerWidth, innerHeight);
  } else if (game.celebration && !two) {
    celebrate();
  } else if (game.flight && !two) followBall();
  else {
    game.flight = 0;
    projectPoint(views[0]);
  }
  const show = (menu.open || everyone.length > 2 || two) && $('calibration').hidden && !game.intro;
  for (const p of everyone)
    p.nameTag.hidden = !(show && (menu.open || (p.player && (!two || (p.near ? NEAR_TEAM : FAR_TEAM).length > 1))));
  nameTags(two ? NEAR_TEAM : everyone, 1, 0, two ? 0.5 : 1);
  updateBall(!!game.shot || !!game.intro?.ball, dt, now / 1000);
  for (const p of everyone) updateSmear(p, dt);
  sweat(dt);
  showStrength(two);
  ball.scale.setScalar(
    lerp(
      ball.scale.x,
      game.shot &&
        (game.shot.type === 'holding' ||
          (game.shot.type === 'toss' && (game.T - game.shot.t0) / game.shot.t1 < IN_HAND_TIME))
        ? 0.7
        : 1,
      1 - Math.exp(-dt * 14),
    ),
  );
  updateStage(dt, feel(dt), !menu.open && game.state === 'play');
  showCharge(two);
  hasFireball();
  updateCue(dt);
  if (menu.open) switchLight();
  if (!two) return draw(everyone);
  // The ring only belongs into the picture of whoever should hit
  const rear = game.shot && !receiver(game.shot).near,
    pop = game.hit && !game.hit.who.near,
    rings = [cue, cueHeld, disc, flame, ...arcs],
    previous = rings.map((m) => m.visible),
    popt = cuePop.visible;
  for (const m of rings) m.visible &&= !rear;
  cuePop.visible &&= !pop;
  draw(everyone, () => {
    projectPoint(views[1]);
    nameTags(FAR_TEAM, -1, 0.5, 0.5);
    rings.forEach((m, i) => {
      m.visible = previous[i] && !!rear;
    });
    cuePop.visible = popt && !!pop;
    for (const m of [...rings, cuePop]) m.quaternion.copy(HALF).multiply(camera.quaternion);
  });
}
// A camera runs along behind its team, leans into curves and moves closer before a smash.
// around: 1 front, -1 back. At the back everything is computed turned around the net post, see the moving group in graphics.js.
// It stands far back and zooms in: that makes the court look wide and the opponent big.
const CAMERA_FOV = 35;
// While the camera moves, every single point of the picture changes. AirPlay then has to send more than twice as much, and on the TV
// the game stutters. So during play it stands still where it sees the whole court,.
const STILL = { x: 0, y: 8.25, z: 24.1, lx: 0, ly: -0.35, lz: -0.1 };
const standsStill = () => !splitScreen();
function moveCamera(v, team, around, dt) {
  if (standsStill()) {
    const c = 1 - Math.exp(-dt * 6);
    for (const k in STILL) {
      const to = STILL[k] + (k === 'ly' && onBeach() ? 0.75 : 0);
      v[k] = Math.abs(to - v[k]) < 0.003 ? to : lerp(v[k], to, c);
    }
    v.roll = v.near = v.fov = 0;
    return;
  }
  const s = game.shot,
    highIn = game.state === 'play' && s && s.dir === around && s.type === 'high',
    close = highIn ? clamp(1 - (s.tHit - game.T) / 0.35, 0, 1) : 0;
  const c = 1 - Math.exp(-dt * 4.5),
    e = team.length > 1 ? null : team[0];
  mp.set(0, 0, 0);
  const back = atBaseline(team);
  for (const p of team) mp.addScaledVector(p.g.position, around / team.length);
  if (back) mp.set(lerp(back.g.position.x * around, mp.x, 0.4), 0, back.g.position.z * around); // it stays behind the one at the back
  // For your own serve the camera moves lower behind the player and looks at the target box
  const serveUp = game.state === 'play' && s && s.dir === around && (s.type === 'holding' || s.type === 'toss') ? 1 : 0;
  if (serveUp) mp.copy(s.who.g.position).multiplyScalar(around).setY(0);
  v.x = lerp(v.x, mp.x * (serveUp ? 0.95 : 0.7), c);
  v.z = lerp(v.z, mp.z + 12.6 - close * 1.8 - serveUp * 4.6, 1 - Math.exp(-dt * (serveUp ? 3 : 7)));
  v.y = lerp(v.y, 7.1 + mp.z * 0.1 - close * 1.9 - serveUp * 3.1, c);
  const sea = onBeach() ? 0.75 : 0; // on the beach it looks a touch higher, so the horizon is in the picture
  v.lx = lerp(v.lx, mp.x * 0.4 + clamp(ball.position.x * around, -7, 7) * 0.12, c);
  const point = game.state === 'pause' && game.warm >= game.warmUpHits && !splitScreen(); // after the point it looks up at the scoreboard for a moment
  v.ly = lerp(v.ly, highIn ? 1.6 : serveUp ? -1.35 : point ? 3.3 : -0.35 + sea, point ? 1 - Math.exp(-dt * 2.6) : c);
  v.lz = lerp(v.lz, mp.z - 11.6, 1 - Math.exp(-dt * 7));
  v.roll = lerp(v.roll, e ? clamp(-e.vx * around * 0.004, -0.05, 0.05) : 0, c);
  v.near = Math.max(close, serveUp && s.type === 'toss' ? 0.55 * clamp(1 - (s.tHit - game.T) / s.t1, 0, 1) ** 2 : 0);
  v.fov = e ? clamp(Math.abs(e.vx) * 0.25, 0, 3) : 0;
}
export const turn = (p, w) => {
  p.g.rotation.y = w;
  p.flip = Math.cos(w) < 0 ? -1 : 1;
};
// Won: the camera moves in front of the winner
function celebrate() {
  const { p, T } = game.celebration,
    t = (performance.now() - T) / 1000,
    k = clamp((t - 0.35) / 1.3, 0, 1),
    e = k * k * (3 - 2 * k),
    g = p.g.position,
    w = 0.75 - 0.22 * t;
  projectPoint(views[0]);
  if (t > 0.5 && t < 3.4)
    for (const x of [-5.2, -3.1, 3.1, 5.2]) if (Math.random() < 0.75) fountain(g.x + x, g.z - 4.6);
  mp.set(g.x + Math.sin(w) * 4.6, 1.5, g.z + Math.cos(w) * 4.6);
  if (p.near) turn(p, Math.PI * e); // at the front they turn around for that, the crowd is behind them
  camera.position.lerp(mp, e);
  venue.set(lerp(views[0].lx, g.x, e), lerp(views[0].ly, 1.25, e), lerp(views[0].lz, g.z, e));
  camera.lookAt(venue);
  camera.fov = lerp(CAMERA_FOV, 40, e);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
// Kick-off: from the stand down behind the player
function followBall() {
  const t = (performance.now() - game.flight) / 2500;
  if (t >= 1 || !$('calibration').hidden) {
    game.flight = 0;
    return projectPoint(views[0]);
  }
  const e = t * t * (3 - 2 * t),
    v = views[0],
    w = -0.95 + 0.95 * e,
    r = lerp(17, v.z + 1, e);
  projectPoint(v);
  mp.set(Math.sin(w) * r + v.x * e, lerp(8.6, v.y, e), Math.cos(w) * r - 1 * e);
  camera.position.copy(mp);
  venue.set(v.lx * e, lerp(2.6, v.ly, e), lerp(-3, v.lz, e));
  camera.lookAt(venue);
  camera.fov = lerp(58, CAMERA_FOV, e);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
function projectPoint(v) {
  // A short soft swing instead of random jumps from picture to picture, those look like stuttering on the TV
  const T = performance.now() / 1000,
    kick = standsStill() ? 0 : game.kick,
    swing = standsStill() ? 0 : 0.22 * game.shake;
  camera.position.set(v.x + swing * Math.sin(T * 52), v.y + swing * Math.sin(T * 67), v.z);
  camera.lookAt(v.lx, v.ly, v.lz);
  camera.rotateZ(v.roll);
  camera.fov = (camera.aspect < 1 ? 52 : CAMERA_FOV) - 4.3 * kick - 3.6 * v.near + v.fov * 0.7;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
// Names above the heads, from..wide is the part of the screen
function nameTags(team, around, from, wide) {
  for (const p of team) {
    if (p.nameTag.hidden) continue;
    venue.copy(p.g.position);
    venue.x *= around;
    venue.z *= around;
    venue.y += 2.12;
    venue.project(camera);
    p.nameTag.style.transform = `translate(${((from + ((venue.x + 1) / 2) * wide) * innerWidth).toFixed(1)}px, ${(((1 - venue.y) * innerHeight) / 2).toFixed(1)}px) translate(-50%, -100%)`;
  }
}
