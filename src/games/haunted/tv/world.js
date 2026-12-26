// Room, furniture, light and physics. Unit: meters. x left/right, y up, z towards the audience.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import RAPIER from '@vendor/rapier';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
let seed = 11;
export const rnd = (a = 1, b) => {
  seed = (seed * 16807) % 2147483647;
  const r = (seed & 0xfffffff) / 0x10000000;
  return b === undefined ? r * a : a + r * (b - a);
};

/* ================= Textures (painted, no files) ================= */
function paint(w, h, f, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function spotMarks(g, w, h, n, tint, r0, r1, a) {
  for (let i = 0; i < n; i++) {
    const x = rnd(w),
      y = rnd(h),
      r = rnd(r0, r1),
      q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, `rgba(${tint},${a * rnd(0.4, 1)})`);
    q.addColorStop(1, `rgba(${tint},0)`);
    g.fillStyle = q;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
function wallpaper(bump) {
  return paint(
    1024,
    1024,
    (g, w, h) => {
      g.fillStyle = bump ? '#808080' : '#33524c';
      g.fillRect(0, 0, w, h);
      const motif = (x, y, s) => {
        g.save();
        g.translate(x, y);
        g.scale(s, s);
        g.fillStyle = g.strokeStyle = bump ? '#b4b4b4' : '#4d736a';
        g.lineWidth = 3.4;
        for (const m of [1, -1]) {
          g.save();
          g.scale(m, 1);
          g.beginPath();
          g.moveTo(0, -58);
          g.bezierCurveTo(30, -40, 34, -8, 0, 12);
          g.bezierCurveTo(14, -10, 12, -32, 0, -58);
          g.fill();
          g.beginPath();
          g.moveTo(0, 14);
          g.bezierCurveTo(36, 6, 56, -20, 40, -34);
          g.bezierCurveTo(30, -42, 20, -28, 30, -22);
          g.stroke();
          g.beginPath();
          g.moveTo(0, 60);
          g.bezierCurveTo(34, 44, 42, 22, 22, 16);
          g.bezierCurveTo(10, 14, 10, 28, 20, 28);
          g.stroke();
          g.beginPath();
          g.ellipse(30, 52, 5, 11, 0.7, 0, 7);
          g.fill();
          g.restore();
        }
        g.beginPath();
        g.arc(0, 30, 5, 0, 7);
        g.fill();
        g.restore();
      };
      for (let r = 0; r < 5; r++)
        for (let c = 0; c < 5; c++)
          (motif((c + (r % 2 ? 0.5 : 0)) * 256 - 0, r * 256, 1.35),
            motif((c + (r % 2 ? 0 : 0.5)) * 256, r * 256 + 128, 0.62));
      if (!bump) {
        spotMarks(g, w, h, 34, '10,16,14', 60, 300, 0.5);
        spotMarks(g, w, h, 14, '96,82,48', 40, 170, 0.28);
        for (let i = 0; i < 40; i++) {
          const x = rnd(w),
            l = rnd(120, 600),
            y = rnd(h * 0.5),
            q = g.createLinearGradient(0, y, 0, y + l);
          q.addColorStop(0, 'rgba(10,14,12,.0)');
          q.addColorStop(0.3, 'rgba(10,14,12,.3)');
          q.addColorStop(1, 'rgba(10,14,12,0)');
          g.fillStyle = q;
          g.fillRect(x, y, rnd(3, 16), l);
        }
      }
    },
    !bump,
  );
}
function wood(basis, bump, boards = 0) {
  return paint(
    1024,
    1024,
    (g, w, h) => {
      g.fillStyle = bump ? '#999' : basis;
      g.fillRect(0, 0, w, h);
      const n = boards || 1,
        b = w / n;
      for (let d = 0; d < n; d++) {
        const x0 = d * b,
          sound = rnd(-0.16, 0.12);
        g.fillStyle = bump
          ? `rgba(0,0,0,${rnd(0.1)})`
          : sound < 0
            ? `rgba(0,0,0,${-sound * 2})`
            : `rgba(255,190,120,${sound})`;
        g.fillRect(x0, 0, b, h);
        for (let i = 0; i < 150 / Math.sqrt(n); i++) {
          const x = x0 + rnd(b),
            a = rnd(4),
            f = rnd(1, 3);
          g.strokeStyle = `rgba(${bump ? '0,0,0' : '14,7,3'},${rnd(0.03, 0.22)})`;
          g.lineWidth = rnd(0.5, 2.4);
          g.beginPath();
          for (let y = 0; y <= h; y += 64)
            g.lineTo(clamp(x + Math.sin((y / h) * Math.PI * 2 * Math.round(f) + a) * 5, x0, x0 + b), y);
          g.stroke();
        }
        if (boards) {
          g.fillStyle = bump ? '#000' : 'rgba(4,2,1,.92)';
          g.fillRect(x0, 0, 4, h);
          const y = rnd(h);
          g.fillRect(x0, y, b, 4);
          g.beginPath();
          g.arc(x0 + 14, y + 14, 3, 0, 7);
          g.arc(x0 + b - 12, y + 14, 3, 0, 7);
          g.fill();
        }
      }
      if (boards && !bump) {
        spotMarks(g, w, h, 26, '5,4,3', 60, 260, 0.5);
        spotMarks(g, w, h, 10, '150,140,120', 40, 140, 0.09);
      }
    },
    !bump,
  );
}
const carpet = () =>
  paint(1024, 700, (g, w, h) => {
    g.fillStyle = '#3d1216';
    g.fillRect(0, 0, w, h);
    const r = (i, c, l) => {
      g.strokeStyle = c;
      g.lineWidth = l;
      g.strokeRect(i, i, w - 2 * i, h - 2 * i);
    };
    r(16, '#8a6a3a', 6);
    r(58, '#17202b', 56);
    r(94, '#8a6a3a', 5);
    for (let i = 0; i < 40; i++) {
      for (const y of [58, h - 58]) {
        g.fillStyle = '#93713f';
        g.beginPath();
        g.ellipse(46 + i * 24, y, 6, 13, i % 2 ? 0.6 : -0.6, 0, 7);
        g.fill();
      }
    }
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 5; j++) {
        g.save();
        g.translate(150 + i * 90.5, 150 + j * 100);
        g.rotate(0.785);
        g.fillStyle = (i + j) % 2 ? '#5d2024' : '#1f2b38';
        g.fillRect(-24, -24, 48, 48);
        g.strokeStyle = '#8a6a3a';
        g.lineWidth = 3;
        g.strokeRect(-15, -15, 30, 30);
        g.restore();
      }
    spotMarks(g, w, h, 30, '8,5,5', 30, 170, 0.5);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${rnd() > 0.5 ? '255,220,180' : '0,0,0'},.05)`;
      g.fillRect(rnd(w), rnd(h), 2, 5);
    }
  });
const portrait = () =>
  paint(512, 640, (g, w, h) => {
    let q = g.createRadialGradient(256, 250, 40, 256, 300, 430);
    q.addColorStop(0, '#4a3b26');
    q.addColorStop(1, '#0b0806');
    g.fillStyle = q;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0c0b0d';
    g.beginPath();
    g.moveTo(40, 640);
    g.bezierCurveTo(60, 470, 170, 450, 200, 420);
    g.lineTo(312, 420);
    g.bezierCurveTo(345, 450, 455, 470, 472, 640);
    g.fill();
    g.fillStyle = '#b9b29c';
    g.beginPath();
    g.moveTo(204, 424);
    g.lineTo(256, 520);
    g.lineTo(308, 424);
    g.fill();
    g.fillStyle = '#120d0d';
    g.beginPath();
    g.moveTo(256, 470);
    g.lineTo(226, 452);
    g.lineTo(230, 488);
    g.lineTo(256, 474);
    g.lineTo(282, 488);
    g.lineTo(286, 452);
    g.fill();
    q = g.createLinearGradient(170, 0, 345, 0);
    q.addColorStop(0, '#5f523d');
    q.addColorStop(0.45, '#b7a685');
    q.addColorStop(1, '#3a3022');
    g.fillStyle = q;
    g.beginPath();
    g.moveTo(256, 112);
    g.bezierCurveTo(338, 112, 344, 210, 336, 280);
    g.bezierCurveTo(330, 350, 292, 424, 256, 426);
    g.bezierCurveTo(220, 424, 182, 350, 176, 280);
    g.bezierCurveTo(168, 210, 174, 112, 256, 112);
    g.fill();
    g.fillStyle = 'rgba(30,20,12,.62)';
    for (const x of [216, 296]) {
      g.beginPath();
      g.ellipse(x, 244, 29, 23, 0, 0, 7);
      g.fill();
    }
    g.fillStyle = 'rgba(40,26,16,.45)';
    g.beginPath();
    g.ellipse(200, 318, 15, 40, 0.25, 0, 7);
    g.ellipse(312, 318, 15, 40, -0.25, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(45,30,18,.45)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(262, 236);
    g.quadraticCurveTo(276, 300, 270, 312);
    g.quadraticCurveTo(256, 322, 242, 312);
    g.stroke();
    g.strokeStyle = '#2b1511';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(214, 366);
    g.quadraticCurveTo(236, 372, 256, 368);
    g.quadraticCurveTo(278, 372, 300, 360);
    g.stroke();
    g.strokeStyle = '#17110c';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(190, 216);
    g.quadraticCurveTo(216, 202, 240, 220);
    g.moveTo(272, 220);
    g.quadraticCurveTo(298, 202, 324, 216);
    g.stroke();
    g.fillStyle = '#15100c';
    g.beginPath();
    g.moveTo(170, 250);
    g.bezierCurveTo(150, 90, 230, 78, 262, 84);
    g.bezierCurveTo(350, 80, 360, 170, 342, 250);
    g.bezierCurveTo(338, 180, 316, 148, 256, 146);
    g.bezierCurveTo(200, 148, 180, 180, 170, 250);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 1;
    for (let i = 0; i < 130; i++) {
      let x = rnd(w),
        y = rnd(h);
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) g.lineTo((x += rnd(-18, 18)), (y += rnd(-18, 18)));
      g.stroke();
    }
  });
const landscape = (s) =>
  paint(256, 200, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h);
    q.addColorStop(0, '#2c3540');
    q.addColorStop(0.6, '#77705a');
    q.addColorStop(1, '#1c1a12');
    g.fillStyle = q;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#12130e';
    for (let i = 0; i < 16; i++) {
      const x = rnd(w),
        hh = rnd(30, 90);
      g.fillRect(x, 150 - hh, 3, hh);
      g.beginPath();
      g.ellipse(x, 150 - hh, rnd(8, 18), rnd(14, 28), 0, 0, 7);
      g.fill();
    }
    g.fillRect(0, 145, w, 60);
  });
const lightCone = () =>
  paint(256, 256, (g, w) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, w);
    const q = g.createRadialGradient(128, 128, 0, 128, 128, 126);
    [
      [0, 255],
      [0.16, 235],
      [0.3, 170],
      [0.42, 205],
      [0.5, 120],
      [0.74, 70],
      [0.8, 92],
      [0.92, 26],
      [1, 0],
    ].forEach(([a, b]) => q.addColorStop(a, `rgb(${b},${(b * 0.96) | 0},${(b * 0.84) | 0})`));
    g.fillStyle = q;
    g.fillRect(0, 0, w, w);
  });
export const sheen = paint(128, 128, (g) => {
  const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  q.addColorStop(0, 'rgba(255,255,255,1)');
  q.addColorStop(0.25, 'rgba(255,255,255,.42)');
  q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q;
  g.fillRect(0, 0, 128, 128);
});

/* Merge meshes with the same material. Everything with userData.dyn stays movable and becomes a root of its own. */
export function mergeParts(root, deep = true) {
  const pot = new Map(),
    rootsOf = [],
    inv = new THREE.Matrix4();
  root.updateMatrixWorld(true);
  inv.copy(root.matrixWorld).invert();
  const walk = (o) => {
    for (const c of [...o.children]) {
      if (c.userData.dyn || c.isLight || c.isPoints || c.isSprite || c.isInstancedMesh) {
        if (c.userData.dyn && !c.isMesh) rootsOf.push(c);
        continue;
      }
      if (c.isMesh && c.material.isMeshStandardMaterial && c.frustumCulled && !c.children.length) {
        const k = c.material.uuid + c.castShadow;
        if (!pot.has(k)) pot.set(k, { m: c.material, s: c.castShadow, l: [] });
        pot.get(k).l.push(c);
      } else if (deep || !c.isGroup) walk(c);
      else rootsOf.push(c);
    }
  };
  walk(root);
  for (const { m, s, l } of pot.values()) {
    if (l.length < 2) continue;
    const g = mergeGeometries(
      l.map((c) => {
        let q = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n);
        q.clearGroups();
        return q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, c.matrixWorld));
      }),
    );
    if (!g) continue;
    const n = new THREE.Mesh(g, m);
    n.castShadow = s;
    n.receiveShadow = true;
    for (const c of l) c.parent.remove(c);
    root.add(n);
  }
  for (const c of rootsOf) mergeParts(c, deep);
}

/* ================= World ================= */
export async function buildWorld(scene) {
  const timer = window.HAUNTED_CLOCK || (() => {});
  await RAPIER.init();
  timer('physics');
  const phys = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  phys.timestep = 1 / 60;
  const W = {
    scene,
    phys,
    RAPIER,
    props: [],
    lightsOf: [],
    obstacles: [],
    coneTexture: lightCone(),
    t: 0,
    flash: 0,
    flashT: 12,
    event: () => {},
    sound: () => {},
  };
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.75, metalness: 0 }, o));
  const hN = wood('#4a2c1a', false),
    hB = wood('', true),
    hD = wood('#2c1a11', false);
  timer('wood');
  const M = (W.M = {
    wood: std({ map: hN, bumpMap: hB, bumpScale: 0.6, roughness: 0.5 }),
    darkness: std({ map: hD, bumpMap: hB, bumpScale: 0.6, roughness: 0.42 }),
    brass: std({ color: 0xa07a3c, metalness: 0.85, roughness: 0.34 }),
    iron: std({ color: 0x24262a, metalness: 0.7, roughness: 0.5 }),
    velvet: std({ color: 0x5c1720, roughness: 0.95 }),
    velvetDark: std({ color: 0x3d0f16, roughness: 0.95 }),
    wax: std({ color: 0xd8ccac, roughness: 0.55, emissive: 0x3a1c08, emissiveIntensity: 0.7 }),
    porcelain: std({ color: 0xcfd6d2, roughness: 0.18 }),
    blue: std({ color: 0x24435c, roughness: 0.22 }),
    paper: std({ color: 0xb8a988 }),
    stone: std({ color: 0x4b4744, roughness: 0.9 }),
    blackout: std({ color: 0x060606, roughness: 1 }),
    parasol: std({
      color: 0xb98a56,
      roughness: 0.9,
      side: THREE.DoubleSide,
      emissive: 0xff9a45,
      emissiveIntensity: 0.9,
    }),
    steel: std({ color: 0x4a5258, metalness: 0.8, roughness: 0.38 }),
  });
  const mesh = (geo, mat, x = 0, y = 0, z = 0, p) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    if (p) p.add(m);
    return m;
  };
  const box = (p, mat, w, h, d, x, y, z, r = 0.012) =>
    mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat, x, y, z, p);
  const cyl = (p, mat, a, b, h, x, y, z, s = 20) => mesh(new THREE.CylinderGeometry(a, b, h, s), mat, x, y, z, p);
  const turn = (p, mat, pts, x = 0, y = 0, z = 0, s = 28) =>
    mesh(
      new THREE.LatheGeometry(
        pts.map((a) => new THREE.Vector2(a[0], a[1])),
        s,
      ),
      mat,
      x,
      y,
      z,
      p,
    );
  Object.assign(W, { mesh, box, cyl, turnBy: turn, std });

  /* ---- Shell of the room ---- */
  const tp = wallpaper(false),
    tb = wallpaper(true);
  tp.repeat.set(0.62, 0.62);
  tb.repeat.set(0.62, 0.62);
  const wallMat = std({ map: tp, bumpMap: tb, bumpScale: 1.2, roughness: 0.88 });
  const form = new THREE.Shape(
    [
      [-5, 0],
      [2.7, 0],
      [2.7, 2.3],
      [3.8, 2.3],
      [3.8, 0],
      [5, 0],
      [5, 3.5],
      [-5, 3.5],
    ].map((a) => new THREE.Vector2(...a)),
  );
  form.holes.push(
    new THREE.Path(
      [
        [-3.9, 0.85],
        [-3.9, 2.95],
        [-2.1, 2.95],
        [-2.1, 0.85],
      ].map((a) => new THREE.Vector2(...a)),
    ),
  );
  mesh(new THREE.ExtrudeGeometry(form, { depth: 0.28, bevelEnabled: false }), wallMat, 0, 0, -4.28, scene);
  const sideGeo = new THREE.PlaneGeometry(8.5, 3.5);
  {
    const u = sideGeo.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 8.5, u.getY(i) * 3.5);
  }
  const wl = mesh(sideGeo, wallMat, -5, 1.75, 0.25, scene);
  wl.rotation.y = Math.PI / 2;
  const wr = mesh(sideGeo, wallMat, 5, 1.75, 0.25, scene);
  wr.rotation.y = -Math.PI / 2;
  const dT = wood('#3b2417', false, 8),
    dB = wood('', true, 8);
  for (const t of [dT, dB]) {
    t.repeat.set(2.5, 2.2);
  }
  const floor = mesh(
    new THREE.PlaneGeometry(10, 9),
    std({ map: dT, bumpMap: dB, bumpScale: 1.5, roughness: 0.46 }),
    0,
    0,
    0.5,
    scene,
  );
  floor.rotation.x = -Math.PI / 2;
  const cover = mesh(new THREE.PlaneGeometry(10, 8.5), std({ color: 0x1b1a18, roughness: 1 }), 0, 3.5, 0.25, scene);
  cover.rotation.x = Math.PI / 2;
  for (const x of [-3.2, 0, 3.2]) box(scene, M.darkness, 0.2, 0.2, 8.5, x, 3.42, 0.25);
  // wood panelling
  const bar = (x0, x1, z, ry) => {
    const l = x1 - x0,
      g = new THREE.Group();
    box(g, M.darkness, l, 0.8, 0.04, 0, 0.4, 0);
    box(g, M.wood, l, 0.07, 0.08, 0, 0.82, 0.02);
    box(g, M.wood, l, 0.14, 0.07, 0, 0.07, 0.015);
    for (let x = -l / 2 + 0.32; x < l / 2 - 0.2; x += 0.62) box(g, M.wood, 0.46, 0.46, 0.03, x, 0.46, 0.02, 0.02);
    g.rotation.y = ry;
    g.position.set(...(ry ? [z, 0, (x0 + x1) / 2] : [(x0 + x1) / 2, 0, z]));
    scene.add(g);
  };
  bar(-5, -1.05, -3.98, 0);
  bar(1.05, 2.58, -3.98, 0);
  bar(3.92, 5, -3.98, 0);
  bar(-4, 4.2, -4.98, Math.PI / 2);
  bar(-4, 4.2, 4.98, -Math.PI / 2);
  box(scene, M.darkness, 10, 0.14, 0.1, 0, 3.4, -3.95);
  const wall = (x, y, z, w, h, d) =>
    phys.createCollider(
      RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
        .setTranslation(x, y, z)
        .setFriction(0.8),
    );
  wall(0, -0.5, 0, 14, 1, 14);
  wall(0, 2, -4.5, 12, 6, 1);
  wall(-5.5, 2, 0, 1, 6, 12);
  wall(5.5, 2, 0, 1, 6, 12);
  wall(0, 4, 0, 12, 1, 12);
  wall(0, 2, 5.1, 12, 6, 1);

  /* ---- Window, night, rain ---- */
  W.night = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, b: { value: 0 }, s: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t,b,s;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 p=u;float r=0.;for(int i=0;i<3;i++){float k=float(i);vec2 q=vec2(u.x*(22.+k*13.),u.y*3.+t*(.5+k*.35)+h(vec2(floor(u.x*(22.+k*13.)),k))*9.);float d=h(floor(q)+k);vec2 f=fract(q);r+=step(.72,d)*smoothstep(.18,0.,abs(f.x-.5))*smoothstep(0.,.9,f.y)*smoothstep(1.,.92,f.y);}
    p.x+=r*.03;float cloud=n(p*vec2(3.,5.)+t*.05)+.5*n(p*9.+t*.08);vec3 c=mix(vec3(.05,.085,.13),vec3(.012,.02,.036),p.y)*(.5+cloud*.6);c+=vec3(.55,.68,.9)*b*(.35+cloud*.55);
    float tree=0.;for(int i=0;i<5;i++){float k=float(i);float x=.08+k*.21+.02*sin(t*.7+k)*p.y;float w=.017*(1.1-p.y);tree=max(tree,step(abs(p.x-x+.05*sin(p.y*9.+k*2.)),w)*step(p.y,.62+.2*h(vec2(k,3.))));tree=max(tree,step(abs(p.x-x-(p.y-.35-k*.03)*(mod(k,2.)*2.-1.)*.5),.006)*step(.35+k*.03,p.y)*step(p.y,.6+k*.03));}
    c*=1.-tree*.93;
    vec2 e=(p-vec2(.62,.40))*vec2(1.8,2.1);float head=smoothstep(.135,.12,length(e*vec2(1.25,.95)-vec2(0.,.27)));float hairColor=smoothstep(.17,.15,abs(e.x)+.05*smoothstep(.0,.5,-e.y))*step(e.y,.3);float torso=max(head,hairColor*step(-1.,e.y));vec3 figure=vec3(.004);float ge=smoothstep(.085,.06,length((e-vec2(0.,.25))*vec2(1.35,.85)));figure+=vec3(.34,.38,.4)*ge*(.15+b);float au=smoothstep(.026,.016,length((vec2(abs(e.x),e.y)-vec2(.03,.27))*vec2(1.,.8)));figure*=1.-au;c=mix(c,figure,torso*s);
    c+=r*vec3(.10,.13,.17)*(.5+b*2.);gl_FragColor=vec4(c,1.);}`,
  });
  mesh(new THREE.PlaneGeometry(2.1, 2.4), W.night, -3, 1.9, -4.27, scene).castShadow = false;
  const frame = new THREE.Group();
  scene.add(frame);
  for (const x of [-3.9, -3.3, -2.7, -2.1])
    box(frame, M.wood, x === -3.9 || x === -2.1 ? 0.12 : 0.05, 2.2, 0.1, x, 1.9, -4.1);
  for (const y of [0.85, 1.55, 2.25, 2.95])
    box(frame, M.wood, 1.9, y === 0.85 || y === 2.95 ? 0.12 : 0.05, 0.1, -3, y, -4.1);
  box(frame, M.wood, 2.2, 0.06, 0.34, -3, 0.82, -3.95);
  const moon = (W.moon = new THREE.SpotLight(0x7fa6d8, 0, 26, 0.42, 0.35, 1.2));
  moon.position.set(-7.6, 6.4, -11.5);
  moon.target.position.set(-1.7, 0, 0.2);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.near = 4;
  moon.shadow.camera.far = 22;
  moon.shadow.bias = -0.0006;
  moon.shadow.radius = 4;
  scene.add(moon, moon.target);
  const beamMat = (W.beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { a: { value: 0.05 }, t: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 u;uniform float a,t;void main(){float k=smoothstep(0.,.3,u.x)*smoothstep(1.,.7,u.x)*pow(u.y,1.4)*(.75+.25*sin(u.x*30.+t*.3)*sin(u.y*7.-t*.2));gl_FragColor=vec4(.42,.6,.92,k*a);}',
  }));
  for (let i = 0; i < 4; i++) {
    const g = new THREE.BufferGeometry(),
      x = -3.75 + i * 0.5,
      dx = 2.1,
      w = 0.42;
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [x, 2.85, -4, x + w, 2.85, -4, x + dx + w * 1.4, 0.02, -0.4 + i * 0.12, x + dx, 0.02, -0.4 + i * 0.12],
        3,
      ),
    );
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    scene.add(new THREE.Mesh(g, beamMat));
  }

  /* ---- Hallway and door ---- */
  const hallwayMat = std({ color: 0x11110f, roughness: 1 }),
    hallway = new THREE.Group();
  scene.add(hallway);
  box(hallway, hallwayMat, 0.1, 2.6, 2.6, 2.6, 1.3, -5.6);
  box(hallway, hallwayMat, 0.1, 2.6, 2.6, 3.9, 1.3, -5.6);
  box(hallway, hallwayMat, 1.4, 2.6, 0.1, 3.25, 1.3, -6.9);
  box(hallway, hallwayMat, 1.4, 0.1, 2.6, 3.25, 2.4, -5.6);
  box(hallway, M.darkness, 1.4, 0.02, 2.8, 3.25, -0.012, -5.5);
  for (const x of [2.63, 3.87]) box(scene, M.wood, 0.14, 2.42, 0.12, x, 1.21, -3.98);
  box(scene, M.wood, 1.4, 0.16, 0.12, 3.25, 2.36, -3.98);
  const door = (W.door = new THREE.Group());
  door.position.set(2.72, 0, -4.02);
  scene.add(door);
  box(door, M.darkness, 1.06, 2.26, 0.07, 0.53, 1.14, 0);
  for (const [y, h] of [
    [0.6, 0.8],
    [1.62, 0.95],
  ])
    for (const x of [0.29, 0.77]) for (const z of [0.035, -0.035]) box(door, M.wood, 0.36, h, 0.02, x, y, z, 0.02);
  mesh(new THREE.SphereGeometry(0.035, 14, 10), M.brass, 0.97, 1.05, 0.08, door);
  mesh(new THREE.SphereGeometry(0.035, 14, 10), M.brass, 0.97, 1.05, -0.08, door);
  W.doorW = 0;
  W.doorTarget = 0;
  W.doorV = 0;

  /* ---- Fireplace ---- */
  const fireplace = new THREE.Group();
  scene.add(fireplace);
  box(fireplace, M.stone, 0.34, 1.25, 0.5, -0.82, 0.625, -3.75, 0.03);
  box(fireplace, M.stone, 0.34, 1.25, 0.5, 0.82, 0.625, -3.75, 0.03);
  box(fireplace, M.stone, 1.98, 0.34, 0.5, 0, 1.1, -3.75, 0.03);
  box(fireplace, M.darkness, 2.3, 0.09, 0.66, 0, 1.315, -3.7, 0.02);
  box(fireplace, M.blackout, 1.3, 0.95, 0.05, 0, 0.47, -3.97);
  box(fireplace, M.stone, 2.1, 0.06, 0.5, 0, 0.03, -3.35, 0.02);
  for (const [x, r, a] of [
    [-0.16, 0.06, 0.2],
    [0.17, 0.055, -0.25],
    [0, 0.05, 0.08],
  ]) {
    const s = cyl(
      fireplace,
      (W.embersMat ||= std({ color: 0x120a07, emissive: 0xff3a0a, emissiveIntensity: 0.9 })),
      r,
      r,
      0.62,
      x * 0.6,
      0.12 + Math.abs(x) * 0.4,
      -3.72,
    );
    s.rotation.z = Math.PI / 2 + a;
  }
  wall(-0.0, 0.65, -3.75, 2.05, 1.32, 0.55);
  // flames as small billboard shaders
  const flamesMat = (n) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, l: { value: 1 }, n: { value: n } },
      vertexShader:
        'varying vec2 u;void main(){u=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);vec2 s=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));p.xy+=position.xy*s;gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying vec2 u;uniform float t,l,n;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 p=u*2.-1.;p.x*=n;float w=(ns(vec2(p.x*2.5,u.y*3.-t*2.6))-.5)*u.y;p.x+=w*.9;float flame=n>1.5?.55+.45*ns(vec2(p.x*2.2+3.,t*1.1)):1.;float y=u.y/max(l*flame,.02);float b=(n>1.5?n*.82:.34)*sqrt(max(0.,1.-y))*smoothstep(0.,.16,y);float d=smoothstep(b,b*.2,abs(p.x))*step(y,1.);vec3 c=mix(vec3(1.,.22,.03),vec3(1.,.78,.38),d*d);gl_FragColor=vec4(c*d*(1.8-u.y),d*min(1.,l*3.));}`,
    });
  const light = (name, tint, skill, distance, spotAt, parents, o = {}) => {
    const p = new THREE.PointLight(tint, skill, distance, 1.7);
    p.position.copy(spotAt);
    (parents || scene).add(p);
    const L = Object.assign(
      {
        name,
        p,
        basis: skill,
        detailTier: 1,
        target: 1,
        flames: [],
        glowing: [],
        broken: false,
        flicker: rnd(99),
        tremble: 0,
        radius: 0.5,
      },
      o,
    );
    W.lightsOf.push(L);
    return L;
  };
  const flame = (parents, x, y, z, s, L, wide = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flamesMat(wide));
    m.scale.set(s * wide * 0.62, s, 1);
    m.position.set(x, y + s * 0.42, z);
    parents.add(m);
    L.flames.push(m);
    return m;
  };
  const fire = light('Fireplace', 0xff6a24, 9, 7, V(0, 0.5, -3.25), null, {
    target: 0.55,
    detailTier: 0.55,
    radius: 0.8,
  });
  flame(fireplace, 0, 0.12, -3.62, 0.72, fire, 2);

  /* ---- Portrait: the eyes follow ---- */
  const picture = (W.picture = new THREE.Group());
  picture.position.set(0, 2.25, -3.93);
  scene.add(picture);
  const bm = mesh(new THREE.PlaneGeometry(0.92, 1.15), std({ map: portrait(), roughness: 0.5 }), 0, 0, 0.035, picture);
  bm.castShadow = false;
  for (const [w, h, x, y] of [
    [1.12, 0.11, 0, 0.62],
    [1.12, 0.11, 0, -0.62],
    [0.11, 1.32, 0.5, 0],
    [0.11, 1.32, -0.5, 0],
  ])
    box(picture, M.brass, w, h, 0.09, x, y, 0.04, 0.035);
  W.imageEyes = [-0.0719, 0.0719].map((x) => {
    const g = new THREE.Group();
    g.position.set(x, 0.137, 0.038);
    picture.add(g);
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.034, 20), std({ color: 0xb8ad93, roughness: 0.3 }));
    w.scale.y = 0.62;
    g.add(w);
    const i = new THREE.Mesh(
      new THREE.CircleGeometry(0.0165, 18),
      std({ color: 0x0c0a08, roughness: 0.1, emissive: 0xff5522, emissiveIntensity: 0 }),
    );
    i.position.z = 0.002;
    g.add(i);
    return i;
  });
  W.imageGaze = V(0, 0, 1);

  /* ---- Safe behind a small picture ---- */
  const tr = (W.safe = new THREE.Group());
  tr.position.set(1.72, 1.55, -3.99);
  scene.add(tr);
  box(tr, M.iron, 0.5, 0.42, 0.06, 0, 0, 0);
  box(tr, M.steel, 0.42, 0.34, 0.05, 0, 0, 0.03, 0.02);
  const rad = (W.safeWheel = new THREE.Group());
  rad.position.set(-0.05, 0, 0.07);
  tr.add(rad);
  cyl(rad, M.brass, 0.06, 0.06, 0.03, 0, 0, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const s = box(rad, M.brass, 0.19, 0.016, 0.016, 0, 0, 0.012);
    s.rotation.z = (i * Math.PI) / 3;
  }
  W.frameSmall = new THREE.Group();
  W.frameSmall.position.set(-0.34, 0, 0.06);
  tr.add(W.frameSmall);
  mesh(new THREE.PlaneGeometry(0.6, 0.46), std({ map: landscape() }), 0.34, 0, 0.03, W.frameSmall);
  for (const [w, h, x, y] of [
    [0.72, 0.06, 0.34, 0.25],
    [0.72, 0.06, 0.34, -0.25],
    [0.06, 0.56, 0.02, 0],
    [0.06, 0.56, 0.66, 0],
  ])
    box(W.frameSmall, M.darkness, w, h, 0.05, x, y, 0.02, 0.02);

  /* ---- Carpet ---- */
  const tm = mesh(new THREE.PlaneGeometry(4.6, 3.1), std({ map: carpet(), roughness: 1 }), -0.1, 0.006, 0.35, scene);
  tm.rotation.x = -Math.PI / 2;
  tm.castShadow = false;

  /* ---- Movable things ---- */
  const prop = (name, group, collider, o) => {
    const [x, y, z] = o.pos,
      b = phys.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x, y, z)
          .setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, o.ry || 0, 0)))
          .setLinearDamping(0.25)
          .setAngularDamping(0.9)
          .setCcdEnabled(o.kg < 6),
      );
    let vol = 0;
    for (const k of collider) vol += k[0] === 'z' ? k[1] * k[1] * Math.PI * k[2] : k[1] * k[2] * k[3];
    for (const k of collider) {
      const d =
        k[0] === 'z'
          ? RAPIER.ColliderDesc.cylinder(k[2] / 2, k[1]).setTranslation(k[3] || 0, k[4] || 0, k[5] || 0)
          : RAPIER.ColliderDesc.cuboid(k[1] / 2, k[2] / 2, k[3] / 2).setTranslation(k[4] || 0, k[5] || 0, k[6] || 0);
      phys.createCollider(
        d
          .setDensity(o.kg / vol)
          .setFriction(0.75)
          .setRestitution(0.12),
        b,
      );
    }
    b.sleep();
    scene.add(group);
    group.position.set(x, y, z);
    if (o.ry) group.rotation.y = o.ry;
    const P = Object.assign(
      {
        name,
        g: group,
        b,
        centre: V(0, o.my || 0, 0),
        radius: 0.3,
        holder: [],
        v: V(),
        soundKit: 'knock',
        intact: true,
        start: { p: [x, y, z], q: { ...b.rotation() } },
        bright: 0,
      },
      o,
    );
    W.props.push(P);
    return P;
  };
  W.prop = prop;
  const G = () => new THREE.Group();
  let g;

  // armchair
  const armchair = (x, z, ry) => {
    g = G();
    box(g, M.velvet, 0.86, 0.26, 0.8, 0, 0.34, 0.02, 0.1);
    box(g, M.velvetDark, 0.7, 0.17, 0.64, 0, 0.52, 0.06, 0.07);
    const l = box(g, M.velvet, 0.86, 0.84, 0.22, 0, 0.83, -0.33, 0.1);
    l.rotation.x = -0.12;
    for (const s of [-1, 1]) {
      box(g, M.velvet, 0.2, 0.42, 0.78, s * 0.4, 0.56, 0.03, 0.09);
      cyl(g, M.darkness, 0.03, 0.02, 0.22, s * 0.33, 0.11, 0.33);
      cyl(g, M.darkness, 0.03, 0.02, 0.22, s * 0.33, 0.11, -0.33);
      const o = mesh(new THREE.SphereGeometry(0.17, 16, 12), M.velvet, s * 0.37, 1.02, -0.32, g);
      o.scale.set(0.75, 1.1, 0.7);
    }
    for (let i = 0; i < 6; i++)
      mesh(
        new THREE.SphereGeometry(0.014, 8, 6),
        M.brass,
        -0.22 + (i % 3) * 0.22,
        0.8 + ((i / 3) | 0) * 0.18,
        -0.215,
        g,
      );
    return prop(
      'Armchair',
      g,
      [
        ['b', 0.9, 0.5, 0.8, 0, 0.37, 0],
        ['b', 0.86, 0.7, 0.22, 0, 0.85, -0.34],
      ],
      { pos: [x, 0.01, z], ry, kg: 26, heavy: true, my: 0.6, radius: 0.55, soundKit: 'thump', heightOf: 1.2 },
    );
  };
  W.armchair = armchair(-1.75, 0.15, 1.15);
  armchair(1.75, 0.35, -1.0);
  // coffee table
  g = G();
  box(g, M.darkness, 1.3, 0.06, 0.72, 0, 0.43, 0, 0.025);
  box(g, M.wood, 1.16, 0.09, 0.58, 0, 0.37, 0);
  for (const x of [-0.56, 0.56])
    for (const z of [-0.28, 0.28])
      turn(
        g,
        M.darkness,
        [
          [0.02, 0],
          [0.034, 0.03],
          [0.02, 0.08],
          [0.036, 0.2],
          [0.024, 0.3],
          [0.03, 0.37],
        ],
        x,
        0,
        z,
        12,
      );
  prop(
    'Table',
    g,
    [
      ['b', 1.3, 0.09, 0.72, 0, 0.415, 0],
      ['b', 1.1, 0.06, 0.5, 0, 0.03, 0],
    ],
    { pos: [-0.05, 0.005, 0.7], kg: 16, heavy: true, my: 0.4, radius: 0.6, soundKit: 'thump', heightOf: 0.5 },
  );
  // candlestick
  const candlestick = (x, y, z, name) => {
    g = G();
    turn(g, M.brass, [
      [0, 0],
      [0.1, 0],
      [0.095, 0.02],
      [0.03, 0.045],
      [0.016, 0.1],
      [0.028, 0.16],
      [0.014, 0.22],
      [0.02, 0.3],
      [0.045, 0.32],
      [0.045, 0.335],
      [0, 0.335],
    ]);
    for (const s of [-1, 1]) {
      const a = mesh(new THREE.TorusGeometry(0.075, 0.009, 8, 16, Math.PI), M.brass, s * 0.075, 0.27, 0, g);
      a.rotation.z = Math.PI;
      turn(
        g,
        M.brass,
        [
          [0, 0],
          [0.03, 0.01],
          [0.032, 0.03],
          [0, 0.03],
        ],
        s * 0.15,
        0.265,
        0,
        14,
      );
    }
    const L = light(name, 0xffa04a, 3.4, 5.5, V(0, 0.62, 0.05), g, { radius: 0.3 });
    for (const [cx, cy, h] of [
      [-0.15, 0.29, 0.13],
      [0, 0.33, 0.17],
      [0.15, 0.29, 0.1],
    ]) {
      cyl(g, M.wax, 0.017, 0.019, h, cx, cy + h / 2, 0, 12);
      flame(g, cx, cy + h - 0.015, 0, 0.115, L);
    }
    const P = prop(
      'Candlestick',
      g,
      [
        ['z', 0.1, 0.04, 0, 0.02, 0],
        ['z', 0.03, 0.3, 0, 0.18, 0],
        ['b', 0.34, 0.12, 0.05, 0, 0.36, 0],
      ],
      { pos: [x, y, z], kg: 1.6, my: 0.28, radius: 0.24, light: L, soundKit: 'knock' },
    );
    L.prop = P;
    return P;
  };
  candlestick(0.32, 0.47, 0.62, 'Candles');
  candlestick(-0.72, 1.37, -3.62, 'Mantel candles');
  candlestick(4.5, 0.925, 1.12, 'Window candles');
  // vases, bottles, books
  const vase = (x, y, z, m, s = 1) => {
    g = G();
    turn(
      g,
      m,
      [
        [0, 0],
        [0.055, 0],
        [0.06, 0.015],
        [0.1, 0.11],
        [0.105, 0.17],
        [0.06, 0.27],
        [0.038, 0.32],
        [0.055, 0.36],
        [0.048, 0.36],
        [0.03, 0.32],
      ].map((a) => [a[0] * s, a[1] * s]),
    );
    if (m === M.blue)
      turn(g, M.brass, [
        [0.106 * s, 0.15 * s],
        [0.109 * s, 0.16 * s],
        [0.106 * s, 0.17 * s],
      ]);
    return prop('Vase', g, [['z', 0.085 * s, 0.34 * s, 0, 0.17 * s, 0]], {
      pos: [x, y, z],
      kg: 1.2 * s,
      my: 0.17 * s,
      radius: 0.22 * s,
      fraction: 3.1,
      soundKit: 'vase',
      tint: m.color,
    });
  };
  vase(-0.38, 0.47, 0.84, M.blue);
  vase(0.74, 1.37, -3.62, M.porcelain, 0.95);
  vase(4.6, 0.93, 1.52, M.porcelain, 1.0);
  vase(-4.62, 2.05, -1.9, M.blue, 0.8);
  const bottle = (x, y, z) => {
    g = G();
    turn(
      g,
      std({ color: 0x1d3a22, roughness: 0.08, transparent: true, opacity: 0.8 }),
      [
        [0, 0],
        [0.04, 0],
        [0.042, 0.15],
        [0.016, 0.21],
        [0.015, 0.28],
        [0.019, 0.285],
        [0, 0.285],
      ],
      0,
      0,
      0,
      16,
    );
    return prop('Bottle', g, [['z', 0.04, 0.28, 0, 0.14, 0]], {
      pos: [x, y, z],
      kg: 0.7,
      my: 0.14,
      radius: 0.18,
      fraction: 3.4,
      soundKit: 'glass',
      tint: new THREE.Color(0x2f6b3a),
    });
  };
  bottle(4.5, 0.93, 0.45);
  bottle(4.62, 0.93, 0.28);
  const bookF = [0x4a1a1c, 0x1d3540, 0x3d3a1c, 0x2d2030, 0x5a3b1c, 0x1f3626].map((c) =>
    std({ color: c, roughness: 0.7 }),
  );
  const book = (x, y, z, i, h) => {
    g = G();
    box(g, bookF[i % 6], 0.2, h, 0.05, 0, h / 2, 0, 0.006);
    box(g, M.paper, 0.19, h - 0.02, 0.036, 0.008, h / 2, 0, 0.002);
    for (const q of [0.18, 0.82]) box(g, M.brass, 0.012, 0.012, 0.052, -0.097, h * q, 0, 0.003);
    return prop('Book', g, [['b', 0.2, h, 0.05, 0, h / 2, 0]], {
      pos: [x, y, z],
      ry: Math.PI + rnd(-0.04, 0.04),
      kg: 0.8,
      my: h / 2,
      radius: 0.15,
      soundKit: 'knock',
    });
  };

  // shelf on the left (fixed), books in it movable
  const reg = G();
  reg.position.set(-4.72, 0, -1.55);
  scene.add(reg);
  for (const z of [-0.95, 0.95]) box(reg, M.darkness, 0.36, 2.5, 0.06, 0, 1.25, z);
  for (const y of [0.12, 0.62, 1.12, 1.62, 2.02, 2.47]) {
    box(reg, M.darkness, 0.36, 0.045, 1.9, 0, y, 0);
    wall(-4.72, y, -1.55, 0.36, 0.045, 1.9);
  }
  box(reg, M.blackout, 0.02, 2.4, 1.9, -0.17, 1.25, 0);
  wall(-4.72, 1.25, -2.5, 0.36, 2.5, 0.06);
  wall(-4.72, 1.25, -0.6, 0.36, 2.5, 0.06);
  wall(-4.93, 1.25, -1.55, 0.05, 2.5, 1.9);
  {
    let n = 0;
    for (const [y, from, until] of [
      [1.148, -2.35, -1.35],
      [0.648, -1.9, -0.75],
      [1.648, -1.65, -0.75],
    ])
      for (let z = from; z < until; z += 0.062) book(-4.66, y, z, n++, rnd(0.25, 0.33));
  }
  // dead filling for the bookshelf (instanced, cannot be grabbed)
  {
    const im = new THREE.InstancedMesh(new RoundedBoxGeometry(0.2, 0.3, 0.05, 1, 0.006), std({ roughness: 0.8 }), 60),
      o = new THREE.Object3D();
    let n = 0;
    for (const [y, a, b] of [
      [0.143, -2.4, -0.7],
      [0.648, -2.42, -1.98],
      [1.648, -2.42, -1.75],
    ])
      for (let z = a; z < b && n < 60; z += 0.058) {
        o.position.set(-4.74, y + 0.14, z);
        o.scale.set(1, rnd(0.75, 1), 1);
        o.updateMatrix();
        im.setMatrixAt(n, o.matrix);
        im.setColorAt(n++, bookF[rnd(6) | 0].color);
      }
    im.count = n;
    im.castShadow = im.receiveShadow = true;
    scene.add(im);
  }

  // sideboard at the front right with music box and lamp
  g = G();
  g.position.set(4.6, 0, 0.85);
  scene.add(g);
  box(g, M.darkness, 0.62, 0.72, 1.7, 0, 0.5, 0, 0.02);
  box(g, M.wood, 0.7, 0.05, 1.8, 0, 0.895, 0, 0.02);
  for (const z of [-0.55, 0, 0.55]) {
    box(g, M.wood, 0.02, 0.54, 0.48, -0.315, 0.52, z, 0.01);
    mesh(new THREE.SphereGeometry(0.02, 10, 8), M.brass, -0.34, 0.55, z, g);
  }
  for (const x of [-0.25, 0.25]) for (const z of [-0.78, 0.78]) cyl(g, M.darkness, 0.035, 0.025, 0.15, x, 0.075, z);
  wall(4.6, 0.46, 0.85, 0.7, 0.92, 1.8);
  g = G();
  box(g, M.wood, 0.24, 0.11, 0.17, 0, 0.055, 0, 0.01);
  const deck = box(g, M.wood, 0.24, 0.02, 0.17, 0, 0.16, -0.08, 0.006);
  deck.rotation.x = -1.15;
  cyl(g, M.brass, 0.02, 0.02, 0.16, 0, 0.115, 0, 12).rotation.z = Math.PI / 2;
  const crank = (W.crank = G());
  crank.position.set(-0.13, 0.06, 0);
  g.add(crank);
  box(crank, M.brass, 0.01, 0.07, 0.01, 0, 0.03, 0);
  mesh(new THREE.SphereGeometry(0.012, 8, 6), M.brass, -0.01, 0.065, 0, crank);
  W.musicBox = prop('Music box', g, [['b', 0.24, 0.12, 0.17, 0, 0.06, 0]], {
    pos: [4.42, 0.925, 0.85],
    ry: -1.1,
    kg: 1,
    my: 0.08,
    radius: 0.24,
    soundKit: 'knock',
  });
  // floor lamp
  g = G();
  turn(g, M.brass, [
    [0, 0],
    [0.17, 0],
    [0.165, 0.025],
    [0.03, 0.05],
    [0.015, 0.1],
    [0.015, 1.32],
    [0, 1.32],
  ]);
  const shadowMesh = turn(g, M.parasol.clone(), [
    [0.22, 1.2],
    [0.13, 1.5],
  ]);
  shadowMesh.castShadow = false;
  const lampObj = light('Lamp', 0xffb266, 7, 6.5, V(0, 1.33, 0), g, {
    target: 0.8,
    detailTier: 0.8,
    electric: true,
    radius: 0.4,
  });
  lampObj.glowing.push(shadowMesh.material);
  lampObj.prop = prop(
    'Lamp',
    g,
    [
      ['z', 0.17, 0.05, 0, 0.025, 0],
      ['z', 0.03, 1.2, 0, 0.65, 0],
      ['z', 0.17, 0.3, 0, 1.35, 0],
    ],
    {
      pos: [-3.0, 0.005, 0.35],
      kg: 4,
      my: 0.9,
      radius: 0.42,
      light: lampObj,
      fraction: 5,
      soundKit: 'glass',
      stays: true,
      tint: new THREE.Color(0xc99a62),
    },
  );
  // grandfather clock
  g = G();
  box(g, M.darkness, 0.5, 0.5, 0.34, 0, 0.25, 0, 0.02);
  box(g, M.wood, 0.38, 1.05, 0.26, 0, 1.0, 0, 0.015);
  box(g, M.blackout, 0.24, 0.85, 0.02, 0, 1.0, 0.125);
  box(g, M.darkness, 0.5, 0.52, 0.34, 0, 1.76, 0, 0.02);
  turn(
    g,
    M.darkness,
    [
      [0, 0.22],
      [0.05, 0.2],
      [0.16, 0.1],
      [0.27, 0],
      [0, 0],
    ],
    0,
    2.02,
    0,
    4,
  ).rotation.y = Math.PI / 4;
  const zb = cyl(g, M.paper, 0.19, 0.19, 0.015, 0, 1.78, 0.175, 32);
  zb.rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++)
    box(
      g,
      M.blackout,
      0.01,
      i % 3 ? 0.02 : 0.036,
      0.004,
      Math.sin(i * 0.5236) * 0.16,
      1.78 + Math.cos(i * 0.5236) * 0.16,
      0.185,
      0.001,
    );
  W.pointer = [0.09, 0.135].map((l) => {
    const z = G();
    z.position.set(0, 1.78, 0.19);
    box(z, M.blackout, 0.012, l, 0.004, 0, l / 2, 0, 0.001);
    g.add(z);
    return z;
  });
  const pd = (W.pendulum = G());
  pd.position.set(0, 1.4, 0.145);
  g.add(pd);
  box(pd, M.brass, 0.01, 0.6, 0.005, 0, -0.3, 0, 0.002);
  cyl(pd, M.brass, 0.06, 0.06, 0.012, 0, -0.62, 0).rotation.x = Math.PI / 2;
  W.timer = prop('Grandfather clock', g, [['b', 0.5, 2.15, 0.34, 0, 1.075, 0]], {
    pos: [-4.45, 0.005, -3.45],
    ry: 0.5,
    kg: 34,
    heavy: true,
    my: 1.2,
    radius: 0.6,
    soundKit: 'thump',
    heightOf: 2.2,
  });
  // chest at the front left, stool at the front right
  g = G();
  box(g, M.wood, 0.95, 0.4, 0.5, 0, 0.2, 0, 0.02);
  const dk = (W.chest = G());
  dk.position.set(0, 0.4, -0.25);
  g.add(dk);
  const dm = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.95, 20, 1, false, 0, Math.PI), M.wood, 0, 0, 0.25, dk);
  dm.rotation.z = Math.PI / 2;
  dm.scale.x = 0.55;
  for (const x of [-0.36, 0, 0.36]) {
    box(g, M.iron, 0.05, 0.41, 0.515, x, 0.2, 0, 0.004);
  }
  box(g, M.brass, 0.09, 0.1, 0.02, 0, 0.33, 0.255);
  prop('Chest', g, [['b', 0.95, 0.5, 0.5, 0, 0.25, 0]], {
    pos: [-2.9, 0.005, 2.35],
    ry: 0.25,
    kg: 24,
    heavy: true,
    my: 0.3,
    radius: 0.5,
    soundKit: 'thump',
    heightOf: 0.6,
  });
  g = G();
  cyl(g, M.velvet, 0.2, 0.2, 0.09, 0, 0.43, 0);
  cyl(g, M.wood, 0.2, 0.18, 0.04, 0, 0.37, 0);
  for (let i = 0; i < 3; i++) {
    const s = cyl(g, M.darkness, 0.02, 0.015, 0.4, Math.sin(i * 2.09) * 0.15, 0.19, Math.cos(i * 2.09) * 0.15);
    s.rotation.set(Math.cos(i * 2.09) * -0.15, 0, Math.sin(i * 2.09) * 0.15);
  }
  prop(
    'Stool',
    g,
    [
      ['z', 0.2, 0.13, 0, 0.41, 0],
      ['z', 0.16, 0.05, 0, 0.03, 0],
    ],
    { pos: [2.55, 0.005, 2.2], kg: 5, my: 0.35, radius: 0.3, soundKit: 'knock' },
  );
  // skull and globe
  g = G();
  const sk = mesh(new THREE.SphereGeometry(0.085, 20, 16), M.paper, 0, 0.1, 0, g);
  sk.scale.set(0.88, 1, 1.1);
  box(g, M.paper, 0.09, 0.06, 0.08, 0, 0.03, 0.045, 0.025);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.024, 12, 8), M.blackout, s * 0.034, 0.092, 0.075, g);
  mesh(new THREE.ConeGeometry(0.012, 0.025, 3), M.blackout, 0, 0.062, 0.09, g);
  prop('Skull', g, [['z', 0.08, 0.17, 0, 0.09, 0]], {
    pos: [0.2, 1.37, -3.6],
    ry: 0.2,
    kg: 1,
    my: 0.09,
    radius: 0.17,
    soundKit: 'knock',
  });
  g = G();
  turn(g, M.brass, [
    [0, 0],
    [0.11, 0],
    [0.1, 0.02],
    [0.015, 0.04],
    [0.015, 0.1],
    [0, 0.1],
  ]);
  mesh(
    new THREE.SphereGeometry(0.14, 24, 18),
    std({
      map: paint(256, 128, (c) => {
        c.fillStyle = '#274048';
        c.fillRect(0, 0, 256, 128);
        spotMarks(c, 256, 128, 26, '150,120,70', 8, 34, 0.95);
      }),
      roughness: 0.4,
    }),
    0,
    0.24,
    0,
    g,
  );
  const ri = mesh(new THREE.TorusGeometry(0.155, 0.006, 8, 40), M.brass, 0, 0.24, 0, g);
  ri.rotation.z = 0.4;
  prop(
    'Globe',
    g,
    [
      ['z', 0.11, 0.05, 0, 0.025, 0],
      ['z', 0.13, 0.26, 0, 0.24, 0],
    ],
    { pos: [4.55, 0.925, 1.05 - 0.5 + 0.55 + 0.0], kg: 1.4, my: 0.22, radius: 0.22, soundKit: 'knock' },
  ).start;
  W.props.at(-1).b.setTranslation({ x: 4.6, y: 0.925, z: 0.62 }, false);
  W.props.at(-1).start.p = [4.6, 0.925, 0.62];

  // chandelier on a chain
  g = G();
  turn(g, M.brass, [
    [0, -0.2],
    [0.03, -0.17],
    [0.05, -0.1],
    [0.02, 0],
    [0.035, 0.12],
    [0.012, 0.3],
    [0, 0.3],
  ]);
  mesh(new THREE.TorusGeometry(0.42, 0.018, 10, 40), M.brass, 0, -0.02, 0, g).rotation.x = Math.PI / 2;
  const kl = light('Chandelier', 0xffa658, 0, 9, V(0, -0.75, 0), g, {
    target: 0,
    detailTier: 0,
    full: 8,
    radius: 0.5,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      x = Math.cos(a) * 0.42,
      z = Math.sin(a) * 0.42,
      s = box(g, M.brass, 0.42, 0.014, 0.014, x / 2, -0.02, z / 2);
    s.rotation.y = -a;
    turn(
      g,
      M.brass,
      [
        [0, 0],
        [0.04, 0.012],
        [0.035, 0.03],
        [0, 0.03],
      ],
      x,
      0,
      z,
      12,
    );
    cyl(g, M.wax, 0.015, 0.017, 0.12, x, 0.08, z, 10);
    flame(g, x, 0.13, z, 0.11, kl);
    for (let k = 0; k < 2; k++) {
      const t = mesh(
        new THREE.OctahedronGeometry(0.022),
        M.porcelain,
        x * (1 - k * 0.4),
        -0.09 - k * 0.04,
        z * (1 - k * 0.4),
        g,
      );
      t.scale.y = 1.9;
    }
  }
  W.crown = prop(
    'Chandelier',
    g,
    [
      ['z', 0.44, 0.1, 0, 0, 0],
      ['z', 0.06, 0.4, 0, 0.05, 0],
    ],
    {
      pos: [0.1, 2.78, 0.5],
      kg: 14,
      my: 0,
      radius: 0.5,
      light: kl,
      fraction: 3.2,
      stays: true,
      soundKit: 'chandelier',
      tint: new THREE.Color(0xffe2ac),
      hangs: true,
    },
  );
  kl.prop = W.crown;
  const anchor = phys.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0.1, 3.42, 0.5));
  W.chandelierAnchor = anchor;
  W.hangUp = () => {
    W.chandelierJoint = phys.createImpulseJoint(
      RAPIER.JointData.spherical({ x: 0, y: -0.32, z: 0 }, { x: 0, y: 0.32, z: 0 }),
      anchor,
      W.crown.b,
      true,
    );
  };
  W.hangUp();
  W.crown.b.setAngularDamping(1.6);
  W.chain = cyl(scene, M.iron, 0.012, 0.012, 1, 0, 3, 0, 6);

  /* ---- Rocking chair with doll ---- */
  g = G();
  const bob = (W.bob = G());
  g.add(bob);
  box(bob, M.darkness, 0.5, 0.04, 0.46, 0, 0.4, 0);
  for (const s of [-1, 1]) {
    const k = mesh(new THREE.TorusGeometry(0.95, 0.018, 8, 26, 0.95), M.darkness, s * 0.22, 0.95 + 0.015, 0, bob);
    k.rotation.set(0, Math.PI / 2, 0);
    k.geometry.rotateZ(-Math.PI / 2 - 0.475);
    for (const z of [-0.2, 0.2]) cyl(bob, M.darkness, 0.017, 0.017, 0.4, s * 0.22, 0.21, z, 10);
    cyl(bob, M.darkness, 0.017, 0.017, 0.85, s * 0.22, 0.8, -0.24, 10).rotation.x = -0.14;
    box(bob, M.darkness, 0.05, 0.03, 0.46, s * 0.25, 0.63, -0.01);
    cyl(bob, M.darkness, 0.014, 0.014, 0.23, s * 0.25, 0.52, 0.18, 8);
  }
  for (let i = 0; i < 5; i++)
    cyl(bob, M.darkness, 0.009, 0.009, 0.72, -0.15 + i * 0.075, 0.78, -0.24, 8).rotation.x = -0.14;
  box(bob, M.darkness, 0.5, 0.11, 0.03, 0, 1.18, -0.295, 0.012).rotation.x = -0.14;
  const pu = (W.puppet = G());
  pu.position.set(0, 0.42, 0.02);
  bob.add(pu);
  const dress = std({ color: 0x9d9a90, roughness: 1 }),
    skinTone = std({ color: 0xd9cdbf, roughness: 0.28 }),
    hairMat = std({ color: 0x17100c, roughness: 0.8 });
  turn(pu, dress, [
    [0, 0],
    [0.17, 0],
    [0.16, 0.02],
    [0.085, 0.13],
    [0.07, 0.2],
    [0.05, 0.29],
    [0, 0.3],
  ]);
  turn(pu, std({ color: 0x5c1720, roughness: 1 }), [
    [0.086, 0.125],
    [0.092, 0.14],
    [0.08, 0.155],
  ]);
  for (const s of [-1, 1]) {
    const b = cyl(pu, skinTone, 0.02, 0.022, 0.2, s * 0.06, 0.0, 0.18, 10);
    b.rotation.x = 1.35;
    mesh(new THREE.SphereGeometry(0.032, 10, 8), M.blackout, s * 0.06, -0.02, 0.29, pu);
    const a = cyl(pu, dress, 0.02, 0.03, 0.19, s * 0.1, 0.2, 0.04, 10);
    a.rotation.set(-0.6, 0, s * 0.45);
    mesh(new THREE.SphereGeometry(0.02, 10, 8), skinTone, s * 0.14, 0.12, 0.1, pu);
  }
  const pk = (W.dollHead = G());
  pk.position.set(0, 0.33, 0);
  pu.add(pk);
  const kp = mesh(new THREE.SphereGeometry(0.105, 28, 22), skinTone, 0, 0.09, 0, pk);
  kp.scale.set(0.95, 1.06, 0.95);
  const hh = mesh(new THREE.SphereGeometry(0.113, 24, 18, 0, 7, 0, 1.75), hairMat, 0, 0.1, -0.014, pk);
  hh.rotation.x = -0.42;
  for (const s of [-1, 1]) {
    const z = mesh(new THREE.CapsuleGeometry(0.024, 0.15, 5, 10), hairMat, s * 0.108, 0.02, -0.01, pk);
    z.rotation.z = s * 0.12;
    mesh(new THREE.SphereGeometry(0.022, 8, 6), M.velvet, s * 0.1, 0.105, 0, pk);
    mesh(
      new THREE.SphereGeometry(0.024, 16, 12),
      std({ color: 0xe8e6e0, roughness: 0.06 }),
      s * 0.038,
      0.098,
      0.079,
      pk,
    );
    const ir = mesh(
      new THREE.SphereGeometry(0.0125, 12, 10),
      std({ color: 0x05070a, roughness: 0.03, emissive: 0x9fc8ff, emissiveIntensity: 0 }),
      s * 0.038,
      0.098,
      0.0955,
      pk,
    );
    (W.dollEyes ||= []).push(ir);
  }
  const mu = mesh(
    new THREE.SphereGeometry(0.013, 10, 8),
    std({ color: 0x5b1218, roughness: 0.4 }),
    0,
    0.045,
    0.096,
    pk,
  );
  mu.scale.set(1.2, 0.55, 0.5);
  for (const [x, y, l, r] of [
    [0.05, 0.16, 0.05, 0.5],
    [0.066, 0.13, 0.035, -0.7],
    [0.04, 0.135, 0.03, 1.3],
  ]) {
    const k = box(pk, M.blackout, 0.0025, l, 0.002, x, y - 0.02, 0.083, 0.0008);
    k.rotation.z = r;
  }
  W.chair = prop(
    'Rocking chair',
    g,
    [
      ['b', 0.5, 0.1, 0.7, 0, 0.06, 0],
      ['b', 0.5, 0.3, 0.46, 0, 0.5, 0],
      ['b', 0.5, 0.7, 0.08, 0, 0.85, -0.28],
    ],
    { pos: [3.95, 0.005, -1.7], ry: -0.75, kg: 9, my: 0.6, radius: 0.45, soundKit: 'thump', heightOf: 1.2 },
  );

  /* ---- Curtains (Verlet) ---- */
  const vh = (W.curtains = [-4.12, -1.88].map((x0, k) => {
    const n = 11,
      m = 13,
      geo = new THREE.PlaneGeometry(1, 1, n - 1, m - 1),
      p = [],
      o = [],
      a = [];
    const s = k ? 1 : -1;
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const q = V(x0 - s * 0.24 + s * i * 0.045 * 1.0, 3.1 - j * 0.235, -3.82 + (i % 2) * 0.09);
        p.push(q);
        o.push(q.clone());
        a.push(q.clone());
      }
    const ms = mesh(geo, std({ color: 0x4a1119, roughness: 0.95, side: THREE.DoubleSide }), 0, 0, 0, scene);
    ms.frustumCulled = false;
    return { n, m, p, o, a, geo };
  }));
  const st = cyl(scene, M.brass, 0.022, 0.022, 3.1, -3, 3.13, -3.78, 10);
  st.rotation.z = Math.PI / 2;
  W.curtainPush = [];
  const gap = [
      [1, 0, 0.05],
      [0, 1, 0.236],
    ],
    tmp = V();
  function fabric(dt) {
    const wind = 0.5 + 0.5 * Math.sin(W.t * 0.7) + W.flash;
    for (const c of vh) {
      const { n, m, p, o, a } = c;
      for (let i = n; i < p.length; i++) {
        const q = p[i],
          vx = (q.x - o[i].x) * 0.985,
          vy = (q.y - o[i].y) * 0.985,
          vz = (q.z - o[i].z) * 0.985;
        o[i].copy(q);
        q.x += vx;
        q.y += vy - 9.8 * dt * dt * 0.6;
        q.z += vz + wind * dt * dt * (1.1 + Math.sin(W.t * 2.3 + q.y * 3 + i) * 1.3);
        for (const s of W.curtainPush) {
          tmp.subVectors(q, s);
          const d = tmp.length();
          if (d < 0.34) q.addScaledVector(tmp, ((0.34 - d) / d) * 0.3);
        }
        if (q.z < -3.9) q.z = -3.9;
      }
      for (let r = 0; r < 3; r++) {
        for (const [ix, iy, L] of gap)
          for (let j = 0; j < m - iy; j++)
            for (let i = 0; i < n - ix; i++) {
              const A = j * n + i,
                B = A + ix + iy * n,
                u = p[A],
                v = p[B];
              tmp.subVectors(v, u);
              const d = tmp.length(),
                l = ix ? L * 1.7 : L;
              if (ix && d < l) continue;
              const f = ((d - l) / d) * 0.5;
              if (A >= n) u.addScaledVector(tmp, f);
              if (B >= n) v.addScaledVector(tmp, -f);
            }
        for (let i = 0; i < n; i++) p[i].copy(a[i]);
      }
      const at = c.geo.attributes.position;
      for (let i = 0; i < p.length; i++) at.setXYZ(i, p[i].x, p[i].y, p[i].z);
      at.needsUpdate = true;
      c.geo.computeVertexNormals();
    }
  }

  /* ---- Dust ---- */
  {
    const n = 260,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([rnd(-4.8, 4.8), rnd(0.1, 3.3), rnd(-3.8, 3.4)], i * 3);
    const ge = new THREE.BufferGeometry();
    ge.setAttribute('position', new THREE.BufferAttribute(a, 3));
    W.dust = new THREE.Points(
      ge,
      new THREE.PointsMaterial({
        size: 0.017,
        map: sheen,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: 0xbfd0e6,
      }),
    );
    W.dust.frustumCulled = false;
    scene.add(W.dust);
  }
  /* ---- Shards ---- */
  const NS = 170,
    sI = new THREE.InstancedMesh(
      new THREE.TetrahedronGeometry(0.035),
      std({ roughness: 0.2, side: THREE.DoubleSide }),
      NS,
    ),
    shadow_ = [],
    whether = new THREE.Object3D();
  sI.castShadow = true;
  sI.frustumCulled = false;
  scene.add(sI);
  for (let i = 0; i < NS; i++) {
    shadow_.push({ p: V(0, -9, 0), v: V(), r: V(), w: V(), s: 1, isOn: false });
    sI.setColorAt(i, new THREE.Color(1, 1, 1));
    whether.position.y = -9;
    whether.updateMatrix();
    sI.setMatrixAt(i, whether.matrix);
  }
  let sn = 0;
  W.shards = (p, tint, n = 24, v0 = V()) => {
    for (let i = 0; i < n; i++) {
      const s = shadow_[sn],
        k = sn;
      sn = (sn + 1) % NS;
      s.p.copy(p).add(V(rnd(-0.08, 0.08), rnd(0, 0.1), rnd(-0.08, 0.08)));
      s.v.set(rnd(-2, 2), rnd(0.4, 3), rnd(-2, 2)).addScaledVector(v0, 0.3);
      s.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14));
      s.s = rnd(0.4, 1.5);
      s.isOn = true;
      sI.setColorAt(k, tint);
    }
    sI.instanceColor.needsUpdate = true;
  };

  /* ---- Ambient light ---- */
  W.hemi = new THREE.HemisphereLight(0x5a7291, 0x20150e, 0.32);
  scene.add(W.hemi);
  const rand = (W.rand = new THREE.DirectionalLight(0x6f93c4, 0.34));
  rand.position.set(-4, 5, 7);
  scene.add(rand);
  // Two flashlights hang in the scene from the start. If one only arrived with a burglar, the phone would have to prepare all materials again in the middle of the game.
  W.flashlights = [0, 1].map(() => {
    const sp = new THREE.SpotLight(0xfff0d2, 0, 13, 0.4, 0.5, 1.35);
    sp.map = W.coneTexture;
    sp.castShadow = true;
    sp.shadow.mapSize.set(1024, 1024);
    sp.shadow.camera.near = 0.25;
    sp.shadow.camera.far = 12;
    sp.shadow.bias = -0.0008;
    sp.shadow.radius = 3;
    sp.shadow.autoUpdate = false;
    sp.shadow.needsUpdate = true;
    scene.add(sp, sp.target);
    return sp;
  });
  W.handLights = Array.from({ length: 4 }, () => {
    const l = new THREE.PointLight(0xffffff, 0, 1.7, 1.6);
    scene.add(l);
    return l;
  });

  for (const o of [
    W.crank,
    W.chest,
    W.bob,
    W.puppet,
    W.dollHead,
    W.pendulum,
    ...W.pointer,
    W.door,
    W.picture,
    W.safeWheel,
    W.frameSmall,
    W.chain,
    ...W.dollEyes,
    ...W.imageEyes,
  ])
    o.userData.dyn = true;
  for (const P of W.props) P.g.userData.dyn = true;
  timer('furniture');
  mergeParts(scene);
  timer('merged');

  W.shatter = (P) => {
    if (!P.intact) return;
    P.intact = false;
    const p = V()
      .copy(P.b.translation())
      .add(V(0, P.my || 0, 0));
    W.shards(p, P.tint || new THREE.Color(1, 1, 1), P === W.crown ? 60 : 24, P.v);
    W.sound(P.soundKit, p, 1);
    if (P.light) {
      P.light.broken = true;
      P.light.target = 0;
      if (P.light.electric) W.sound('lowPowerOn', p, 0.8);
    }
    if (!P.stays) {
      P.gone = true;
      P.g.visible = false;
      P.b.setEnabled(false);
      P.holder.length = 0;
    }
  };
  W.chandelierDown = () => {
    if (W.chandelierJoint) {
      phys.removeImpulseJoint(W.chandelierJoint, true);
      W.chandelierJoint = null;
      W.crown.b.setLinvel({ x: 0, y: -1.5, z: 0 }, true);
      W.sound('chain', W.crown.g.position, 1);
    }
  };

  /* ---- One physics step ---- */
  const q = V(),
    vv = V();
  W.stride = (dt) => {
    for (const P of W.props) P.v.copy(P.b.linvel());
    phys.step();
    for (const P of W.props) {
      if (P.gone) continue;
      vv.copy(P.b.linvel());
      const push = q.subVectors(vv, P.v).length();
      if (push > 1.5 && W.t > 1 && (P.calmDown || 0) < W.t) {
        P.calmDown = W.t + 0.16;
        const volume = clamp(push / 7) * (P.heavy ? 1.3 : P.kg > 3 ? 1 : 0.8);
        const spotAt = V().copy(P.b.translation());
        if (P.fraction && push > P.fraction && !(P.holder.length && push < P.fraction * 1.6)) W.shatter(P);
        else
          W.sound(
            P.soundKit === 'glass' || P.soundKit === 'vase' || P.soundKit === 'chandelier' ? 'knock' : P.soundKit,
            spotAt,
            clamp(volume, 0.12, 1),
          );
        W.event('crash', spotAt, P.intact ? volume : Math.max(volume, 0.9), P);
      }
      const t = P.b.translation(),
        r = P.b.rotation();
      P.g.position.set(t.x, t.y, t.z);
      P.g.quaternion.set(r.x, r.y, r.z, r.w);
      if (t.y < -2 || Math.abs(t.x) > 7 || t.z > 6) {
        P.b.setTranslation({ x: 0, y: 1.5, z: 2.4 }, true);
        P.b.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }
    }
    if (W.crown.g.position.y < 0.8 && W.crown.intact && !W.chandelierJoint) W.shatter(W.crown);
    for (let i = 0; i < NS; i++) {
      const s = shadow_[i];
      if (!s.isOn) continue;
      s.v.y -= 9.8 * dt;
      s.p.addScaledVector(s.v, dt);
      s.r.addScaledVector(s.w, dt);
      if (s.p.y < 0.015) {
        s.p.y = 0.015;
        s.v.y *= -0.32;
        s.v.x *= 0.6;
        s.v.z *= 0.6;
        s.w.multiplyScalar(0.5);
        if (s.v.lengthSq() < 0.05) s.isOn = false;
      }
      whether.position.copy(s.p);
      whether.rotation.set(s.r.x, s.r.y, s.r.z);
      whether.scale.setScalar(s.s);
      whether.updateMatrix();
      sI.setMatrixAt(i, whether.matrix);
    }
    sI.instanceMatrix.needsUpdate = true;
    fabric(dt);
  };
  /* ---- One frame ---- */
  W.updateImage = (dt) => {
    W.t += dt;
    const t = W.t;
    W.night.uniforms.t.value = t;
    W.night.uniforms.b.value = W.flash;
    W.beamMat.uniforms.t.value = t;
    W.beamMat.uniforms.a.value = 0.1 + W.flash * 0.5;
    moon.intensity = 210 + W.flash * 1900;
    W.hemi.intensity = 0.42 + W.flash * 0.8;
    W.rand.intensity = 0.6 + W.flash * 0.5;
    let bright = 0;
    for (const L of W.lightsOf) {
      if (L.broken) L.target = 0;
      L.detailTier = damp(L.detailTier, L.target, 5, dt);
      L.tremble = damp(L.tremble, 0, 2.5, dt);
      const n =
        Math.sin(t * 9 + L.flicker) * 0.5 +
        Math.sin(t * 23.7 + L.flicker * 2) * 0.3 +
        Math.sin(t * 3.1 + L.flicker) * 0.4;
      let f = L.electric
        ? 1 - (L.tremble > 0.08 && Math.sin(t * 61 + L.flicker) > 0.1 ? 0.85 * L.tremble : 0)
        : 1 + n * (0.09 + L.tremble * 0.35);
      if (L.prop && L.prop.g.visible && !L.broken && !L.electric) {
        const open = V(0, 1, 0).applyQuaternion(L.prop.g.quaternion).y;
        if (open < 0.35 && L.target > 0) {
          L.target = 0;
          W.sound('hiss', L.prop.g.position, 0.5);
        }
      }
      const s = Math.max(0, L.detailTier * f);
      L.p.intensity = (L.full || L.basis) * s;
      L.bright = s;
      bright += (L.full || L.basis) * L.detailTier;
      for (const m of L.flames) {
        m.material.uniforms.t.value = t + L.flicker;
        m.material.uniforms.l.value = clamp(s, 0, 1.15);
        m.visible = s > 0.03;
      }
      for (const m of L.glowing) m.emissiveIntensity = 0.95 * s;
    }
    W.luminance = bright;
    W.embersMat.emissiveIntensity = 0.05 + W.lightsOf[0].detailTier * 1.5;
    // door
    const prior = W.doorW;
    W.doorV = damp(W.doorV, (W.doorTarget - W.doorW) * 7, 9, dt);
    W.doorW += W.doorV * dt;
    door.rotation.y = -W.doorW * 1.75;
    if (prior > 0.02 && W.doorW <= 0.02 && W.doorTarget === 0) {
      W.doorW = 0;
      W.doorV = 0;
      const p = V(3.25, 1, -3.9);
      W.sound('thump', p, 1);
      W.event('bang', p, 1.1);
    }
    // portrait eyes and doll
    for (const i of W.imageEyes) {
      i.position.x = damp(i.position.x, clamp(W.imageGaze.x * 0.5, -1, 1) * 0.015, 14, dt);
      i.position.y = damp(i.position.y, clamp(W.imageGaze.y * 0.5, -1, 1) * 0.007, 14, dt);
    }
    W.pendulum.rotation.z = Math.sin(t * Math.PI) * 0.11;
    W.pointer[0].rotation.z = -Math.PI * 2 * (0 + t / 43200);
    W.pointer[1].rotation.z = -Math.PI * 2 * (t / 600);
    const a = V(0.1, 3.45, 0.5),
      b = W.chandelierJoint
        ? V(0, 0.3, 0).applyQuaternion(W.crown.g.quaternion).add(W.crown.g.position)
        : V(0.1, 3.2, 0.5);
    W.chain.position.addVectors(a, b).multiplyScalar(0.5);
    W.chain.scale.y = a.distanceTo(b);
    W.chain.quaternion.setFromUnitVectors(V(0, 1, 0), a.clone().sub(b).normalize());
    const sp = W.dust.geometry.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      let y = sp.getY(i) - dt * 0.02;
      if (y < 0.05) y = 3.2;
      sp.setY(i, y);
      sp.setX(i, sp.getX(i) + Math.sin(t * 0.3 + i) * dt * 0.02);
    }
    sp.needsUpdate = true;
  };
  W.comeBack = () => {
    for (const P of W.props) {
      P.gone = false;
      P.intact = true;
      P.g.visible = true;
      P.holder.length = 0;
      P.b.setEnabled(true);
      const [x, y, z] = P.start.p;
      P.b.setTranslation({ x, y, z }, true);
      P.b.setRotation(P.start.q, true);
      P.b.setLinvel({ x: 0, y: 0, z: 0 }, true);
      P.b.setAngvel({ x: 0, y: 0, z: 0 }, true);
      P.calmDown = W.t + 1.2;
    }
    if (!W.chandelierJoint) W.hangUp();
    const z = { Fireplace: 0.55, Lamp: 0.8, Chandelier: 0 };
    for (const L of W.lightsOf) {
      L.broken = false;
      L.target = z[L.name] ?? 1;
    }
    W.frameSmall.rotation.y = 0;
    W.chest.rotation.x = 0;
    W.night.uniforms.s.value = 0;
    W.doorTarget = 0;
    W.imageGaze.set(0, 0, 1);
    for (const s of shadow_) {
      s.isOn = false;
      s.p.y = -9;
    }
    for (let i = 0; i < NS; i++) {
      whether.position.set(0, -9, 0);
      whether.updateMatrix();
      sI.setMatrixAt(i, whether.matrix);
    }
  };
  return W;
}
