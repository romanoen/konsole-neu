// Racket poses: how racket and hand move during a stroke.
import { V, clamp } from './skeleton.js';

/* ---------- Racket poses ---------- */
const _m = new THREE.Matrix4();
export const _a = V();
const _b = V();
export const _c = V();
function racketQ(dir, normal, out) {
  _c.copy(normal).addScaledVector(dir, -normal.dot(dir)).normalize();
  _m.makeBasis(_a.crossVectors(dir, _c), dir, _c);
  return out.setFromRotationMatrix(_m);
}
function stroke(theta, phi, side) {
  const t = (theta * Math.PI) / 180,
    f = (phi * Math.PI) / 180;
  return racketQ(
    V(side * Math.sin(t) * Math.cos(f), Math.sin(f), -Math.cos(t) * Math.cos(f)),
    V(-side * Math.cos(t), 0, -Math.sin(t)),
    new THREE.Quaternion(),
  );
}
function overhead(alpha) {
  const a = (alpha * Math.PI) / 180;
  return racketQ(
    V(0.12, Math.cos(a), -Math.sin(a)).normalize(),
    V(0, -Math.sin(a), -Math.cos(a)),
    new THREE.Quaternion(),
  );
}
// The path of the racket around the hit (time 0): swing back high, let it drop, hit, long forward, over the shoulder, back
export const SWING_PATH = {};
const followUp = (L) => {
  for (let i = 1; i < L.length; i++)
    if (L[i][1].dot(L[i - 1][1]) < 0) L[i][1].set(-L[i][1].x, -L[i][1].y, -L[i][1].z, -L[i][1].w);
  return L;
};
export const READY = stroke(-14, 26, 1);
for (const s of [1, -1])
  SWING_PATH[s] = followUp([
    [-0.66, READY.clone()],
    [-0.4, stroke(96, 52, s)],
    [-0.17, stroke(142, 6, s)],
    [0, stroke(82, 2, s)],
    [0.08, stroke(30, 12, s)],
    [0.2, stroke(-52, 40, s)],
    [0.36, stroke(-84, 54, s)],
    [0.52, stroke(-70, 50, s)],
    [0.86, READY.clone()],
  ]);
SWING_PATH.high = followUp([
  [-0.66, READY.clone()],
  [-0.36, overhead(-40)],
  [-0.14, overhead(-88)],
  [0, overhead(8)],
  [0.1, overhead(80)],
  [0.24, overhead(142)],
  [0.4, overhead(150)],
  [0.8, READY.clone()],
]);
// Serve: the racket hangs in front, swings back beside the leg, rises behind the head, drops into the back and shoots up to the ball. Follow-through to the left hip.
export const UPWARD_Q = stroke(20, -20, 1);
SWING_PATH.serve = followUp([
  [-1.1, UPWARD_Q.clone()],
  [-0.88, stroke(50, -52, 1)],
  [-0.64, stroke(118, -24, 1)],
  [-0.43, overhead(-24)],
  [-0.21, overhead(-122)],
  [-0.09, overhead(-78)],
  [0, overhead(8)],
  [0.08, overhead(66)],
  [0.18, overhead(122)],
  [0.32, stroke(-58, -52, 1)],
  [0.52, stroke(-62, -26, 1)],
  [0.9, READY.clone()],
]);
// Plus the hand, measured from the shoulder
const HAND = [
  [-1.1, 0.02, -0.32, -0.36],
  [-0.88, 0.16, -0.46, -0.12],
  [-0.64, 0.33, -0.3, 0.14],
  [-0.43, 0.35, 0.05, 0.15],
  [-0.21, 0.22, 0.22, 0.14],
  [-0.09, 0.16, 0.36, 0.02],
  [0, 0.06, 0.48, -0.16],
  [0.08, 0, 0.36, -0.34],
  [0.18, -0.14, 0, -0.46],
  [0.32, -0.34, -0.32, -0.24],
  [0.52, -0.28, -0.36, -0.28],
  [0.9, 0, -0.2, -0.42],
];
export function handTravel(t, out) {
  const n = HAND.length - 1;
  t = clamp(t, HAND[0][0], HAND[n][0]);
  let i = 0;
  while (i < n - 1 && t > HAND[i + 1][0]) i++;
  const a = HAND[i],
    b = HAND[i + 1],
    h = b[0] - a[0],
    u = (t - a[0]) / h,
    u2 = u * u,
    u3 = u2 * u,
    prior = HAND[i - 1],
    towards = HAND[i + 2],
    w = (k) =>
      (2 * u3 - 3 * u2 + 1) * a[k] +
      (u3 - 2 * u2 + u) * (prior ? ((b[k] - prior[k]) / (b[0] - prior[0])) * h : 0) +
      (3 * u2 - 2 * u3) * b[k] +
      (u3 - u2) * (towards ? ((towards[k] - a[k]) / (towards[0] - a[0])) * h : 0);
  return out.set(w(1), w(2), w(3));
}
// Smooth curve through all poses, no corners in the speed
export function swingPath(L, t, out) {
  if (t <= L[0][0]) return out.copy(L[0][1]);
  const n = L.length - 1;
  if (t >= L[n][0]) return out.copy(L[n][1]);
  let i = 0;
  while (t > L[i + 1][0]) i++;
  const [t0, a] = L[i],
    [t1, b] = L[i + 1],
    h = t1 - t0,
    u = (t - t0) / h,
    u2 = u * u,
    u3 = u2 * u,
    prior = L[i - 1],
    towards = L[i + 2];
  for (const k of ['x', 'y', 'z', 'w']) {
    const m0 = prior ? ((b[k] - prior[1][k]) / (t1 - prior[0])) * h : 0,
      m1 = towards ? ((towards[1][k] - a[k]) / (towards[0] - t0)) * h : 0;
    out['_' + k] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1;
  }
  return out.normalize();
}
export const HIGH = stroke(25, 82, 1),
  FIST = stroke(35, 62, 1),
  HANGING = stroke(30, -66, 1);

export const ease = (x) => x * x * (3 - 2 * x);
export const qI = new THREE.Quaternion(),
  qT = new THREE.Quaternion(),
  qY = new THREE.Quaternion(),
  qP = new THREE.Quaternion();
// Two bones from a to b, bending towards pole. Returns the bend and the hinge axis.
export function bendBy(a, b, l1, l2, pole, mid, hinge, back) {
  _a.copy(b).sub(a);
  let d = _a.length();
  _a.divideScalar(d || 1);
  if (d > (l1 + l2) * 0.996) {
    d = (l1 + l2) * 0.996;
    b.copy(a).addScaledVector(_a, d);
  }
  d = Math.max(d, 0.14);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize();
  if (back) hinge.crossVectors(_b, _a);
  else hinge.crossVectors(_a, _b);
  mid.copy(a).addScaledVector(_a, x).addScaledVector(_b, h);
}
