// The ring around the ball that shows when to swing, and marks on the ground.
import { bounceMark, camera, clamp, movable, spark } from './graphics.js';
import { human, receiver, splitScreen } from './players.js';
import { game, greenWindow, ringMode, tempo } from './state.js';
import { FULL_CHARGE, sense, soundLead } from './swing.js';

const ringGeo = new THREE.RingGeometry(0.42, 0.56, 32);
const makeRing = () => {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  movable.add(m);
  return m;
};
export const target = makeRing();
// The hit ring: shrinks to the fixed circle and turns green when you should swing.
const FLAME_PATH =
  'M12 1.5c.6 4-4.8 6.2-6.3 10.6C4 17 7.2 22.3 12 22.300s8.300-4.300 7.300-9.300c-.5-2.500-1.900-3.700-2.600-5.700-.5 1.500-1.200 2.300-2.200 2.800C15 6.800 14.200 3.500 12 1.500z';
const cueGeo = new THREE.RingGeometry(0.5, 0.585, 48),
  cueFixedGeo = new THREE.RingGeometry(0.46, 0.5, 48);
const makeCue = (geo) => {
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  m.renderOrder = 5;
  movable.add(m);
  return m;
};
export const cue = makeCue(cueGeo),
  cueHeld = makeCue(cueFixedGeo),
  cuePop = makeCue(cueGeo);
cuePop.material.color.set(0x22d65f);
// Three arcs outside the ring: that is how full the power charge is. Inside, a disc lights up while green counts.
export const arcs = [0, 1, 2].map((i) =>
    makeCue(new THREE.RingGeometry(0.66, 0.79, 20, 1, Math.PI / 2 - (i + 1) * 2.0944 + 0.12, 2.0944 - 0.24)),
  ),
  disc = makeCue(new THREE.CircleGeometry(0.46, 40));
disc.renderOrder = 4;
export const flame = makeCue(new THREE.PlaneGeometry(0.62, 0.62));
{
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.scale(128 / 24, 128 / 24);
  for (const [f, k] of [
    ['#0c1440', 1],
    ['#ff6a1f', 0.84],
    ['#ffd24a', 0.46],
  ]) {
    g.save();
    g.translate(12, 21.5);
    g.scale(k, k);
    g.translate(-12, -21.5);
    g.fillStyle = f;
    g.fill(new Path2D(FLAME_PATH));
    g.restore();
  }
  const t = (flame.material.map = new THREE.CanvasTexture(c));
  t.colorSpace = THREE.SRGBColorSpace;
}
export const GREEN = new THREE.Color(0x22d65f);
const WHITE = new THREE.Color(0xffffff);
const YELLOW = new THREE.Color(0xffc02e);
export const GOLD = new THREE.Color(0xffb01f);
const EMPTY = new THREE.Color(0x0c2a54);
export const sparkPos = new THREE.Vector3();
export function updateCue(dt) {
  const s = game.shot,
    on = game.state === 'play' && s && !game.queued && !s.ace && !s.winner && !s.fault && human(receiver(s));
  const span = ringMode === 2 ? 0.75 : 0.48;
  // Doubles: first at the net, and if you let it pass at the back
  const first = on && s.early && s.early.t - game.T - soundLead() * game.rate > -0.1 ? s.early : null,
    end = (first || s)?.end,
    at = first ? first.t : s?.tHit;
  const left = on ? at - game.T - soundLead() * game.rate : 9; // earlier by as much as the system lags behind
  const k = left / (span * tempo),
    real = left / game.rate;
  const show = on && ringMode && k < 1 && real > -0.2;
  cue.visible = cueHeld.visible = disc.visible = !!show;
  for (const b of arcs) b.visible = !!show;
  flame.visible = !!show && (receiver(s).charge || 0) >= FULL_CHARGE;
  if (show) {
    const size = (s.type === 'high' ? 1.35 : s.type === 'toss' ? 1.05 : 1) * (s.dir > 0 || splitScreen() ? 1 : 2.1),
      hot = Math.abs(real) < greenWindow() + 0.01,
      soft = ringMode === 2 ? 1 : 0.6;
    if (hot && !(first || s).greenOf) {
      (first || s).greenOf = true;
      sense(receiver(s), 'current', 1, 0, false);
    }
    cue.position.copy(end);
    cueHeld.position.copy(end);
    cue.quaternion.copy(camera.quaternion);
    cueHeld.quaternion.copy(camera.quaternion);
    cue.scale.setScalar(size * (1 + (ringMode === 2 ? 2.4 : 1.5) * Math.max(0, k)));
    cueHeld.scale.setScalar(size * (hot ? 1.12 : 1));
    cue.material.color.copy(hot ? GREEN : ringMode === 2 && k < 0.4 && k > 0 ? YELLOW : WHITE);
    cueHeld.material.color.copy(hot ? GREEN : WHITE);
    cue.material.opacity =
      clamp((1 - k) * 2.5, 0, hot ? 1 : 0.85 * soft) * (real < 0 ? clamp(1 + real / 0.25, 0, 1) : 1);
    cueHeld.material.opacity = cue.material.opacity * (ringMode === 2 ? 0.8 : 0.4);
    const l = receiver(s).charge || 0,
      full = l >= FULL_CHARGE,
      pulse = full ? 1 + 0.05 * Math.sin(performance.now() / 70) : 1,
      here = clamp((1 - k) * 4, 0, 1) * (real < 0 ? clamp(1 + real / 0.25, 0, 1) : 1);
    if (full && !hot) {
      cue.material.color.copy(GOLD);
      cue.material.opacity = 0.9 * here;
    }
    arcs.forEach((b, i) => {
      b.position.copy(end);
      b.quaternion.copy(camera.quaternion);
      b.scale.setScalar(size * pulse * (hot && full ? 1.15 : 1));
      b.material.color.copy(i < l ? GOLD : EMPTY);
      b.material.opacity = here * (i < l ? 1 : 0.55);
    });
    disc.position.copy(end);
    disc.quaternion.copy(camera.quaternion);
    disc.scale.setScalar(size);
    disc.material.color.copy(hot ? GREEN : GOLD);
    disc.material.opacity = hot ? 0.45 : full ? 0.18 * here : 0;
    if (full) {
      flame.position
        .set(0, 1.12 * size * pulse, 0)
        .applyQuaternion(camera.quaternion)
        .add(end);
      flame.quaternion.copy(camera.quaternion);
      flame.scale.setScalar(size * pulse);
      flame.material.opacity = here;
    }
    if (full && Math.random() < 0.5) {
      const w = Math.random() * 6.283;
      sparkPos
        .set(Math.cos(w), Math.sin(w), 0)
        .multiplyScalar(0.8 * size)
        .applyQuaternion(camera.quaternion)
        .add(end);
      spark(sparkPos, 0xffb01f, 0.4, 0, 1.2, 0, 0.16, 0, 0);
    }
  }
  cuePop.material.opacity = Math.max(0, cuePop.material.opacity - dt * 2.6);
  cuePop.visible = cuePop.material.opacity > 0;
  cuePop.scale.multiplyScalar(1 + dt * 5);
  cuePop.quaternion.copy(camera.quaternion);
}
export function markGround(pos, color, strong) {
  bounceMark(pos, color, strong);
  target.position.set(pos.x, 0.04, pos.z);
  target.material.color.set(color);
  target.material.opacity = 1;
  target.scale.setScalar(1.9);
}
