// Figures: burglars (everything via hand/foot targets and IK), the resident, the ghost hands
import * as THREE from 'three';
import { V, clamp, lerp, damp, smooth, rnd, sheen, mergeParts } from './world.js';
const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.8 }, o));
const mesh = (p, geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  p.add(m);
  return m;
};
const BOTTOM_Y = V(0, -1, 0),
  a_ = V(),
  b_ = V(),
  c_ = V(),
  d_ = V();
// Limb: the capsule points from p to q
function limb(p, r0, r1, l, mat) {
  const g = new THREE.Group();
  p.add(g);
  const k = new THREE.CapsuleGeometry(1, 1, 6, 14);
  const at = k.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i),
      t = clamp(0.5 - y),
      r = lerp(r0, r1, t);
    const cap = Math.abs(y) > 0.5 ? (Math.abs(y) - 0.5) * r : 0;
    at.setXYZ(i, at.getX(i) * r, (clamp(y, -0.5, 0.5) - 0.5) * l + Math.sign(y) * cap, at.getZ(i) * r);
  }
  k.computeVertexNormals();
  mesh(g, k, mat);
  return g;
}
const alignRacket = (g, p, q) => {
  g.position.copy(p);
  g.quaternion.setFromUnitVectors(BOTTOM_Y, a_.subVectors(q, p).normalize());
};
function ik(p, target, l1, l2, pol, center) {
  b_.subVectors(target, p);
  const d = clamp(b_.length(), 0.05, (l1 + l2) * 0.998);
  b_.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  c_.copy(pol).addScaledVector(b_, -pol.dot(b_)).normalize();
  center.copy(p).addScaledVector(b_, a).addScaledVector(c_, h);
  return d_.copy(p).addScaledVector(b_, d);
}

const STANCE = {
  // the right hand carries the lamp; local, z forward
  walking: { hL: [-0.26, 0.92, 0.06], hR: [0.24, 1.12, 0.34], bendTilt: 0.08, deep: 0.03, head: 0 },
  sneaking: { hL: [-0.3, 1.02, 0.26], hR: [0.22, 1.2, 0.38], bendTilt: 0.3, deep: 0.1, head: -0.1 },
  searching: { hL: [-0.12, 1.02, 0.5], hR: [0.24, 1.28, 0.3], bendTilt: 0.38, deep: 0.12, head: 0.25 },
  kneeling: { hL: [-0.12, 0.5, 0.5], hR: [0.26, 0.95, 0.34], bendTilt: 0.5, deep: 0.44, head: 0.3 },
  eavesdrop: { hL: [-0.24, 1.12, 0.2], hR: [0.26, 1.3, 0.36], bendTilt: -0.03, deep: 0.05, head: -0.05 },
  scare: { hL: [-0.36, 1.62, 0.3], hR: [0.4, 1.5, 0.22], bendTilt: -0.24, deep: 0.12, head: -0.18 },
  crouching: { hL: [-0.13, 1.02, 0.24], hR: [0.14, 1.02, 0.28], bendTilt: 0.55, deep: 0.4, head: 0.2 },
  rage: { hL: [-0.44, 1.16, 0.2], hR: [0.3, 1.38, 0.46], bendTilt: 0.1, deep: 0.04, head: -0.05 },
  escapeRun: { hL: [-0.42, 1.72, 0.22], hR: [0.46, 1.66, 0.16], bendTilt: -0.1, deep: 0.03, head: -0.25 },
  safe: { hL: [-0.1, 1.42, 0.46], hR: [0.26, 1.4, 0.3], bendTilt: 0.12, deep: 0.04, head: 0.05 },
};

