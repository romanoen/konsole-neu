// Puts the body together from the finished meshes and dresses it.
import { DATA, PARTS } from './mesh-data.js';
import { MEDIUM_INDICES, MEDIUM_PARTS } from './medium-mesh.js';
import { ID } from './material.js';
import { B, BRAID, BUILD, ELB, HEAD_AT, HIP, KNEE, SH, V, WRI, clamp, smooth } from './skeleton.js';

/* ---------- Assemble the body from finished parts ----------
   The parts are modelled with tools/figures/build-meshes.mjs. Here each one gets its bone weights, color and kind of surface. */
let mediumRaw;
const mediumIndices = () =>
  (mediumRaw ||= new Uint16Array(Uint8Array.from(atob(MEDIUM_INDICES), (c) => c.charCodeAt(0)).buffer));
let rawData;
const fileOf = () => (rawData ||= Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0)).buffer);
class Body {
  constructor(coarse) {
    this.coarse = coarse ? '~' : '';
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.form = [];
    this.kind = [];
    this.si = [];
    this.sw = [];
    this.idx = [];
    this.idx2 = [];
  } // idx2: the same points with fewer triangles, see the medium mesh
  point(p, n, c, f, id, occlusion, w) {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.col.push(c.r, c.g, c.b);
    this.form.push(f.x, f.y, f.z);
    this.kind.push(id, occlusion);
    const e = Object.entries(w)
        .filter((x) => x[1] > 0.001)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4),
      sum = e.reduce((s, x) => s + x[1], 0);
    for (let i = 0; i < 4; i++) {
      this.si.push(e[i] ? B[e[i][0]] : 0);
      this.sw.push(e[i] ? e[i][1] / sum : 0);
    }
  }
  // Finished part. side -1 mirrors to the left, x moves sideways, measure scales around a point.
  part(name, id, tint, weight, { side = 1, x = 0, measure = 1, around = [0, 0, 0] } = {}) {
    const [venue, n, corners] = PARTS[name + this.coarse],
      b = fileOf(),
      serve = (v) => v + ((4 - (v % 4)) % 4),
      o1 = serve(venue + n * 6),
      o2 = serve(o1 + n * 3),
      o3 = serve(o2 + n),
      P = new Int16Array(b, venue, n * 3),
      N = new Int8Array(b, o1, n * 3),
      A = new Uint8Array(b, o2, n),
      J = new Uint16Array(b, o3, corners);
    const base = this.pos.length / 3,
      c = new THREE.Color(tint ?? 0xffffff),
      p = V(),
      m = V(),
      f = V();
    for (let i = 0; i < n; i++) {
      f.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).divideScalar(15000);
      m.set(N[i * 3] * side, N[i * 3 + 1], N[i * 3 + 2]).normalize();
      p.set(
        ((f.x - around[0]) * measure + around[0] + x) * side,
        (f.y - around[1]) * measure + around[1],
        (f.z - around[2]) * measure + around[2],
      );
      this.point(p, m, c, f, id, A[i] / 255, typeof weight === 'function' ? weight(p) : { [weight]: 1 });
    }
    for (let i = 0; i < corners; i += 3)
      this.idx.push(J[i] + base, J[i + (side < 0 ? 2 : 1)] + base, J[i + (side < 0 ? 1 : 2)] + base);
    const [startAt, count] = this.coarse ? [0, 0] : MEDIUM_PARTS[name],
      M = count && mediumIndices();
    for (let i = startAt; i < startAt + count; i += 3)
      this.idx2.push(M[i] + base, M[i + (side < 0 ? 2 : 1)] + base, M[i + (side < 0 ? 1 : 2)] + base);
  }
  geo(g, c, w, m, id = ID.frameHit) {
    // take over a finished three.js shape
    const p = g.attributes.position,
      n = g.attributes.normal,
      base = this.pos.length / 3,
      n3 = new THREE.Matrix3().getNormalMatrix(m),
      col = new THREE.Color(c);
    for (let i = 0; i < p.count; i++) {
      const v = V().fromBufferAttribute(p, i).applyMatrix4(m);
      this.point(v, V().fromBufferAttribute(n, i).applyMatrix3(n3).normalize(), col, v, id, 1, { [w]: 1 });
    }
    for (let i = 0; i < g.index.count; i++) {
      this.idx.push(g.index.getX(i) + base);
      this.idx2.push(g.index.getX(i) + base);
    }
  }
  finished() {
    const g = new THREE.BufferGeometry(),
      f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    f('position', this.pos, 3);
    f('normal', this.nor, 3);
    f('color', this.col, 3);
    f('form', this.form, 3);
    f('kind', this.kind, 2);
    f('skinWeight', this.sw, 4);
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.si, 4));
    g.setIndex(this.idx);
    if (!this.coarse) {
      const m = (g.mediumHit = new THREE.BufferGeometry());
      for (const n in g.attributes) m.setAttribute(n, g.attributes[n]);
      m.setIndex(this.idx2);
    }
    return g;
  }
}
export const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(
    V(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    V(sx, sy, sz),
  );
export const HC = V(0, 1.74, 0.012); // middle of the head

// coarse: few corners, without racket if o.without
export function buildBody(o, coarse = false) {
  const b = new Body(coarse),
    st = o.build,
    M = BUILD[st],
    S = o.skin,
    dark = 0x161a24;
  const two = (a, c, y0, y1, y) => {
    const k = smooth(y0, y1, y);
    return { [a]: 1 - k, [c]: k };
  };
  for (const side of [-1, 1]) {
    const s = side < 0 ? 'L' : 'R',
      on = { side: side };
    const leg = (v) =>
      v.y > HIP - 0.12
        ? { pelvis: smooth(HIP - 0.12, HIP + 0.03, v.y) * 0.9, ['thigh' + s]: 1 }
        : two('shin' + s, 'thigh' + s, KNEE - 0.085, KNEE + 0.085, v.y);
    const arm = (v) =>
      v.y > SH - 0.06
        ? { chest: smooth(SH - 0.05, SH + 0.07, v.y) * 0.9, ['up' + s]: 1 }
        : two('fore' + s, 'up' + s, ELB - 0.055, ELB + 0.055, v.y);
    b.part('leg-' + st, ID.skinTone, S, leg, on);
    b.part('sock-' + st, ID.sock, 0xffffff, 'shin' + s, on);
    const shoe = { side: side, x: M.hx - 0.1, measure: M.footPart, around: [0.1, 0, 0] };
    b.part('shoeOf', ID.shoeOf, o.shoe, 'foot' + s, shoe);
    b.part('sole', ID.sole, 0xffffff, 'foot' + s, shoe);
    b.part('arm-' + st, ID.skinTone, S, arm, on);
    b.part('sleeve-' + st, ID.sleeve, o.shirt, arm, on);
    b.part('band-' + st, ID.fabric, o.ribbon, 'fore' + s, on);
    if (st !== 'tender') b.part('trouser-' + st, ID.pants, o.bottom, leg, on);
  }
  const torso = (v) => two('pelvis', 'chest', 1.0, 1.2, v.y);
  b.part('jersey-' + st, ID.jersey, o.shirt, torso);
  b.part('collar-' + st, ID.collar, o.twoUp, 'chest');
  if (st === 'tender')
    b.part('shorty', ID.fabric, o.bottom, (v) => ({
      pelvis: smooth(HIP - 0.14, HIP + 0.03, v.y) * 0.9,
      [v.x < 0 ? 'thighL' : 'thighR']: 1,
    }));
  if (st === 'tender')
    b.part('rock', ID.rock, o.bottom, (v) => {
      const k = 1 - smooth(0.74, 0.95, v.y),
        q = clamp(v.x / 0.12, -1, 1);
      return { pelvis: 1 - 0.72 * k, thighL: 0.72 * k * (0.5 - q * 0.5), thighR: 0.72 * k * (0.5 + q * 0.5) };
    });
  else b.part('hips-' + st, ID.pants, o.bottom, 'pelvis');
  b.part(st === 'giant' ? 'neck-giant' : 'throat', ID.skinTone, S, (v) => two('chest', 'head', 1.45, 1.57, v.y));
  b.part(o.angular ? 'head-angular' : 'head-soft', ID.head, S, 'head');
  // Hair and whatever sits on the head
  const x = o.extra,
    f = x === 'hat' && o.hairstyle !== 7 ? 'shallow' : o.hairstyle; // under the hat everything lies flat
  if (f !== 7)
    b.part(
      'hair-' + f,
      ID.hairColor,
      o.hair,
      f === 2 || f === 3
        ? (v) => {
            const k = 0.65 * smooth(1.6, 1.46, v.y);
            return { head: 1 - k, chest: k };
          }
        : 'head',
    );
  if (o.hairstyle === 8) {
    const y = BRAID.y;
    b.part('braid', ID.hairColor, o.hair, (v) =>
      v.y > y - 0.1
        ? { t1: 1, t2: smooth(y - 0.05, y - 0.13, v.y) }
        : {
            t2: smooth(y - 0.27, y - 0.17, v.y),
            t3: smooth(y - 0.17, y - 0.29, v.y),
            t1: smooth(y - 0.17, y - 0.05, v.y),
          },
    );
    b.part('hairTie', ID.fabric, o.accent, 'head');
  }
  if (x === 'headband') b.part('headband-' + o.hairstyle, ID.fabric, o.head, 'head');
  if (x === 'hat') b.part('hat', ID.fabric, o.head, 'head');
  if (x === 'visor') b.part('visor', ID.fabric, o.head, 'head');
  if (x === 'crownHat') b.part('crownHat', ID.gold, 0xffc93a, 'head');
  if (x === 'spectacles') b.part('spectacles', ID.plasticMat, dark, 'head');
  if (x === 'sunglasses') {
    b.part('lenses', ID.glass, 0x10131c, 'head');
    b.part('temples', ID.plasticMat, dark, 'head');
  }
  if (o.sportGlasses) {
    b.part('sportGlasses', ID.glass, 0x10131c, 'head');
    b.part('sportTemples', ID.plasticMat, 0xf4f7fc, 'head');
  }
  if (x === 'headphones') {
    b.part('headphoneBand', ID.plasticMat, dark, 'head');
    b.part('headphones', ID.plasticMat, o.accent, 'head');
  }
  if (o.beard) b.part('beard', ID.hairColor, o.hair, 'head');
  // Hands: left open, right as a fist around the grip
  b.part('hand', ID.skinTone, S, 'handL', { x: 0.2 - M.sx, measure: M.hand, around: [-0.2, WRI, 0] });
  if (o.without) {
    b.part('hand', ID.skinTone, S, 'racket', { side: -1, x: 0.2 - M.sx, measure: M.hand, around: [-0.2, WRI, 0] });
    return b.finished();
  }
  b.part('fist', ID.skinTone, S, 'racket', { measure: M.hand });
  // Racket: frame in two colors, throat, grip tape
  const k1 = coarse ? 5 : 10,
    k2 = coarse ? 18 : 46,
    oval = at(0, HEAD_AT, 0, 0, 0, 0, 1, 1.24, 1.25);
  b.geo(new THREE.TorusGeometry(0.15, 0.0135, k1, k2), o.racket, 'racket', oval);
  if (!coarse) b.geo(new THREE.TorusGeometry(0.1395, 0.0065, 6, 46), dark, 'racket', oval);
  if (!coarse)
    for (const k of [0.55, 2.0])
      b.geo(
        new THREE.TorusGeometry(0.15, 0.0146, 10, 10, 0.6),
        0xffffff,
        'racket',
        at(0, HEAD_AT, 0, 0, 0, k, 1, 1.24, 1.25),
      );
  b.geo(new THREE.CylinderGeometry(0.0175, 0.0195, 0.23, 14), o.grip, 'racket', at(0, 0.03, 0), ID.grasp);
  b.geo(new THREE.CylinderGeometry(0.0235, 0.0235, 0.016, 14), dark, 'racket', at(0, -0.09, 0));
  b.geo(new THREE.CylinderGeometry(0.0125, 0.0155, 0.12, 12), dark, 'racket', at(0, 0.19, 0));
  for (const k of [-1, 1])
    b.geo(
      new THREE.CylinderGeometry(0.0108, 0.0128, 0.215, 10),
      o.racket,
      'racket',
      at(k * 0.041, 0.335, 0, 0, 0, -k * 0.38),
    );
  return b.finished();
}
