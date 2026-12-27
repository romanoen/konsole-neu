// The figures: modelled parts, merged into one softly deformed model per figure.
// One draw call for the figure, one each for outline and shadow.

import { figuresMaterial } from './figures/material.js';
import {
  B,
  BRAID,
  BUILD,
  FORE,
  HEAD_AT,
  HIP,
  NECK,
  SH,
  SHIN,
  SUN,
  THIGH,
  UP,
  UPARM,
  V,
  X,
  Z,
  clamp,
  ground,
  lerp,
  smooth,
} from './figures/skeleton.js';
import { HC, at, buildBody } from './figures/body.js';
import {
  FIST,
  HANGING,
  HIGH,
  READY,
  SWING_PATH,
  UPWARD_Q,
  _a,
  _c,
  bendBy,
  ease,
  handTravel,
  qI,
  qP,
  qT,
  qY,
  swingPath,
} from './figures/racket-poses.js';

let shadowCount = 1;
export class Athlete {
  constructor(scene, opts) {
    this.g = new THREE.Group();
    this.g.rotation.y = opts.facing;
    scene.add(this.g);
    this.flip = opts.facing ? -1 : 1;
    this.tailOn = opts.hairstyle === 8;
    this.m = BUILD[opts.build];
    this.face = {
      gaze: { value: new THREE.Vector4(0, 0, 0, 0) },
      expression: { value: new THREE.Vector4(0, 0.5, 0, 0) },
    };
    this.winks = 1 + Math.random() * 3;
    this.calmDown = opts.calmDown || [0, 0.45, 0, 0]; // calm: expression when nothing is going on
    const BIND = ground(this.m),
      geo = buildBody(opts),
      names = Object.keys(B);
    this.bones = names.map(() => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      b.matrixWorldAutoUpdate = false;
      return b;
    });
    const skel = new THREE.Skeleton(
      this.bones,
      names.map((n) => new THREE.Matrix4().makeTranslation(...BIND[n].map((v) => -v))),
    );
    const small = buildBody(opts, true),
      make = (mat, order = 0, geo2 = geo) => {
        const m = new THREE.SkinnedMesh(geo2, mat);
        m.bind(skel, new THREE.Matrix4());
        m.bindMode = 'detached';
        m.frustumCulled = false;
        m.renderOrder = order;
        scene.add(m);
        return m;
      };
    this.mesh = make(figuresMaterial(opts, this.face));
    this.mirror = make(this.mesh.material, -5, small);
    this.mirror.scale.y = -1;
    this.mirror.layers.set(1); // stands upside down below the shiny floor
    // Outline: the back faces, pushed outwards a little
    this.edge = { value: 0.01 };
    const ink = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
    ink.onBeforeCompile = (s) => {
      s.uniforms.edge = this.edge;
      s.vertexShader =
        'uniform float edge;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n transformed += normalize(normal) * edge;',
        );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight = outgoingLight * 0.13 + vec3(0.012, 0.010, 0.022);\n #include <opaque_fragment>',
      );
    };
    ink.customProgramCacheKey = () => 'ink';
    this.ink = make(ink);
    // Silhouette: the same figure, pressed flat onto the floor
    const sh = new THREE.MeshBasicMaterial({
      color: 0x040c2c,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
      stencilWrite: true,
      stencilRef: shadowCount++,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    sh.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        `vec4 wp = modelMatrix * vec4(transformed, 1.0);
        wp.xyz = vec3(wp.x + wp.y * ${SUN.x.toFixed(3)}, 0.018, wp.z + wp.y * ${SUN.z.toFixed(3)});
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`,
      );
    };
    sh.customProgramCacheKey = () => 'shadowOf';
    this.shadow = make(sh, 2, small);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = 2.6;
    for (let i = 0; i <= 13; i++) {
      const p = i * 10;
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, 128);
      g.moveTo(0, p);
      g.lineTo(128, p);
      g.stroke();
    }
    const st = new THREE.CanvasTexture(c);
    st.anisotropy = 4;
    this.strings = new THREE.Mesh(
      new THREE.CircleGeometry(0.142, 28).applyMatrix4(at(0, HEAD_AT, 0, 0, 0, 0, 1, 1.24, 1)),
      new THREE.MeshBasicMaterial({ map: st, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.strings.matrixAutoUpdate = false;
    this.strings.frustumCulled = false;
    scene.add(this.strings);
    Object.assign(this, {
      side: 1,
      act: null,
      vx: 0,
      vz: 0,
      phase: 0,
      lean: 0,
      twist: 0,
      crouch: 0,
      next: null,
      last: -9,
      high: false,
      liveQ: null,
      liveK: 0,
      fetchNow: 0,
      through: 0,
      scoreState: 0,
      throws: 0,
      follows: 1,
      palm: V(),
      forearm: V(0, 0, -1),
    });
    this.rq = READY.clone();
    this.fed = {};
    this.walkway = Math.random();
    this.w = { dive: 0, leap: 0, bound: 0, jump: 0, deep: 0, slide: 0, below: 0 };
    this.hand = V(0.3, 1.1, -0.3);
    this.tip = V();
    this.root = V();
    this.dir = V(0, 1, 0);
    this.tail = [0, 1, 2, 3].map(() => ({ p: V(0, 1.6, 0), o: V(0, 1.6, 0) }));
  }
  set(name, o, x, y, z) {
    const m = this.bones[B[name]].matrixWorld;
    m.makeBasis(x, y, z).setPosition(o);
    m.premultiply(this.g.matrixWorld);
  }
  setQ(name, o, q) {
    const m = this.bones[B[name]].matrixWorld;
    m.makeRotationFromQuaternion(q).setPosition(o);
    m.premultiply(this.g.matrixWorld);
  }
  limb(name, a, b, hinge) {
    const y = V().copy(a).sub(b).normalize(),
      z = V().crossVectors(hinge, y).normalize();
    this.set(name, a, V().crossVectors(y, z), y, z);
  }

  // Spring: pulls a value to its target, with momentum. w: how fast, z below 1: swings over a little.
  pullNow(name, target, w, z = 1, dt = this.dt) {
    const f = (this.fed[name] ||= [target, 0]);
    for (let t = dt; t > 1e-5; t -= 0.01) {
      const h = Math.min(t, 0.01);
      f[1] += ((target - f[0]) * w * w - 2 * z * w * f[1]) * h;
      f[0] += f[1] * h;
    }
    return f[0];
  }
  animate(
    dt,
    {
      lean,
      run,
      kind,
      e,
      T,
      ball,
      near,
      mood = null,
      serving = null,
      closed = 1,
      shallow = 0,
      flight = 0,
      landed = false,
      sinceLanding = 9,
      ducks = 0,
      lies = 0,
      awake = false,
    },
  ) {
    this.dt = Math.min(dt, 0.05);
    const f = this.flip,
      softEdge = (k) => 1 - Math.exp(-dt * k),
      serve = kind === 'serve';
    // Serve: trophy pose with bent knees, stretch, follow through. e is the time until the hit.
    const plant = serve ? smooth(-0.95, -0.45, e) * (1 - smooth(-0.22, -0.02, e)) : 0,
      out = serve ? smooth(-0.04, 0.12, e) * (1 - smooth(0.32, 0.62, e)) : 0;
    const jub = mood?.kind === 'cheering' ? mood.k : 0,
      frustration = mood?.kind === 'frustration' ? mood.k : 0,
      pump = jub ? Math.max(0, Math.sin(mood.t * 9)) : 0;
    // Sideways at the line: left shoulder to the net. strikes: fully stretched at the ball
    this.scoreState = lerp(this.scoreState, serving || (serve && e < -0.12) ? 1 : 0, softEdge(serving ? 7 : 12));
    this.throws = lerp(this.throws, serve ? 1 - smooth(0.5, 0.75, e) : 0, softEdge(serve ? 14 : 9));
    const score = this.scoreState,
      throws = this.throws,
      strikes = serve ? Math.exp(-((e / 0.1) ** 2)) : 0;
    this.g.updateMatrixWorld();
    // Every pose fades out softly, even if the next one is already coming. So there are no jumps between poses.
    const w = this.w;
    for (const k of ['dive', 'leap', 'bound', 'jump', 'deep', 'slide']) {
      const target = kind === k ? e : 0;
      w[k] = target > w[k] ? lerp(w[k], target, softEdge(38)) : lerp(w[k], target, softEdge(13));
      if (w[k] < 0.002) w[k] = 0;
    }
    if (kind && !serve) {
      this.toS = closed;
      this.shallowS = shallow;
    }
    w.below = lerp(w.below, landed || !kind ? 1 : 0, softEdge(landed || !kind ? 20 : 60));
    const { dive, leap, bound, jump, deep, slide } = w,
      below = w.below,
      breeze = 1 - below,
      zl = (this.toS || 1) * f,
      fl = this.shallowS || 0,
      pose = Math.max(dive, leap, bound, jump, deep, slide, plant, out);

    /* Running: the step comes from the real speed. The standing foot stays on the floor, the other one swings through. */
    const vx = f * (this.gx ?? this.vx),
      vz = f * (this.gz ?? this.vz),
      speed = Math.hypot(vx, vz),
      mx = vx / (speed || 1),
      mz = vz / (speed || 1);
    const goes = smooth(0.15, 0.7, speed) * (1 - Math.max(jub, frustration) * 0.8),
      sprint = smooth(2, 4.8, speed) * goes,
      sideways = Math.abs(mx) * (1 - sprint) * goes;
    // Sideways movement is slow, in short quick steps that do not cross the legs
    const stands = lerp(0.62, 0.36, sprint),
      lang = lerp(lerp(0.95, 2.7, smooth(1, 8.5, speed)), 0.46 / stands, sideways),
      beats = clamp(speed / lang, 1.5, 4.4),
      reach = Math.min((speed * stands) / beats, 0.92);
    this.walkway = (this.walkway + dt * beats * (goes > 0.02 ? 1 : 0)) % 1;
    const g2 = this.walkway * 2 * Math.PI,
      step = Math.sin(g2) * goes;
    // The figure leans into the curve: against the acceleration, not only against the speed
    const ax = this.dt ? (vx - (this.vxA ?? vx)) / this.dt : 0,
      az = this.dt ? (vz - (this.vzA ?? vz)) / this.dt : 0;
    if (this.dt) {
      this.vxA = vx;
      this.vzA = vz;
    }
    const kx = this.pullNow('ax', clamp(ax, -45, 45), 16),
      kz = this.pullNow('az', clamp(az, -45, 45), 16);
    this.lean = this.pullNow('lean', lean * f - clamp(kx * 0.0085, -0.26, 0.26) * (1 - pose), 17, 0.72);

    // Ready: bounces on the balls of the feet and shifts from one leg to the other
    const bobs = this.pullNow('bobs', awake && !kind ? (1 - goes) * (1 - this.fetchNow) * (1 - score) : 0, 11),
      beat = T * 5.6 + f,
      bob = (0.5 - 0.5 * Math.cos(beat * 2)) * bobs,
      cradle = Math.sin(beat) * bobs,
      springy = Math.exp(-sinceLanding / 0.1) * (sinceLanding >= 0 ? 1 : 0);
    // Knees like springs: they go down when landing and swing back a little. Before a jump the figure ducks.
    const goal =
      0.09 +
      0.05 * goes +
      0.05 * sprint +
      0.08 * sideways +
      0.19 * plant +
      0.05 * score +
      (serving?.pressure || 0) * 0.09 -
      0.05 * strikes +
      0.15 * this.fetchNow +
      0.12 * bobs +
      0.3 * springy +
      0.2 * ducks +
      0.13 * slide +
      bound * lerp(0.02 + 0.3 * fl, 0.3, below) -
      0.04 * jump * breeze +
      0.36 * deep +
      (mood?.large ? 0 : 0.08 * jub * pump);
    for (let t = dt; t > 1e-5; t -= 0.012) {
      const h = Math.min(t, 0.012);
      this.feather = (this.feather || 0) + ((goal - this.crouch) * 420 - (this.feather || 0) * 28) * h;
      this.crouch = clamp(this.crouch + this.feather * h, -0.1, 0.52);
    }
    const pitchDeg = this.pullNow(
      'pitchDeg',
      -0.18 -
        0.06 * sprint +
        0.3 * sprint * mz +
        clamp(kz * 0.008, -0.2, 0.2) * (1 - pose) -
        0.17 * bobs -
        0.22 * deep -
        (0.12 + 0.2 * fl) * bound +
        0.12 * jump * breeze -
        0.1 * leap +
        0.26 * plant -
        (0.05 + 0.2 * (serving?.pressure || 0)) * score * (1 - plant) -
        0.34 * out +
        0.07 * this.fetchNow -
        0.15 * this.through -
        0.1 * ducks -
        0.24 * frustration,
      19,
      0.75,
    );
    const q = qP.setFromEuler(new THREE.Euler(pitchDeg, 0, this.lean));

    /* Racket: fixed path around the hit, the hand on the phone steers along */
    const B1 = serve ? SWING_PATH.serve : this.high ? SWING_PATH.high : SWING_PATH[this.side > 0 ? 1 : -1],
      tauT = this.next !== null ? T - this.next : T - this.last;
    swingPath(B1, this.next !== null ? Math.min(tauT, 0) : Math.max(tauT, 0), qT);
    // When swinging back the whole body turns in, at the hit it uncoils: first the hips, then the shoulders, then the arm
    const fetches = this.next !== null && !this.high ? smooth(-0.62, -0.26, tauT) * (1 - smooth(-0.13, 0, tauT)) : 0,
      dragging = this.next === null && !this.high ? 1 - smooth(0.3, 0.62, tauT) : 0;
    this.fetchNow = lerp(this.fetchNow, fetches, softEdge(24));
    this.through = lerp(this.through, dragging, softEdge(dragging > this.through ? 24 : 12));
    if (score && !serve) qT.slerp(UPWARD_Q, score);
    // For the serve the figure performs a clean swing, the hand on the phone only steers slightly
    this.follows = lerp(this.follows, serve ? 0.12 : 1, softEdge(serve ? 16 : 6));
    if (this.liveQ) qT.slerp(this.liveQ, this.liveK * this.follows);
    if (jub) qT.slerp(mood.large ? HIGH : FIST, jub * 0.95);
    if (frustration) qT.slerp(HANGING, frustration * 0.95);
    this.rq.slerp(qT, this.liveQ ? 1 : softEdge(Math.abs(tauT) < 0.3 ? 70 : 18));
    const dir = this.dir.copy(UP).applyQuaternion(this.rq);

    const az2 = Math.atan2(dir.x, -dir.z) * Math.hypot(dir.x, dir.z),
      side = this.high ? 0 : this.side;
    const turn =
      -clamp(az2, -1.6, 1.6) * (0.4 + 0.3 * this.fetchNow + 0.2 * this.through) -
      0.62 * Math.max(score, plant) +
      0.55 * out -
      0.28 * this.fetchNow * side;
    // The hips are a touch earlier than the shoulders
    const earlyAt = this.next !== null && tauT > -0.16 ? smooth(-0.16, -0.04, tauT) : 0,
      hipPart = this.pullNow('hip', turn * (0.5 - 0.7 * earlyAt) + 0.25 * this.through * side, 24, 0.7);
    this.twist = this.pullNow('twist', turn, 21, 0.66);
    // In a sprint the hips point in the running direction, the torso turns only halfway. Moving backwards it keeps facing the net.
    const runtime = (this.runtime = this.pullNow(
      'runtime',
      -mx * sprint * (mz > 0.3 ? 0.85 : 1.25) * (1 - Math.max(dive, bound, leap, jump, plant, out)),
      13,
      0.85,
    ));
    const lifts = 0.055 * sprint * Math.cos(2 * g2 + 0.6) + 0.02 * (goes - sprint) * Math.cos(2 * g2);
    const hy =
      HIP - this.crouch + 0.045 * this.through + lifts + 0.065 * bob + 0.012 * Math.sin(T * 2.6 + f) * (1 - goes);
    const P = (x, y, z) => V(x, y, z).applyQuaternion(q);
    // Weight: on the back leg when swinging back, forward in the shot
    const gx = 0.09 * cradle + 0.07 * this.fetchNow * side * (1 - goes) - 0.05 * this.through * side * (1 - goes),
      gz =
        (0.06 * this.fetchNow - 0.1 * this.through) * (1 - goes) +
        0.07 * score * (1 - plant) -
        0.13 * plant -
        0.1 * strikes;
    const roll = 0.07 * sprint * Math.cos(g2) + 0.06 * cradle,
      hipQ = q
        .clone()
        .multiply(qY.setFromAxisAngle(UP, hipPart + runtime + 0.2 * sprint * step))
        .multiply(qY.setFromAxisAngle(Z, roll));
    const chestQ = q
      .clone()
      .multiply(qY.setFromAxisAngle(UP, this.twist + runtime * 0.5 - 0.3 * sprint * step))
      .multiply(
        qY.setFromAxisAngle(
          Z,
          -0.3 * plant + 0.26 * strikes + 0.16 * out - roll * 0.9 + 0.1 * (this.fetchNow - this.through * 0.6) * side,
        ),
      )
      .multiply(qY.setFromAxisAngle(X, 0.05 * sprint * Math.cos(2 * g2) - 0.04 * bob));
    const hip = P(gx, hy, gz),
      waist = P(gx * 0.8, hy + 0.17, gz * 0.9),
      C = (x, y, z = 0) =>
        V(x, y - 1.12, z)
          .applyQuaternion(chestQ)
          .add(waist);
    this.setQ('pelvis', hip, hipQ);
    this.setQ('chest', waist, chestQ);
    // The head looks at the ball
    const neck = C(0, NECK),
      look = _c.copy(ball).sub(this.g.position);
    look.x *= f;
    look.z *= f;
    look.sub(neck);
    const yaw = this.pullNow('gaze', clamp(0.75 * Math.atan2(-look.x, -look.z), -0.75, 0.75), 12, 1),
      // Looking up and to the side at once looks like a tilted head from behind. The further it turns, the less it looks up.
      upright = clamp(Math.atan2(look.y, Math.hypot(look.x, look.z)), -0.25, serve ? 0.6 : 0.35),
      pit = this.pullNow('upright', upright * Math.max(0, 1 - Math.abs(yaw) / 0.75), 12, 1);
    const hq = q.clone().slerp(qI, 0.9).multiply(qY.setFromAxisAngle(UP, yaw)).multiply(qY.setFromAxisAngle(X, pit));
    if (frustration)
      hq.slerp(qP.clone().multiply(qY.setFromAxisAngle(X, -0.62 + 0.12 * Math.sin(T * 5))), frustration * 0.9);
    this.hq = (this.hq || hq.clone()).slerp(hq, softEdge(20));
    this.setQ('head', neck, this.hq);
    this.facial(dt, look, { kind, tauT, jub, frustration, mood });

    const knee = V(),
      hinge = V(),
      el = V();
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1,
        n = i ? 'R' : 'L',
        front = s * zl > 0,
        u = (this.walkway + i * 0.5) % 1,
        standUp = u < stands,
        k = standUp ? u / stands : (u - stands) / (1 - stands);
      // On the floor the foot moves back exactly as fast as the body runs forward. In the air: heel up, knee forward, put the foot down.
      const runsNow = standUp ? 0.5 - k : -0.5 + k * k * (3 - 2 * k) + 0.1 * Math.sin(k * Math.PI * 2) * -sprint,
        hub = standUp ? 0 : Math.sin(Math.PI * Math.pow(k, 0.78)) * lerp(0.1, 0.46, sprint),
        wide = s * lerp(0.27 + 0.05 * bobs, 0.085, sprint),
        cl = Math.cos(runtime),
        sl2 = Math.sin(runtime);
      const foot = V(
        wide * cl + mx * runsNow * reach * goes,
        0.085 + hub * goes + (standUp ? 0.1 * sprint * smooth(0.62, 1, k) : 0) + 0.1 * Math.max(0, -s * cradle),
        -wide * sl2 + mz * runsNow * reach * goes + (0.02 - s * hipPart * 0.12) * (1 - sprint),
      );
      const rolls =
        goes *
        (standUp
          ? -0.75 * smooth(0.5, 1, k) + 0.3 * sprint * (1 - smooth(0, 0.18, k))
          : lerp(-0.75 - 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.6)) * sprint, 0.3, smooth(0.35, 1, k))) *
        lerp(0.45, 1, sprint);
      if (slide) foot.x = lerp(foot.x, s * 0.55, slide * 0.9);
      // Flying leap: the front leg reaches for the ball, the other one flies stretched behind. After landing the stance is wide on the front foot.
      if (bound)
        foot.lerp(
          (front ? V(zl * 0.66, 0.24 - 0.14 * fl, -0.2) : V(-zl * 0.62, 0.42 - 0.22 * fl, 0.34)).lerp(
            V(front ? zl * 0.6 : -zl * 0.5, front ? 0.085 : 0.12, front ? -0.12 : 0.26),
            below,
          ),
          bound,
        );
      // Jump shot: one knee up, the other leg kicks back
      if (jump * breeze > 0.01)
        foot.lerp(this.side > 0 === (i === 1) ? V(s * 0.2, 0.3, 0.46) : V(s * 0.16, 0.46, -0.16), jump * breeze);
      // Lunge: deep into the front leg, the back knee almost on the floor
      if (deep) foot.lerp(front ? V(zl * 0.34, 0.085, -0.5) : V(-zl * 0.24, 0.13, 0.52), deep);
      if (dive) foot.lerp(P(s * 0.12, 0.1 + i * 0.16 * (1 - 0.6 * lies), 0.2 - i * 0.34), dive);
      if (leap) foot.lerp(V(s * 0.13, i ? 0.13 : 0.4, i ? 0.03 : 0.42), leap);
      const fixed = Math.max(score * (1 - goes), plant);
      if (fixed > 0.01) foot.lerp(V(i ? 0.2 : -0.1, 0.085 + (i ? 0.05 * plant : 0), i ? 0.25 : -0.27), fixed);
      if (out) foot.lerp(i ? V(0.16, 0.62, 0.62) : V(-0.1, 0.085, -0.34), out); // the back leg swings up
      // In the follow-through the back foot rolls onto its toes
      const rear = i === (this.side > 0 ? 1 : 0),
        turns = this.through * (1 - goes) * (1 - pose);
      if (turns > 0.01) foot.lerp(V(s * (rear ? 0.2 : 0.3), rear ? 0.17 : 0.085, rear ? 0.24 : -0.16), turns * 0.8);
      const hj = V(s * this.m.hx, 0, 0)
        .applyQuaternion(hipQ)
        .add(hip);
      bendBy(hj, foot, THIGH, SHIN, V(s * 0.3, 0, -1).applyAxisAngle(UP, runtime), knee, hinge, false);
      this.limb('thigh' + n, hj, knee, hinge.clone());
      this.limb('shin' + n, knee, foot, hinge);
      const fq = new THREE.Quaternion()
        .setFromAxisAngle(UP, -s * 0.28 * (1 - sprint) + runtime)
        .multiply(
          qY.setFromAxisAngle(
            X,
            rolls * (1 - pose) -
              (rear ? 0.7 : 0) * turns -
              0.75 * leap * (1 - i * 0.5) -
              breeze * (front ? 0.25 : 0.9) * bound -
              breeze * 0.7 * jump -
              (front ? 0 : 0.8) * deep,
          ),
        );
      if (dive) fq.slerp(q.clone().multiply(qY.setFromAxisAngle(X, -0.9)), dive);
      this.setQ('foot' + n, foot, fq);
    }

    // Hitting arm
    const armS = sprint * (1 - pose) * (1 - this.fetchNow) * (1 - this.through),
      sr = C(this.m.sx, SH),
      hand = V(dir.x * 0.9, dir.y * 0.55 - 0.3, dir.z * 0.7 - 0.42)
        .normalize()
        .multiplyScalar(0.47)
        .add(sr);
    if (throws > 0.01) hand.lerp(handTravel(tauT, V()).add(sr), throws);
    if (near > 0) {
      _c.copy(ball).sub(this.g.position);
      _c.x *= f;
      _c.z *= f;
      hand.lerp(_c.addScaledVector(dir, -HEAD_AT), near);
    }
    if (armS) hand.add(V(mx * -step * 0.2, 0.05 * Math.cos(2 * g2) - 0.05, mz * -step * 0.2).multiplyScalar(armS));
    this.hand.lerp(hand, softEdge(near > 0.05 || this.liveQ || serve ? 60 : 26));
    const h2 = this.hand.clone();
    bendBy(sr, h2, UPARM, FORE, V(0.5 + 0.5 * plant, -0.9 + 0.8 * plant, 0.6), el, hinge, true);
    this.limb('upR', sr, el, hinge.clone());
    this.limb('foreR', el, h2, hinge);
    this.setQ('racket', h2, this.rq);
    this.strings.matrix.copy(this.bones[B.racket].matrixWorld);
    this.strings.matrixWorldNeedsUpdate = true;

    // Free arm: two-handed backhand, pointing on a smash, otherwise balance
    const sl = C(-this.m.sx, SH),
      h3 = sl.clone().add(V(-0.26 - 0.12 * dive, -0.16, -0.24));
    // Running: elbows bent, the arm swings against the legs. Swinging back: it points at the ball and keeps the balance.
    if (armS)
      h3.lerp(
        C(-this.m.sx - 0.07, SH - 0.27 + 0.1 * Math.max(0, step), 0).add(
          V(mx, 0, mz).multiplyScalar(0.06 + 0.3 * step),
        ),
        armS,
      );
    if (this.side > 0 && !this.high) {
      const shownNow = this.fetchNow * (1 - pose * 0.6);
      if (shownNow > 0.01) h3.lerp(V(0.02, 0.0, -0.47).add(sl), shownNow);
      if (this.through > 0.01) h3.lerp(C(-0.1, SH - 0.2, -0.24), this.through * 0.8 * (1 - pose));
    }
    const both =
      this.side < 0 && !this.high ? clamp(1 - Math.abs(tauT) / 0.55, 0, 1) * (1 - 0.95 * Math.max(bound, dive)) : 0;
    this.leftSide ||= h3.clone();
    if (this.high && !serve)
      h3.lerp(
        V(-0.12, 0.5, -0.24).add(sl),
        this.next !== null ? clamp(1.8 + tauT * 2, 0, 1) : clamp(1 - tauT * 5, 0, 1),
      );
    // Tossing arm: holds the ball, follows it stretched upwards, points after it and folds to the belly before the hit
    if (serve && !serving) {
      _c.copy(ball).sub(this.g.position);
      _c.x *= f;
      _c.z *= f;
      _c.sub(sl).normalize().multiplyScalar(0.52).add(sl);
      h3.lerp(_c, 1 - smooth(-0.34, -0.12, e));
      h3.lerp(V(0.2, -0.32, -0.2).add(sl), smooth(-0.3, -0.06, e) * (1 - smooth(0.4, 0.7, e)));
    }
    if (serving) {
      _c.set(serving.x, serving.y, serving.z).addScaledVector(this.forearm, -0.09);
      h3.lerp(_c, serving.fixed ? 1 : score);
    }
    if (jub) h3.lerp(mood.large ? V(-0.24, 0.52, -0.05).add(sl) : V(-0.1, -0.02 + 0.3 * pump, -0.34).add(sl), jub);
    if (frustration) h3.lerp(V(-0.06, -0.53, -0.03).add(sl), frustration);
    // When ready the free hand rests on the racket in front
    const waiting =
      this.liveQ || this.high || serve || score > 0.3 || jub || frustration
        ? 0
        : bobs * smooth(0.3, 0.55, Math.abs(tauT));
    if (waiting) h3.lerp(_c.copy(h2).addScaledVector(dir, 0.24), waiting);
    // In a jump the free arm keeps the balance, far away from the racket
    const gone = Math.max(bound, dive * breeze, jump * 0.8, deep * 0.8);
    if (gone) h3.lerp(V(-0.42, 0.14 + 0.16 * bound, 0.06).add(sl), gone);
    // After a dive the free hand supports the body on the floor
    if (lies) h3.lerp(V(zl * 0.62, 0.07, -0.42), lies * dive);
    if (both) h3.lerp(_c.copy(h2).addScaledVector(dir, 0.1), ease(both));
    h3.copy(
      this.leftSide.lerp(h3, serving?.fixed ? 1 : softEdge(both > 0.3 || serving || serve || waiting > 0.5 ? 45 : 22)),
    );
    bendBy(sl, h3, UPARM, FORE, V(-0.55, -0.9, 0.5), el, hinge, true);
    this.limb('upL', sl, el, hinge.clone());
    this.limb('foreL', el, h3, hinge);
    this.forearm.copy(h3).sub(el).normalize();
    this.g.updateMatrixWorld();
    this.palm.copy(h3).addScaledVector(this.forearm, 0.09).applyMatrix4(this.g.matrixWorld);
    this.limb('handL', h3, h3.clone().add(h3.clone().sub(el)), hinge);

    if (this.tailOn) this.swing(dt, neck);
    const rm = this.bones[B.racket].matrixWorld;
    this.tip.set(0, HEAD_AT + 0.2, 0).applyMatrix4(rm);
    this.root.set(0, HEAD_AT - 0.18, 0).applyMatrix4(rm);
  }
  // Face: look at the ball, blinking, effort in the shot, joy and frustration
  facial(dt, look, { kind, tauT, jub, frustration, mood }) {
    const g = this.face.gaze.value,
      m = this.face.expression.value,
      l = _a.copy(look).applyQuaternion(qY.copy(this.hq).invert()),
      w = Math.min(1, dt * 14),
      n = Math.max(0.2, -l.z);
    g.x = lerp(g.x, clamp((l.x / n) * 1.4, -1, 1), Math.min(1, dt * 20));
    g.y = lerp(g.y, clamp(((l.y - 0.2) / n) * 1.4, -0.9, 0.9), Math.min(1, dt * 20));
    this.winks -= dt;
    if (this.winks < -0.16) this.winks = 1.6 + Math.random() * 3.2;
    const closed = this.winks < 0 ? 1 - Math.abs(this.winks + 0.08) / 0.08 : 0;
    const [r0, r1, r2, r3] = this.calmDown,
      fetches = this.next !== null && tauT > -0.42 ? 1 : 0,
      skinTone = this.next === null && tauT < 0.32 && !jub && !frustration ? 1 : 0,
      stretchOut = kind && kind !== 'serve' ? 1 : 0;
    let serve = r0,
      happy = r1,
      high = r2,
      rage = r3;
    if (fetches) {
      serve = 0.06;
      happy = 0;
      high = 0;
      rage = 0.8;
    }
    if (skinTone || stretchOut) {
      serve = 0.72;
      happy = -0.1;
      high = 0.1;
      rage = 0.95;
    }
    if (jub) {
      serve = mood.large ? 1 : 0.6;
      happy = 1;
      high = 0.9;
      rage = 0;
    }
    if (frustration) {
      serve = 0.1;
      happy = -0.75;
      high = 0.35;
      rage = -0.35;
    }
    m.x = lerp(m.x, serve, w);
    m.y = lerp(m.y, happy, w);
    m.z = lerp(m.z, high, w);
    m.w = lerp(m.w, rage, w);
    g.z = Math.max(closed, frustration * 0.45, jub && mood.large ? 0.25 : 0);
  }
  // Ponytail: a small chain with gravity and inertia
  swing(dt, neck) {
    const w = (x, y, z) =>
      V(x, y - NECK, z)
        .applyQuaternion(this.hq)
        .add(neck)
        .applyMatrix4(this.g.matrixWorld);
    const L = [0.12, 0.12, 0.17],
      T = this.tail,
      head = w(0, HC.y, HC.z),
      here = w(0, BRAID.y, BRAID.z),
      out = w(0, BRAID.y + 0.05, BRAID.z + 0.19).sub(here);
    if (T[0].p.distanceTo(here) > 1.5)
      T.forEach((t, i) => {
        t.p.copy(w(0, BRAID.y - i * 0.12, BRAID.z + 0.03));
        t.o.copy(t.p);
      });
    T[0].p.copy(here);
    const h = Math.min(dt, 0.033);
    for (let i = 1; i < 4; i++) {
      const t = T[i],
        v = V().copy(t.p).sub(t.o).multiplyScalar(0.9);
      t.o.copy(t.p);
      const m = v.length();
      if (m > 0.3) v.multiplyScalar(0.3 / m);
      t.p.add(v).addScaledVector(UP, -9 * h * h);
      if (i === 1) t.p.addScaledVector(out, h * 9);
    }
    for (let k = 0; k < 3; k++)
      for (let i = 1; i < 4; i++) {
        const d = V()
          .copy(T[i].p)
          .sub(T[i - 1].p);
        T[i].p.copy(T[i - 1].p).addScaledVector(d.normalize(), L[i - 1]);
        const o = V().copy(T[i].p).sub(head),
          r = o.length();
        if (r < 0.232) T[i].p.copy(head).addScaledVector(o.normalize(), 0.232);
      }
    const right = X.clone().applyQuaternion(this.hq);
    if (this.flip < 0) right.multiplyScalar(-1);
    for (let i = 0; i < 3; i++) {
      const y = V()
          .copy(T[i].p)
          .sub(T[i + 1].p)
          .normalize(),
        z = V().crossVectors(right, y).normalize();
      this.bones[B['t' + (i + 1)]].matrixWorld.makeBasis(V().crossVectors(y, z), y, z).setPosition(T[i].p);
    }
  }
  // The outline keeps the same thickness on screen. Far away the coarse mesh is enough, during play and in the menu the medium one, nobody sees the difference. The fine one only shows in close-ups.
  outline(camera, around = 1) {
    const q = this.g.position,
      c = camera.position,
      reach = Math.hypot(q.x * around - c.x, q.y - c.y, q.z * around - c.z) * camera.fov;
    this.edge.value = clamp(reach * 0.0000195, 0.0045, 0.022);
    this.fine ??= this.mesh.geometry;
    const g = reach > 620 ? this.shadow.geometry : reach > 230 ? this.fine.mediumHit : this.fine;
    if (this.mesh.geometry !== g) this.mesh.geometry = this.ink.geometry = g;
  }
}