export class Human {
  constructor(W, who) {
    this.W = W;
    this.who = who;
    const J = who === 'j',
      g = (this.g = new THREE.Group());
    W.scene.add(g);
    this.s = J ? 0.94 : 1.0;
    g.scale.setScalar(this.s);
    const jacket = std({ color: J ? 0xa87b1f : 0x2a3340, roughness: 0.7 }),
      pants = std({ color: J ? 0x1c2230 : 0x1d1b19 }),
      skinTone = std({ color: J ? 0xc99a7c : 0xc79274, roughness: 0.6 }),
      shoe = std({ color: 0x0e0d0d, roughness: 0.5 }),
      hs = std({ color: 0x15161a, roughness: 0.9 }),
      hairColor = std({ color: J ? 0x5b2413 : 0x2a1a10, roughness: 0.85 }),
      mz = std({ color: 0x6b1c1c, roughness: 1 }),
      whiteOf = std({ color: 0xf2efe8, roughness: 0.15 }),
      black = std({ color: 0x050505, roughness: 0.1 });
    const br = J ? 0.88 : 1.08;
    this.torso = new THREE.Group();
    g.add(this.torso);
    const T = new THREE.LatheGeometry(
      [
        [0.0, -0.06],
        [0.15, -0.05],
        [0.185, 0.02],
        [0.175, 0.14],
        [0.19, 0.3],
        [0.205, 0.42],
        [0.175, 0.52],
        [0.09, 0.575],
        [0.0, 0.58],
      ].map((p) => new THREE.Vector2(p[0] * br, p[1])),
      26,
    );
    T.scale(1, 1, 0.76);
    mesh(this.torso, T, jacket);
    const hem = mesh(this.torso, new THREE.TorusGeometry(0.172 * br, 0.024, 10, 28), jacket, 0, -0.03, 0);
    hem.rotation.x = Math.PI / 2;
    hem.scale.y = 0.8;
    mesh(
      this.torso,
      new THREE.BoxGeometry(0.012, 0.5, 0.012),
      std({ color: 0x8a8a8a, metalness: 0.8, roughness: 0.3 }),
      0,
      0.24,
      0.152,
    );
    if (J) {
      const k = mesh(this.torso, new THREE.TorusGeometry(0.115, 0.058, 12, 26), jacket, 0, 0.55, -0.05);
      k.rotation.x = 1.95;
    } else {
      const r = mesh(this.torso, new THREE.CapsuleGeometry(0.13, 0.2, 6, 14), std({ color: 0x3e3a22 }), 0, 0.28, -0.21);
      r.scale.set(1.15, 1, 0.75);
      const kr = mesh(this.torso, new THREE.TorusGeometry(0.095, 0.034, 10, 24), jacket, 0, 0.565, 0);
      kr.rotation.x = 1.5;
      for (const s of [-1, 1]) {
        const t = mesh(
          this.torso,
          new THREE.TorusGeometry(0.17, 0.014, 8, 20, 3.1),
          std({ color: 0x25231a }),
          s * 0.115,
          0.34,
          -0.02,
        );
        t.rotation.set(0, Math.PI / 2, 0);
        t.geometry.rotateZ(-1.55);
      }
    }
    mesh(this.torso, new THREE.CylinderGeometry(0.055, 0.065, 0.12, 16), skinTone, 0, 0.6, 0);
    // head
    const k = (this.head = new THREE.Group());
    k.position.set(0, 0.64, 0.01);
    this.torso.add(k);
    const kg = new THREE.SphereGeometry(0.145, 36, 28),
      at = kg.attributes.position;
    for (let i = 0; i < at.count; i++) {
      let x = at.getX(i),
        y = at.getY(i),
        z = at.getZ(i);
      const u = clamp(-y / 0.145);
      x *= 1 - u * u * (J ? 0.4 : 0.22);
      z *= 1 - u * 0.1;
      if (z > 0 && y < 0.02) z += 0.012 * u;
      y *= J ? 1.12 : 1.08;
      at.setXYZ(i, x * 0.94, y, z);
    }
    kg.computeVertexNormals();
    mesh(k, kg, skinTone, 0, 0.13, 0);
    const na = mesh(k, new THREE.SphereGeometry(0.026, 14, 10), skinTone, 0, 0.112, 0.15);
    na.scale.set(0.8, 1.1, 1.1);
    for (const s of [-1, 1])
      mesh(k, new THREE.SphereGeometry(0.03, 12, 10), skinTone, s * 0.135, 0.125, -0.005).scale.set(0.45, 1, 0.8);
    this.eyeStyle = [-1, 1].map((s) => {
      const a = new THREE.Group();
      a.position.set(s * 0.052, 0.155, 0.112);
      k.add(a);
      const w = mesh(a, new THREE.SphereGeometry(0.034, 18, 14), whiteOf);
      const p = mesh(a, new THREE.SphereGeometry(0.0145, 12, 10), black, 0, 0, 0.0265);
      const li = mesh(a, new THREE.SphereGeometry(0.0365, 18, 10, 0, 7, 0, 1.35), skinTone);
      const b = mesh(a, new THREE.CapsuleGeometry(0.0075, 0.042, 4, 8), hairColor, 0, 0.05, 0.024);
      b.rotation.z = Math.PI / 2;
      return { a, w, p, li, b, s };
    });
    this.mouth = mesh(
      k,
      new THREE.SphereGeometry(0.03, 16, 12),
      std({ color: 0x1c0607, roughness: 0.6 }),
      0,
      0.056,
      0.128,
    );
    if (J) {
      const h = mesh(k, new THREE.SphereGeometry(0.158, 26, 20, 0, 7, 0, 1.75), hairColor, 0, 0.15, -0.018);
      h.rotation.x = -0.5;
      for (const s of [-1, 1]) {
        const st = mesh(k, new THREE.CapsuleGeometry(0.024, 0.13, 5, 10), hairColor, s * 0.128, 0.09, 0.03);
        st.rotation.z = s * 0.08;
      }
      this.braid = mesh(k, new THREE.CapsuleGeometry(0.035, 0.24, 6, 12), hairColor, 0, 0.02, -0.17);
      this.braid.rotation.x = 0.25;
    } else {
      const m = mesh(k, new THREE.SphereGeometry(0.156, 26, 18, 0, 7, 0, 1.45), mz, 0, 0.155, -0.01);
      m.scale.y = 1.12;
      m.rotation.x = -0.14;
      const r = mesh(k, new THREE.TorusGeometry(0.147, 0.023, 10, 30), mz, 0, 0.19, -0.01);
      r.rotation.x = Math.PI / 2 - 0.14;
      const ba = mesh(k, new THREE.SphereGeometry(0.128, 22, 16, 0, 7, 1.9, 1.3), hairColor, 0, 0.108, 0.018);
      ba.scale.set(0.93, 1, 1);
    }
    // limbs
    this.legPart = [-1, 1].map((s) => ({
      s,
      o: limb(g, 0.088 * br, 0.066, 0.45, pants),
      u: limb(g, 0.066, 0.05, 0.43, pants),
      f: (() => {
        const f = new THREE.Group();
        g.add(f);
        const b = mesh(f, new THREE.CapsuleGeometry(0.052, 0.14, 6, 12), shoe, 0, 0.045, 0.055);
        b.rotation.x = Math.PI / 2;
        b.scale.set(1, 1, 0.85);
        mesh(f, new THREE.CylinderGeometry(0.056, 0.06, 0.12, 14), shoe, 0, 0.1, 0);
        return f;
      })(),
    }));
    this.arm = [-1, 1].map((s) => ({
      s,
      o: limb(g, 0.066 * br, 0.054, 0.29, jacket),
      u: limb(g, 0.054, 0.042, 0.27, jacket),
      h: (() => {
        const h = new THREE.Group();
        g.add(h);
        const p = mesh(h, new THREE.SphereGeometry(0.047, 14, 12), hs);
        p.scale.set(0.75, 1, 1);
        for (let i = 0; i < 4; i++)
          mesh(h, new THREE.CapsuleGeometry(0.0125, 0.042, 4, 8), hs, 0, -0.05, -0.026 + i * 0.0175);
        const d = mesh(h, new THREE.CapsuleGeometry(0.013, 0.03, 4, 8), hs, 0, -0.015, 0.05);
        d.rotation.x = -0.8;
        return h;
      })(),
      z: V(s * 0.25, 0.95, 0.1),
    }));
    // flashlight
    const l = (this.lampObj = new THREE.Group());
    g.add(l);
    const lm = std({ color: 0x33363b, metalness: 0.7, roughness: 0.4 });
    const l1 = mesh(l, new THREE.CylinderGeometry(0.02, 0.02, 0.16, 14), lm, 0, 0, 0.02);
    l1.rotation.x = Math.PI / 2;
    const l2 = mesh(l, new THREE.CylinderGeometry(0.036, 0.022, 0.06, 16), lm, 0, 0, 0.13);
    l2.rotation.x = Math.PI / 2;
    this.lens = mesh(
      l,
      new THREE.CircleGeometry(0.032, 18),
      new THREE.MeshBasicMaterial({ color: 0xfff0cc }),
      0,
      0,
      0.162,
    );
    this.lens.castShadow = false;
    const sp = (this.spot = W.flashlights.find((l) => !l.occupied) || W.flashlights[0]);
    sp.occupied = true;
    sp.shadow.autoUpdate = true;
    this.cone = new THREE.Mesh(
      new THREE.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { a: { value: 0.1 }, t: { value: 0 } },
        vertexShader:
          'varying float d;varying vec3 n,v,w;void main(){d=position.z;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*p;}',
        fragmentShader:
          'varying float d;varying vec3 n,v,w;uniform float a,t;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),2.2);float r=.8+.2*sin(w.x*5.+t*.6)*sin(w.y*6.-t*.4)*sin(w.z*4.+t*.3);gl_FragColor=vec4(1.,.92,.75,f*pow(1.-d,2.)*a*r);}',
      }),
    );
    this.cone.frustumCulled = false;
    W.scene.add(this.cone);
    for (const o of [this.mouth, this.braid, this.lens, ...this.eyeStyle.flatMap((a) => [a.a, a.w, a.p, a.li, a.b])])
      if (o) o.userData.dyn = true;
    for (const o of [
      this.torso,
      this.head,
      l,
      ...this.legPart.flatMap((b) => [b.o, b.u, b.f]),
      ...this.arm.flatMap((b) => [b.o, b.u, b.h]),
    ])
      o.userData.dyn = true;
    mergeParts(g);
    this.p = V(3.25, 0, -5.6);
    this.ry = 0;
    this.v = 0;
    this.phase = 0;
    this.tempo = 1;
    this.pose = 'walking';
    this.H = { hL: V(...STANCE.walking.hL), hR: V(...STANCE.walking.hR), bendTilt: 0, deep: 0, head: 0 };
    this.gaze = V(3, 1.4, 0);
    this.bl = V(3, 1.4, 0);
    this.open = 0;
    this.mouthA = 0;
    this.tremble = 0;
    this.lampOn = 1;
    this.lampJam = 0;
    this.jolt = 0;
    this.viewOf = true;
    this.strideF = 0;
    this.blink = 2;
    this.bodyPart = W.phys.createRigidBody(W.RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -5, 0));
    W.phys.createCollider(W.RAPIER.ColliderDesc.capsule(0.5, 0.24).setFriction(0.2), this.bodyPart);
  }
  headPos(o = V()) {
    return this.head.getWorldPosition(o).add(V(0, 0.12, 0));
  }
  pointing(on) {
    this.viewOf = on;
    this.g.visible = this.cone.visible = on;
    if (!on) {
      this.spot.intensity = 0;
      this.bodyPart.setNextKinematicTranslation({ x: 0, y: -5, z: 0 });
    }
  }
  gone() {
    const s = this.W.scene;
    s.remove(this.g, this.cone);
    Object.assign(this.spot, { occupied: false, intensity: 0 });
    this.spot.shadow.autoUpdate = false;
    this.W.phys.removeRigidBody(this.bodyPart);
  }
  animateFrame(dt) {
    const t = this.W.t,
      P = STANCE[this.pose],
      H = this.H,
      k = this.pose === 'scare' ? 20 : 7;
    H.bendTilt = damp(H.bendTilt, P.bendTilt, k, dt);
    H.deep = damp(H.deep, P.deep, k, dt);
    H.head = damp(H.head, P.head, k, dt);
    this.phase += (this.v * dt) / (0.62 + this.v * 0.2);
    const ph = this.phase % 1,
      walk = clamp(this.v / 0.5),
      wipeQ = Math.abs(Math.sin(ph * Math.PI * 2)) * 0.028 * walk,
      z = this.tremble * 0.012;
    this.jolt = damp(this.jolt, 0, 6, dt);
    const f = Math.floor(this.phase * 2);
    if (f !== this.strideF && walk > 0.3) {
      this.strideF = f;
      this.W.sound('stride' + ((Math.random() * 4) | 0), this.p, clamp(0.22 + this.v * 0.13, 0, 0.7), this);
      if (Math.random() < 0.1 && this.v < 2) this.W.sound('creak' + ((Math.random() * 3) | 0), this.p, 0.35);
    }
    const hy = 0.9 - H.deep + wipeQ - 0.012 * walk;
    this.g.position.set(this.p.x, this.jolt * 0.1, this.p.z);
    this.g.rotation.y = this.ry;
    const breath = Math.sin(t * (2 + this.tremble * 5)) * 0.006 * (1 + this.tremble);
    this.torso.position.set(Math.sin(ph * 6.283) * 0.018 * walk + Math.sin(t * 41) * z, hy, -H.bendTilt * 0.12);
    this.torso.rotation.set(H.bendTilt + this.v * 0.035, Math.sin(ph * 6.283) * 0.07 * walk, 0);
    this.torso.scale.set(1 + breath, 1, 1 + breath * 2);
    // Legs: the standing phase does not slide, the swing phase lifts
    const L = (0.62 + this.v * 0.2) * 0.5 * walk;
    for (const b of this.legPart) {
      const u = (ph + (b.s > 0 ? 0.5 : 0)) % 1;
      let fz,
        fy = 0;
      if (u < 0.55) fz = lerp(L / 2, -L / 2, u / 0.55) * 1.05;
      else {
        const w = (u - 0.55) / 0.45;
        fz = lerp(-L / 2, L / 2, smooth(0, 1, w)) * 1.05;
        fy = Math.sin(w * Math.PI) * (0.07 + this.v * 0.045) * walk;
      }
      const hue = V(b.s * 0.095, hy + 0.02, -H.bendTilt * 0.1),
        fu = V(b.s * (0.11 + H.deep * 0.22), 0.09 + fy, fz + H.deep * (b.s > 0 ? -0.25 : 0.25));
      const kn = V();
      const e = ik(hue, fu, 0.45, 0.43, V(b.s * 0.15, 0, 1), kn).clone();
      alignRacket(b.o, hue, kn);
      alignRacket(b.u, kn, e);
      b.f.position.set(e.x, e.y - 0.09, e.z);
      b.f.rotation.set(fy * 2.2, b.s * 0.12, 0);
    }
    // arms
    this.torso.updateMatrix();
    for (const a of this.arm) {
      const zi = V(...(a.s < 0 ? P.hL : P.hR));
      zi.y -= H.deep * 0.55;
      const sw = Math.sin(ph * 6.283) * walk;
      if (this.pose === 'walking' || this.pose === 'sneaking') {
        if (a.s < 0) zi.z += sw * 0.16;
        else zi.y += sw * 0.02;
      }
      if (this.pose === 'escapeRun') {
        zi.x += Math.sin(t * 17 + a.s) * 0.13;
        zi.y += Math.cos(t * 13 + a.s * 2) * 0.13;
      }
      if (this.pose === 'searching' || this.pose === 'kneeling' || this.pose === 'safe') {
        if (a.s < 0) zi.add(V(Math.sin(t * 5) * 0.06, Math.sin(t * 7.3) * 0.05, Math.cos(t * 4.1) * 0.05));
      }
      if (this.pose === 'rage' && a.s < 0) zi.y += Math.sin(t * 8) * 0.06;
      zi.x += Math.sin(t * 37 + a.s) * z;
      zi.y += Math.cos(t * 43 + a.s) * z;
      a.z.x = damp(a.z.x, zi.x, k + 3, dt);
      a.z.y = damp(a.z.y, zi.y, k + 3, dt);
      a.z.z = damp(a.z.z, zi.z, k + 3, dt);
      const shadowMesh = V(a.s * 0.185, 0.47, 0).applyMatrix4(this.torso.matrix),
        el = V(),
        e = ik(shadowMesh, a.z, 0.29, 0.3, V(a.s * 0.7, -1, -0.6), el).clone();
      alignRacket(a.o, shadowMesh, el);
      alignRacket(a.u, el, e);
      a.h.position.copy(e);
      a.h.quaternion.copy(a.u.quaternion);
    }
    // head and eyes follow the gaze
    this.bl.x = damp(this.bl.x, this.gaze.x, 6, dt);
    this.bl.y = damp(this.bl.y, this.gaze.y, 6, dt);
    this.bl.z = damp(this.bl.z, this.gaze.z, 6, dt);
    this.g.updateMatrixWorld();
    const q = this.g.worldToLocal(this.bl.clone()).sub(V(0, hy + 0.75, 0));
    const yw = clamp(Math.atan2(q.x, q.z), -1.25, 1.25),
      nk = clamp(-Math.atan2(q.y, Math.hypot(q.x, q.z)), -0.6, 0.7);
    this.head.rotation.y = damp(this.head.rotation.y, yw * 0.82, 9, dt);
    this.head.rotation.x = damp(this.head.rotation.x, nk * 0.7 + H.head - H.bendTilt * 0.85, 9, dt);
    this.head.rotation.z = Math.sin(t * 39) * z * 1.5;
    this.blink -= dt;
    if (this.blink < 0) this.blink = rnd(1.5, 5);
    const bz = this.blink < 0.12 && this.open < 0.5 ? 1 : 0;
    for (const a of this.eyeStyle) {
      a.p.position.x = damp(a.p.position.x, clamp(yw - this.head.rotation.y, -0.6, 0.6) * 0.025, 12, dt);
      const w = 1 + this.open * 0.28;
      a.w.scale.setScalar(w);
      a.p.scale.setScalar(1 - this.open * 0.4);
      a.p.position.z = 0.0265 * w;
      a.li.rotation.x = bz ? 1.1 : -0.25 - this.open * 0.8;
      a.li.scale.setScalar(w);
      a.b.position.y = 0.046 + this.open * 0.026;
      a.b.rotation.z = Math.PI / 2 + a.s * (this.pose === 'rage' ? -0.45 : 0.12 + this.open * 0.28) * -1;
    }
    const m = this.mouthA;
    this.mouth.scale.set(1.05 - m * 0.15, 0.14 + m * 1.15, 0.55);
    this.mouth.position.y = 0.056 - m * 0.018;
    if (this.braid) this.braid.rotation.z = Math.sin(ph * 6.283) * 0.25 * walk;
    // the lamp shines at what they look at
    const hr = this.arm[1];
    this.lampObj.position.copy(hr.h.position);
    const wp = this.g.localToWorld(hr.h.position.clone()),
      ri = this.bl.clone().sub(wp).normalize();
    ri.x += Math.sin(t * 13) * this.tremble * 0.05;
    ri.y += Math.sin(t * 17) * this.tremble * 0.04;
    if (this.pose === 'escapeRun') ri.add(V(Math.sin(t * 11) * 0.5, Math.sin(t * 7) * 0.4, 0));
    ri.normalize();
    this.beam = ri;
    this.lampObj.quaternion
      .copy(this.g.quaternion)
      .invert()
      .multiply(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), ri));
    const mu = wp.clone().addScaledVector(ri, 0.17);
    this.nozzle = mu;
    this.lampJam = damp(this.lampJam, 0, 0.7, dt);
    const on = this.viewOf
      ? this.lampOn * (this.lampJam > 0.1 && Math.sin(t * 47) + Math.sin(t * 29) > 0.5 - this.lampJam ? 0.06 : 1)
      : 0;
    this.spot.position.copy(mu);
    this.spot.target.position.copy(mu).add(ri);
    this.spot.intensity = 62 * on;
    this.lens.material.color.setRGB(1.6 * on + 0.02, 1.45 * on + 0.02, 1.1 * on + 0.02);
    this.lampBright = on;
    this.cone.position.copy(mu);
    this.cone.quaternion.setFromUnitVectors(V(0, 0, 1), ri);
    this.cone.scale.set(1.5, 1.5, 4.6);
    this.cone.material.uniforms.a.value = 0.16 * on;
    this.cone.material.uniforms.t.value = t;
    if (this.viewOf) this.bodyPart.setNextKinematicTranslation({ x: this.p.x, y: 0.78, z: this.p.z });
  }
}

