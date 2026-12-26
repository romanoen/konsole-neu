// Behavior of the intruders. Two values: restlessness (builds up quietly) and fear (jumps with a scare).
// A scare without restlessness mostly makes them angry. The same trick works less every time.
import { V, clamp, damp } from './world.js';
import { Human } from './people.js';
export const NAME = { k: 'Kalle', j: 'Jana' };
const VENUES = {
  shelf: [V(-3.85, 0, -1.45), V(-4.7, 1.35, -1.5), 'searching'],
  timer: [V(-3.75, 0, -2.75), V(-4.4, 1.5, -3.4), 'searching'],
  windowPane: [V(-2.9, 0, -3.15), V(-3, 1.8, -6), 'eavesdrop'],
  board: [V(3.55, 0, 0.9), V(4.5, 0.75, 0.9), 'searching'],
  chest: [V(-2.65, 0, 3.15), V(-2.9, 0.3, 2.4), 'kneeling'],
  fireplace: [V(0.15, 0, -2.6), V(0, 1.9, -3.9), 'searching'],
  safe: [V(1.72, 0, -3.3), V(1.72, 1.55, -4), 'safe'],
};
const PLAN = { k: ['board', 'chest', 'fireplace', 'shelf'], j: ['shelf', 'timer', 'board', 'windowPane'] };
const Z = 0.25,
  X0 = -4.75,
  Z0 = -3.75,
  NX = 39,
  NZ = 34;
