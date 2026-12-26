// Figures at the edge of the court: ball kids and umpire.
import { figuresMaterial } from './material.js';
import { B, BUILD, FORE, NECK, SH, SHIN, THIGH, UP, UPARM, V, WRI, X, clamp, ground } from './skeleton.js';
import { buildBody } from './body.js';
import { bendBy, qT, qY } from './racket-poses.js';
import { Athlete } from '../figure.js';

// People around the court: umpire and ball kids. They hold their pose, only the head follows the ball.
const POSE = {
  stands: {
    hy: 0.935,
    footPart: [V(-0.13, 0.085, 0.01), V(0.13, 0.085, 0.01)],
    hand: [V(-0.045, 0.98, 0.17), V(0.045, 0.95, 0.19)],
    ell: V(0.8, -0.2, 0.7),
    lean: 0,
  },
  sits: {
    hy: 0.5,
    footPart: [V(-0.15, 0.085, -0.46), V(0.15, 0.085, -0.46)],
    hand: [V(-0.15, 0.66, -0.3), V(0.15, 0.66, -0.3)],
    ell: V(0.7, -0.5, 0.5),
    lean: -0.04,
  },
  squats: {
    hy: 0.42,
    footPart: [V(-0.16, 0.085, -0.2), V(0.16, 0.12, 0.2)],
    hand: [V(-0.13, 0.55, -0.4), V(0.1, 0.5, -0.36)],
    ell: V(0.7, -0.4, 0.3),
    lean: -0.3,
  },
};
export class Bystander {
  constructor(scene, opts, kind, x, y, z, turn) {
    const o = {
        shirt: 0x12b5a6,
        twoUp: 0xf7fafe,
        accent: 0x14224e,
        bottom: 0x14224e,
        head: 0x12b5a6,
        ribbon: 0xf7fafe,
        shoe: 0xf7fafe,
        build: 'normal',
        hairstyle: 0,
        eyes: 0x4a3020,
        pattern: 1,
        no: '',
        name: '',
        without: true,
        ...opts,
      },
      m = BUILD[o.build];
    this.g = new THREE.Group();
    this.g.position.set(x, y, z);
    this.g.rotation.y = turn;
    this.g.updateMatrixWorld(true);
    this.turnBy = turn;
    const names = Object.keys(B),
      BIND = { ...ground(m), racket: [m.sx, WRI, 0] };
    this.bones = names.map(() => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      b.matrixWorldAutoUpdate = false;
      return b;
    });
    const skel = new THREE.Skeleton(
        this.bones,
        names.map((n) => new THREE.Matrix4().makeTranslation(...BIND[n].map((v) => -v))),
      ),
      face = {
        gaze: { value: new THREE.Vector4(0, 0, 0, 0) },
        expression: { value: new THREE.Vector4(0, 0.5, 0.1, 0) },
      };
    this.mesh = new THREE.SkinnedMesh(buildBody(o, true), figuresMaterial(o, face));
    this.mesh.bind(skel, new THREE.Matrix4());
    this.mesh.bindMode = 'detached';
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    scene.add(this.mesh);
    const p = POSE[kind],
      q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.lean, 0, 0)),
      hip = V(0, p.hy, 0),
      A = Athlete.prototype,
      _ = ((this.set = A.set), (this.setQ = A.setQ)),
      C = (a, b2, c = 0) =>
        V(a, b2 - 1.12, c)
          .applyQuaternion(q)
          .add(V(0, p.hy + 0.17, 0)),
      k = V(),
      h = V();
    A.setQ.call(this, 'pelvis', hip, q);
    A.setQ.call(this, 'chest', C(0, 1.12), q);
    this.neck = C(0, NECK);
    this.hq = q.clone();
    for (const i of [0, 1]) {
      const s = i ? 1 : -1,
        n = i ? 'R' : 'L',
        j = V(s * m.hx, 0, 0)
          .applyQuaternion(q)
          .add(hip),
        f = p.footPart[i].clone(),
        sh = C(s * m.sx, SH),
        ha = p.hand[i].clone();
      bendBy(j, f, THIGH, SHIN, V(s * 0.25, 0, -1), k, h, false);
      A.limb.call(this, 'thigh' + n, j, k, h.clone());
      A.limb.call(this, 'shin' + n, k, f, h.clone());
      A.setQ.call(this, 'foot' + n, f, new THREE.Quaternion().setFromAxisAngle(UP, -s * 0.2));
      bendBy(sh, ha, UPARM, FORE, V(s * p.ell.x, p.ell.y, p.ell.z), k, h, true);
      A.limb.call(this, 'up' + n, sh, k, h.clone());
      A.limb.call(this, 'fore' + n, k, ha, h.clone());
      A.limb.call(this, i ? 'racket' : 'handL', ha, ha.clone().multiplyScalar(2).sub(k), h.clone());
    }
    this.gazeAt(1, V(0, 1, 0));
  }
  gazeAt(dt, ball) {
    // Head to the ball
    const p = this.g.position,
      dx = ball.x - p.x,
      dz = ball.z - p.z,
      c = Math.cos(this.turnBy),
      s = Math.sin(this.turnBy),
      x = dx * c - dz * s,
      z = dx * s + dz * c;
    qT.setFromAxisAngle(UP, clamp(Math.atan2(-x, -z), -1.15, 1.15)).multiply(
      qY.setFromAxisAngle(X, clamp(Math.atan2(ball.y - p.y - 1.7, Math.hypot(x, z)), -0.6, 0.5)),
    );
    this.hq.slerp(qT, Math.min(1, dt * 6));
    this.setQ('head', this.neck, this.hq);
  }
}