/* ================= The resident. Nobody controls her. ================= */
export class Resident {
  constructor(W) {
    this.W = W;
    const g = (this.g = new THREE.Group());
    W.scene.add(g);
    const kl = std({ color: 0x23211f, roughness: 1, side: THREE.DoubleSide }),
      hm = std({ color: 0x060505, roughness: 0.55, side: THREE.DoubleSide });
    this.skinTone = std({ color: 0x9fa39c, roughness: 0.55, emissive: 0x39424a, emissiveIntensity: 0.45 });
    const sw = new THREE.MeshBasicMaterial({ color: 0 });
    const lg = new THREE.LatheGeometry(
        [
          [0.33, 0],
          [0.27, 0.2],
          [0.2, 0.6],
          [0.12, 1.05],
          [0.13, 1.2],
          [0.15, 1.42],
          [0.07, 1.49],
          [0.0, 1.5],
        ].map((p) => new THREE.Vector2(...p)),
        34,
      ),
      at = lg.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const y = at.getY(i),
        a = Math.atan2(at.getZ(i), at.getX(i)),
        f = 1 + 0.1 * Math.sin(a * 9) * clamp(1 - y);
      at.setXYZ(i, at.getX(i) * f, y + (y < 0.1 ? Math.sin(a * 13) * 0.05 : 0), at.getZ(i) * f * 0.8);
    }
    lg.computeVertexNormals();
    mesh(g, lg, kl);
    const k = (this.head = new THREE.Group());
    k.position.set(0, 1.55, 0);
    g.add(k);
    const kg = new THREE.SphereGeometry(0.12, 32, 26),
      kt = kg.attributes.position;
    for (let i = 0; i < kt.count; i++) {
      let x = kt.getX(i),
        y = kt.getY(i),
        z = kt.getZ(i);
      const u = clamp(-y / 0.12);
      x *= 1 - u * 0.42;
      y *= 1.38;
      for (const s of [-1, 1]) {
        const d = Math.hypot(x - s * 0.042, y - 0.035);
        if (z > 0) z -= 0.05 * smooth(0.045, 0.01, d);
      }
      const dm = Math.hypot(x / 0.75, (y + 0.09) / 1.6);
      if (z > 0) z -= 0.045 * smooth(0.034, 0.012, dm);
      kt.setXYZ(i, x * 0.88, y, z);
    }
    kg.computeVertexNormals();
    mesh(k, kg, this.skinTone, 0, 0.12, 0);
    for (const s of [-1, 1]) {
      const a = mesh(k, new THREE.SphereGeometry(0.031, 16, 12), sw, s * 0.038, 0.155, 0.079);
      a.scale.set(1, 1.2, 0.5);
    }
    this.mouth = mesh(k, new THREE.SphereGeometry(0.026, 16, 12), sw, 0, 0.035, 0.082);
    this.mouth.scale.set(0.8, 1.5, 0.5);
    this.embers = [-1, 1].map((s) => {
      const m = mesh(
        k,
        new THREE.SphereGeometry(0.005, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xd8e8ff }),
        s * 0.038,
        0.155,
        0.097,
      );
      m.castShadow = false;
      return m;
    });
    const hk = mesh(k, new THREE.SphereGeometry(0.137, 24, 18, 0, 7, 0, 1.5), hm, 0, 0.16, -0.02);
    hk.rotation.x = -0.4;
    hk.scale.y = 1.12;
    for (let i = 0; i < 46; i++) {
      const a = Math.PI * (0.17 + (1.66 * i) / 45),
        r = 0.125,
        l = rnd(0.5, 0.85),
        c = new THREE.QuadraticBezierCurve3(
          V(Math.sin(a) * r * 0.8, 0.22, Math.cos(a) * r * 0.8),
          V(Math.sin(a) * r * 1.35, 0.02, Math.cos(a) * r * 1.2),
          V(Math.sin(a) * r * 1.2 + rnd(-0.04, 0.04), -l, Math.cos(a) * r + rnd(-0.03, 0.05)),
        );
      mesh(k, new THREE.TubeGeometry(c, 8, rnd(0.007, 0.014), 5), hm);
    }
    this.arms = [-1, 1].map((s) => {
      const a = new THREE.Group();
      a.position.set(s * 0.15, 1.4, 0);
      g.add(a);
      a.add(new THREE.Group());
      const o = mesh(a, new THREE.CapsuleGeometry(0.032, 0.5, 5, 10), kl, 0, -0.28, 0),
        u = mesh(a, new THREE.CapsuleGeometry(0.017, 0.42, 5, 10), this.skinTone, 0, -0.74, 0.02);
      for (let i = 0; i < 5; i++) {
        const f = mesh(
          a,
          new THREE.CapsuleGeometry(0.006, 0.15, 4, 6),
          this.skinTone,
          (i - 2) * 0.013,
          -1.06 - (i % 4 ? 0.02 : 0),
          0.03,
        );
        f.rotation.z = (i - 2) * 0.07;
      }
      a.rotation.z = s * 0.09;
      return a;
    });
    for (const o of [k, this.mouth, ...this.arms]) o.userData.dyn = true;
    mergeParts(g);
    g.scale.setScalar(1.12);
    g.visible = false;
    this.rest = 0;
  }
  spotOf(p, closed, duration = 3) {
    this.g.position.copy(p);
    this.g.rotation.y = Math.atan2(closed.x - p.x, closed.z - p.z);
    this.g.visible = true;
    this.rest = duration;
    this.scream = 0;
  }
  animateFrame(dt) {
    if (!this.g.visible) return;
    const t = this.W.t;
    this.rest -= dt;
    this.skinTone.emissiveIntensity = this.scream ? 1.1 : 0.45;
    if (this.rest <= 0) {
      this.g.visible = false;
      return;
    }
    this.head.rotation.z = 0.28 + Math.sin(t * 0.8) * 0.05 + (Math.sin(t * 3.1) > 0.985 ? 0.3 : 0);
    this.head.rotation.x = 0.12;
    this.mouth.scale.y = 1.5 + this.scream * 2.4;
    this.mouth.position.y = 0.035 - this.scream * 0.025;
    for (const a of this.arms) a.rotation.x = damp(a.rotation.x, this.scream ? -1.5 : 0, 9, dt);
  }
}