export class Burglar {
  constructor(S, who, offset = 0) {
    this.S = S;
    this.W = S.W;
    this.who = who;
    this.m = new Human(S.W, who);
    this.m.p.set(3.25, 0, -5.9 - offset);
    this.st = 'goesIn';
    this.waitFor = offset * 1.6;
    this.restless = 0;
    this.fear = 0;
    this.rage = 0;
    this.familiar = {};
    this.plan = [...PLAN[who]];
    this.gone = [];
    this.time = 0;
    this.pause = 0;
    this.voiceUntil = 0;
    this.variant = {};
    this.safe = 0;
    this.light0 = 99;
    this.dollSeen = 0;
    this.silent = 0;
    this.gazeT = 0;
    const everyone = ['puppet', 'darkness', 'voice', 'picture'],
      a = everyone.splice((Math.random() * 4) | 0, 1)[0],
      b = everyone[(Math.random() * 3) | 0];
    this.fears = [a, b];
  }
  get p() {
    return this.m.p;
  }
  get here() {
    return this.st !== 'vanished';
  }
  tell(k, urgent) {
    const j = performance.now();
    if (!urgent && (j < this.voiceUntil || j < this.S.sentenceUntil)) return;
    if (this.speaks && urgent && j < this.voiceUntil - 1500 && this.urgent) return;
    const n = (this.variant[k] = (this.variant[k] ?? (Math.random() * 3) | 0) + 1),
      list = this.S.sound.list;
    let i = 0;
    while (list[`${this.who}_${k}${i}`]) i++;
    if (!i) return;
    const name = `${this.who}_${k}${n % i}`;
    const d = this.S.sound.playing(name, this.m, 0.95);
    this.voiceUntil = j + d * 1000 + 500;
    this.speechUntil = j + d * 850;
    this.urgent = urgent;
    this.S.sentence(NAME[this.who], list[name][2], d);
  }
  /* ---- Paths ---- */
  grid() {
    const g = new Uint8Array(NX * NZ),
      lock = (x, z, w, d) => {
        for (let i = 0; i < NX; i++)
          for (let k = 0; k < NZ; k++) {
            const a = X0 + i * Z,
              b = Z0 + k * Z;
            if (Math.abs(a - x) < w && Math.abs(b - z) < d) g[k * NX + i] = 1;
          }
      };
    lock(-4.72, -1.55, 0.5, 1.2);
    lock(4.6, 0.85, 0.65, 1.15);
    lock(0, -3.7, 1.25, 0.75);
    for (const P of this.W.props)
      if ((P.heavy && !P.gone) || P.name === 'Rocking chair') {
        const t = P.g.position;
        lock(t.x, t.z, P.radius + 0.12, (P.name === 'Table' ? 0.4 : P.radius) + 0.12);
      }
    return g;
  }
  route(target) {
    const g = this.grid(),
      ix = (p) => [clamp(Math.round((p.x - X0) / Z), 0, NX - 1), clamp(Math.round((p.z - Z0) / Z), 0, NZ - 1)],
      [ax, az] = ix(this.p),
      [bx, bz] = ix(target),
      a = az * NX + ax,
      b = bz * NX + bx;
    g[a] = g[b] = 0;
    const D = new Float32Array(NX * NZ).fill(1e9),
      v = new Int32Array(NX * NZ).fill(-1),
      open = [[0, a]];
    D[a] = 0;
    while (open.length) {
      let m = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
      const [, c] = open.splice(m, 1)[0];
      if (c === b) break;
      const x = c % NX,
        z = (c / NX) | 0;
      for (let dx = -1; dx < 2; dx++)
        for (let dz = -1; dz < 2; dz++) {
          if (!dx && !dz) continue;
          const X = x + dx,
            Q = z + dz;
          if (X < 0 || Q < 0 || X >= NX || Q >= NZ) continue;
          const n = Q * NX + X;
          if (g[n] || (dx && dz && (g[z * NX + X] || g[Q * NX + x]))) continue;
          const d = D[c] + Math.hypot(dx, dz);
          if (d < D[n]) {
            D[n] = d;
            v[n] = c;
            open.push([d + Math.hypot(X - bx, Q - bz), n]);
          }
        }
    }
    if (v[b] < 0 && a !== b) return [target.clone()];
    const w = [];
    for (let c = b; c !== a && c >= 0; c = v[c]) w.unshift(V(X0 + (c % NX) * Z, 0, Z0 + ((c / NX) | 0) * Z));
    const r = [];
    for (let i = 0; i < w.length; i++) {
      const p = r[r.length - 1],
        n = w[i + 1];
      if (p && n && Math.abs((w[i].x - p.x) * (n.z - w[i].z) - (w[i].z - p.z) * (n.x - w[i].x)) < 1e-4) continue;
      r.push(w[i]);
    }
    r.push(target.clone());
    return r;
  }
  walk(target, tempo) {
    this.gone = this.route(target);
    this.tempo = tempo;
  }
  run(dt) {
    const m = this.m,
      z = this.gone[0];
    if (!z) {
      m.v = damp(m.v, 0, 9, dt);
      return true;
    }
    const dx = z.x - m.p.x,
      dz = z.z - m.p.z,
      d = Math.hypot(dx, dz);
    if (d < (this.gone.length > 1 ? 0.22 : 0.08)) {
      this.gone.shift();
      return !this.gone.length;
    }
    const w = Math.atan2(dx, dz);
    let a = w - m.ry;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    m.ry += a * (1 - Math.exp(-dt * 7));
    m.v = damp(m.v, this.tempo * clamp(Math.cos(a), 0.15, 1), 7, dt);
    const s = Math.min(d, m.v * dt);
    m.p.x += (dx / d) * s;
    m.p.z += (dz / d) * s;
    return false;
  }
  turnBy(p, dt, k = 6) {
    const a = Math.atan2(p.x - this.p.x, p.z - this.p.z) - this.m.ry;
    this.m.ry += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-dt * k));
  }
  /* ---- Perception ---- */
  sees(p, distance = 6.5, halved = 0.95) {
    const k = this.m.headPos(),
      d = p.clone().sub(k),
      l = d.length();
    if (l > distance) return false;
    const b = this.m.bl.clone().sub(k);
    return d.angleTo(b) < halved;
  }
  remembers(kind, spotAt, skill = 1, who = null, P = null) {
    if (!this.here || this.st === 'escapeRun' || (this.st === 'goesIn' && this.p.z < -4.3)) return;
    const d = Math.hypot(spotAt.x - this.p.x, spotAt.z - this.p.z),
      volume = skill * clamp(1.15 - d / 13);
    if (kind === 'crash' || kind === 'bang') {
      if (volume < 0.1) return;
      if (P && P.lastHolder !== undefined) who = P.lastHolder;
      const g = this.isNew(kind, 0.8);
      this.restless += (3 + 9 * volume) * g;
      this.silent = 0;
      if ((d < 1.7 && volume > 0.3) || volume > 0.95) this.scare(9 + 22 * volume, kind, spotAt, who);
      else if (this.rage < 45 && this.freeSpot()) {
        this.st = 'listenBtn';
        this.time = 1.5;
        this.target = spotAt.clone();
        this.tell('noise');
      }
    } else if (kind === 'light') {
      if (d > 7) return;
      this.restless += 8 * this.isNew('light', 0.8);
      this.silent = 0;
      if (this.freeSpot()) {
        this.st = 'listenBtn';
        this.time = 1.2;
        this.target = spotAt.clone().setY(1.2);
        this.tell('dark');
      }
    } else this.scare(skill, kind, spotAt, who);
  }
  isNew(kind, k) {
    const n = this.familiar[kind] ?? 1;
    this.familiar[kind] = Math.max(0.22, n * k);
    return n;
  }
  freeSpot() {
    return ['walk', 'look', 'listenBtn', 'safe', 'checkOut'].includes(this.st);
  }
  scare(basis, kind, spotAt, who) {
    if (this.st === 'escapeRun' || !this.here) return;
    const cold = this.pause > 0,
      dread = this.fears[0] === kind ? 1.9 : this.fears[1] === kind ? 1.55 : 1;
    let s =
      basis *
      [0.78, 0.8, 0.62, 0.5][clamp(this.S.ghosts.size, 1, 4) - 1] *
      (0.38 + Math.min(this.restless, 90) / 62) *
      dread *
      (cold ? 0.3 : 1) *
      (cold ? 1 : this.isNew(kind, 0.64));
    this.silent = 0;
    const coarse = ['crash', 'hit', 'movable'].includes(kind);
    if (coarse && this.restless < 20 && !cold) {
      this.rage += s * 1.5;
      s *= 0.45;
    }
    this.fear = Math.min(100, this.fear + s);
    this.restless += 4 + s * 0.3;
    if (cold) return;
    this.pause = 2.6;
    this.S.scareMoment(this, s, kind, who);
    if (this.fear >= 100) return this.fleeNow();
    if (this.rage > 55 && coarse) {
      this.rage = 0;
      this.restless *= 0.5;
      this.st = 'rage';
      this.time = 4.5;
      this.tell('angry', true);
      return;
    }
    if (s > 3.5) {
      this.backSt = this.st === 'safe' ? 'safe' : null;
      this.st = 'scare';
      this.time = 0.8 + s * 0.03;
      this.target = spotAt.clone();
      this.m.open = 1;
      this.m.jolt = 1;
      this.m.v = 0;
      this.tell({ puppet: 'doll', voice: 'heard', hit: 'hit', darkness: 'dark' }[kind] || 'moved', true);
      if (s > 18) this.S.sound.playing(this.who + '_scream', this.m, 0.35);
    }
  }
  fleeNow() {
    this.st = 'escapeRun';
    this.m.pose = 'escapeRun';
    this.m.open = 1;
    this.part = 0;
    this.S.sound.playing(this.who + '_scream', this.m, 0.9);
    this.walk(V(3.25, 0, -3.1), 3.3);
    this.tell('flee', true);
    this.S.escaped(this);
  }
  /* ---- Flow ---- */
  tick(dt) {
    const m = this.m,
      S = this.S,
      W = this.W;
    if (!this.here) return;
    if (this.waitFor > 0) {
      this.waitFor -= dt;
      m.v = 0;
      m.animateFrame(dt);
      return;
    }
    this.pause -= dt;
    this.silent += dt;
    const dark = clamp(1 - W.luminance / 11);
    if (this.st !== 'escapeRun' && this.st !== 'goesIn') {
      this.restless += dt * (dark * 1.5 - (this.silent > 6 ? 0.9 * (1 - dark) : 0));
      this.restless = clamp(this.restless, 0, 100);
      this.fear = Math.max(0, this.fear - dt * 0.28);
      this.rage = Math.max(0, this.rage - dt * 1.6);
      for (const k in this.familiar) this.familiar[k] = Math.min(1, this.familiar[k] + dt / 70);
      if (W.luminance < 2.4 && this.light0 >= 2.4) this.scare(15, 'darkness', this.p.clone().setY(1.4), S.lastShadow);
      this.light0 = W.luminance;
    }
    const nerve = clamp(this.restless / 70);
    m.tremble = damp(m.tremble, clamp(nerve * 0.5 + this.fear / 110), 2, dt);
    if (this.st !== 'scare' && this.st !== 'escapeRun') m.open = damp(m.open, nerve * 0.45, 3, dt);
    switch (this.st) {
      case 'goesIn':
        m.pose = 'sneaking';
        if (!this.gone.length && !this.inside) {
          this.gone = [V(3.25, 0, -4.4), V(2.95 - (this.who === 'j' ? 1.0 : 0), 0, -2.4)];
          this.tempo = 0.85;
          this.inside = 1;
          W.doorTarget = 1;
          S.sound.playing('door', V(3.2, 1, -4), 0.9);
        }
        m.gaze.set(this.p.x - 1.4 + Math.sin(W.t) * 1.6, 1.1, this.p.z + 3.4);
        if (this.run(dt)) {
          this.tell('enter');
          this.st = 'lookAbout';
          this.time = 4.2;
        }
        break;
      case 'lookAbout':
        m.pose = 'eavesdrop';
        m.v = damp(m.v, 0, 9, dt);
        m.gaze.set(-1 + Math.sin(W.t * 0.9) * 4, 1.3, 0);
        this.turnBy(V(0, 0, 1), dt, 2);
        if ((this.time -= dt) < 0) this.goOn();
        break;
      case 'walk':
        m.pose = nerve > 0.4 ? 'sneaking' : 'walking';
        {
          const z = this.gone[0] || this.spotAt[1];
          const s = Math.sin(W.t * 1.1 + (this.who === 'j' ? 2 : 0));
          m.gaze.set(z.x + s * (0.6 + nerve), 1.15 + Math.sin(W.t * 0.7) * 0.25, z.z + 0.3);
        }
        if (nerve > 0.6 && (this.gazeT -= dt) < 0) {
          this.gazeT = 5 + Math.random() * 4;
          if (Math.random() < 0.6) this.tell('tense');
        }
        if (this.run(dt)) {
          this.st = this.target0 === 'safe' ? 'safe' : 'look';
          this.time = 11 + Math.random() * 4;
          if (this.st === 'safe') this.tell('found');
          else if (Math.random() < 0.75) this.tell('search');
          if (this.target0 === 'chest') S.sound.playing('creak1', this.p, 0.7);
        }
        break;
      case 'look':
        m.pose = this.spotAt[2];
        m.v = damp(m.v, 0, 9, dt);
        this.turnBy(this.spotAt[1], dt);
        m.gaze.copy(this.spotAt[1]).add(V(Math.sin(W.t * 1.7) * 0.25, Math.sin(W.t * 1.2) * 0.3, Math.cos(W.t) * 0.25));
        if (this.target0 === 'chest') W.chest.rotation.x = damp(W.chest.rotation.x, -1.1, 3, dt);
        if ((this.time -= dt) < 0) {
          this.plan.shift();
          this.goOn();
        }
        break;
      case 'safe':
        m.pose = 'safe';
        m.v = damp(m.v, 0, 9, dt);
        this.turnBy(this.spotAt[1], dt);
        m.gaze.copy(this.spotAt[1]);
        W.frameSmall.rotation.y = damp(W.frameSmall.rotation.y, -1.9, 3, dt);
        W.safeWheel.rotation.z = Math.sin(W.t * 1.3) * 2;
        this.safe += dt;
        if ((this.clickT = (this.clickT || 0) - dt) < 0) {
          this.clickT = 1.1;
          S.sound.playing('clickNoise', this.spotAt[1], 0.35);
        }
        if (this.safe > 55) {
          this.tell('win', true);
          this.st = 'leave';
          this.walk(V(3.25, 0, -3.2), 1.7);
          W.doorTarget = 1;
        }
        break;
      case 'listenBtn':
        m.pose = 'eavesdrop';
        m.v = damp(m.v, 0, 9, dt);
        m.gaze.copy(this.target);
        if ((this.time -= dt) < 0.8) this.turnBy(this.target, dt);
        if (this.time < 0) {
          const d = Math.hypot(this.target.x - this.p.x, this.target.z - this.p.z);
          if (d > 1.6 && Math.random() < 0.8) {
            const r = this.p.clone().sub(this.target).setY(0).normalize().multiplyScalar(1.0);
            this.walk(
              this.target
                .clone()
                .setY(0)
                .add(r)
                .clamp(V(-4.1, 0, -3), V(4.1, 0, 3.3)),
              0.85,
            );
            this.st = 'checkOut';
            this.time = 9;
          } else this.goOn();
        }
        break;
      case 'checkOut':
        m.pose = 'sneaking';
        m.gaze.copy(this.target);
        this.time -= dt;
        if (this.run(dt) || this.time < 0) {
          this.gone = [];
          this.turnBy(this.target, dt);
          if (!this.afterT) this.afterT = 2.2;
          if ((this.afterT -= dt) <= 0) {
            this.afterT = 0;
            if (Math.random() < 0.7) this.tell('calm');
            this.restless = Math.max(0, this.restless - 2);
            this.goOn();
          }
        }
        break;
      case 'scare':
        m.pose = this.fear > 62 && this.time < 0.7 ? 'crouching' : 'scare';
        m.gaze.copy(this.target);
        {
          const r = this.p.clone().sub(this.target).setY(0);
          if (r.lengthSq() < 0.01) r.set(0, 0, 1);
          r.normalize();
          const v = Math.max(0, this.time - 0.55) * 1.5 * dt;
          m.p.x = clamp(m.p.x + r.x * v, -4.2, 4.1);
          m.p.z = clamp(m.p.z + r.z * v, -3.1, 3.4);
        }
        this.turnBy(this.target, dt, 9);
        if ((this.time -= dt) < 0) {
          m.open = 0.4;
          if (this.fear > 62 && !this.crouched) {
            this.crouched = 1;
            this.st = 'crouching';
            this.time = 2.4;
          } else this.goOn();
        }
        break;
      case 'crouching':
        m.pose = 'crouching';
        m.v = 0;
        m.gaze.set(this.p.x + Math.sin(W.t * 6), 0.9, this.p.z + 1.5);
        if ((this.time -= dt) < 0) {
          this.crouched = 0;
          this.tell('tense');
          this.goOn();
        }
        break;
      case 'rage': {
        m.pose = 'rage';
        m.v = damp(m.v, 0, 9, dt);
        const h = S.nextHand(this.p),
          z = h || V(Math.sin(W.t * 2) * 4, 1.3, 2);
        m.gaze.x = damp(m.gaze.x, z.x, 3, dt);
        m.gaze.y = damp(m.gaze.y, z.y, 3, dt);
        m.gaze.z = damp(m.gaze.z, z.z, 3, dt);
        this.turnBy(m.gaze, dt, 5);
        if ((this.time -= dt) < 0) this.goOn();
        break;
      }
      case 'leave':
        m.pose = 'walking';
        m.gaze.set(3.25, 1.2, -6);
        if (this.run(dt)) {
          if (this.part) {
            this.st = 'vanished';
            this.loot = true;
            m.pointing(false);
            return;
          }
          this.part = 1;
          this.gone = [V(3.25, 0, -5.9)];
        }
        break;
      case 'escapeRun':
        m.pose = 'escapeRun';
        {
          const z = this.gone[0] || this.p;
          m.gaze.set(z.x, 1.4, z.z);
        }
        if (this.part === 0 && Math.hypot(3.25 - this.p.x, -3.4 - this.p.z) < 1.5) {
          this.part = 1;
          if (W.doorW > 0.05) W.doorTarget = 0;
          W.doorV = -4;
          this.time = 0.8;
          this.gone = [];
          S.sound.playing('scare1', this.p, 0.4);
        }
        if (this.part === 1) {
          m.v = damp(m.v, 0, 12, dt);
          m.gaze.set(3.25, 1.2, -4);
          this.turnBy(m.gaze, dt);
          if ((this.time -= dt) < 0) {
            this.part = 2;
            const x = this.who === 'k' ? -1.7 : 1.5;
            this.walk(V(x * 0.4 + 0.9, 0, 3.6), 3.6);
            this.gone.push(V(x, 0, 9.4));
            this.tell('flee', true);
          }
        } else if (this.run(dt) && this.part === 2) {
          this.st = 'vanished';
          m.pointing(false);
          return;
        }
        break;
    }
    const j = performance.now();
    m.mouthA = damp(
      m.mouthA,
      (this.st === 'scare' && this.time > 0.4) || this.st === 'escapeRun'
        ? 0.9
        : j < (this.speechUntil || 0)
          ? 0.15 + 0.55 * Math.abs(Math.sin(W.t * 13) * Math.sin(W.t * 7.7 + 1))
          : 0,
      18,
      dt,
    );
    m.animateFrame(dt);
    this.peeking(dt);
  }
  // What do they see right now? The doll sits differently than before, the portrait stares, something floats.
  peeking(dt) {
    if (this.st === 'goesIn' || this.st === 'escapeRun') return;
    const W = this.W,
      S = this.S,
      pu = W.puppet.getWorldPosition(V()).add(V(0, 0.4, 0)),
      bi = W.picture.position;
    if (this.sees(pu, 5.5, 0.75)) {
      const r = W.dollHead.rotation.y;
      if (this.dollBefore !== undefined && Math.abs(r - this.dollBefore) > 0.4 && this.pause <= 0) {
        this.scare(S.dollLives ? 17 : 13, 'puppet', pu, S.lastDoll);
        this.dollBefore = r;
      } else if (this.dollBefore === undefined) this.dollBefore = r;
    }
    if (S.paintingLives > 0.25 && this.pause <= 0 && this.sees(bi, 5, 0.8)) {
      S.paintingLives = 0;
      this.scare(15, 'picture', bi, S.lastDoll);
    }
    for (const P of W.props) {
      if (P.gone) continue;
      const v = P.b.linvel(),
        g = Math.hypot(v.x, v.y, v.z),
        t = P.g.position;
      const d = Math.hypot(t.x - this.p.x, t.z - this.p.z);
      if (g < 0.5) continue;
      if (d < 0.55 && g > 2.4 && t.y < 1.9 && this.pause <= 0 && !(this.m.v > 1 && !P.holder.length && g < 3)) {
        this.scare(13 + Math.min(8, P.kg * 0.4), 'hit', t, P.lastHolder);
        continue;
      }
      if (P.holder.length && this.pause <= 0 && this.sees(t, 5.5, 0.8))
        this.scare(8 + Math.min(9, g * 1.6) + (P.heavy ? 5 : 0), 'movable', t, P.lastHolder);
    }
  }
  goOn() {
    this.afterT = 0;
    const n = this.plan[0];
    this.target0 = n || 'safe';
    if (
      this.target0 === 'safe' &&
      this.S.people.some((o) => o !== this && o.here && o.st !== 'escapeRun' && o.target0 === 'safe')
    ) {
      this.target0 = this.plan[0] = Math.random() < 0.5 ? 'fireplace' : 'windowPane';
    }
    this.spotAt = VENUES[this.target0];
    this.st = 'walk';
    this.walk(this.spotAt[0], 0.95 + this.fear / 160);
  }
}