/* ================= Ghost hand ================= */
const handShader = (c) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: { c: { value: new THREE.Color(c) }, t: { value: 0 }, k: { value: 1 }, v: { value: 0 } },
    vertexShader:
      'varying vec3 n,v3,w;uniform float t;void main(){vec3 p=position;w=(modelMatrix*vec4(p,1.)).xyz;p+=normal*.0025*sin(w.y*34.+t*4.);vec4 m=modelViewMatrix*vec4(p,1.);n=normalize(normalMatrix*normal);v3=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'varying vec3 n,v3,w;uniform vec3 c;uniform float t,k,v;void main(){float f=1.-abs(dot(normalize(n),normalize(v3)));float r=.5+.5*sin(w.y*24.-t*3.+sin(w.x*19.+t));vec3 o=mix(c*.16,c*1.15,pow(f,1.6))+c*r*.09+vec3(1.)*pow(f,5.)*.55;o=mix(o,vec3(1.,.25,.12)*(1.+f),v);gl_FragColor=vec4(o,(.34+f*.62+k*.12)*mix(1.,.55,v));}',
  });
export class GhostHand {
  constructor(W, tint, foreign = false) {
    this.W = W;
    this.tint = new THREE.Color(tint);
    const g = (this.g = new THREE.Group());
    W.scene.add(g);
    const m = (this.m = handShader(tint)),
      H = (this.H = new THREE.Group());
    g.add(H);
    const q = (p, geo, x, y, z) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.renderOrder = 20;
      p.add(o);
      return o;
    };
    const pg = new THREE.SphereGeometry(0.062, 20, 16);
    pg.scale(0.95, 1.08, 0.42);
    q(H, pg, 0, 0, 0);
    const ag = new THREE.CylinderGeometry(0.03, 0.004, 0.26, 14, 6, true);
    q(H, ag, 0, -0.17, 0);
    this.finger = [];
    const F = [
      [-0.046, 0.045, 0.3, 0.92],
      [-0.017, 0.06, 0.09, 1.12],
      [0.014, 0.06, -0.07, 1.06],
      [0.042, 0.043, -0.26, 0.84],
      [-0.058, -0.018, 1.0, 0.72],
    ];
    const lg = foreign ? 1.45 : 1.12;
    for (const [x, y, r, l] of F) {
      let p = new THREE.Group();
      p.position.set(x, y, 0);
      p.rotation.z = r;
      H.add(p);
      const gl = [];
      for (let i = 0; i < 3; i++) {
        const s = 0.036 * l * lg * (1 - i * 0.1),
          ra = 0.0115 * (1 - i * 0.22);
        q(p, new THREE.CapsuleGeometry(ra, s, 4, 10), 0, s / 2, 0);
        const n = new THREE.Group();
        n.position.y = s;
        p.add(n);
        gl.push(p);
        p = n;
      }
      q(p, new THREE.ConeGeometry(0.0075, 0.03, 8), 0, 0.012, 0);
      this.finger.push({ gl, r });
    }
    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sheen,
        color: tint,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.glow.scale.setScalar(0.62);
    g.add(this.glow);
    this.light = foreign ? null : W.handLights.find((l) => !l.occupied) || null;
    if (this.light) {
      this.light.occupied = true;
      this.light.color.set(tint);
    }
    H.scale.setScalar(foreign ? 1.75 : 1.5);
    H.rotation.x = -0.25;
    const N = 26;
    this.sp = Array.from({ length: N }, () => ({ p: V(0, -9, 0), l: 0 }));
    this.sg = new THREE.BufferGeometry();
    this.sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).fill(-9), 3));
    this.sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.trail = new THREE.Points(
      this.sg,
      new THREE.PointsMaterial({
        size: 0.1,
        map: sheen,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.trail.frustumCulled = false;
    W.scene.add(this.trail);
    this.i = 0;
    this.shut = 0;
    this.burnt = 0;
    this.target = V();
    this.alt = V();
  }
  animateFrame(dt, grabs, roll, t) {
    this.shut = damp(this.shut, grabs ? 1 : 0, 16, dt);
    this.H.rotation.z = -roll;
    this.m.uniforms.t.value = t;
    this.m.uniforms.k.value = this.shut;
    this.m.uniforms.v.value = this.burnt;
    this.finger.forEach((f, i) =>
      f.gl.forEach((p, j) => {
        p.rotation.x = (0.1 + this.shut * (i === 4 ? 0.55 : 0.85)) * (j ? 1 : 0.7) + Math.sin(t * 1.7 + i + j) * 0.05;
        if (!j) p.rotation.z = f.r * (1 - this.shut * 0.5);
      }),
    );
    this.glow.material.opacity = 0.15 + this.shut * 0.15;
    if (this.light) {
      this.light.position.copy(this.g.position);
      this.light.intensity = this.g.visible ? 0.55 : 0;
    }
    const w = this.g.position,
      a = this.sg.attributes.position,
      c = this.sg.attributes.color;
    if (this.alt.distanceTo(w) > 0.03) {
      this.alt.copy(w);
      const s = this.sp[this.i];
      this.i = (this.i + 1) % this.sp.length;
      s.p.copy(w);
      s.l = 1;
    }
    this.sp.forEach((s, i) => {
      s.l = Math.max(0, s.l - dt * 2.4);
      s.p.y += dt * 0.12;
      a.setXYZ(i, s.p.x, s.l ? s.p.y : -9, s.p.z);
      const k = s.l * s.l * 0.3;
      c.setXYZ(i, this.tint.r * k, this.tint.g * k, this.tint.b * k);
    });
    a.needsUpdate = c.needsUpdate = true;
  }
  gone() {
    this.W.scene.remove(this.g, this.trail);
    if (this.light) {
      this.light.occupied = false;
      this.light.intensity = 0;
    }
  }
}
