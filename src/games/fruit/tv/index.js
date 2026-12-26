// Fruit salad: fruit flies up, the phone is the sword. Three hearts: whoever drops fruit or hits a bomb loses one.
// With several players everybody counts alone: 60 seconds, whoever cuts most wins. Bombs cost 3 points. Guests swipe with the finger.
// This game has no phone page: it only needs the pointer of the console, see onPointer in docs/creating-a-game.md.
//   pointer: where the phone points, -1 to 1 is the visible screen, t in ms.
import { t } from '@console/i18n';
import { api, stage } from '@console/game';
import T from '@console/three';
import { $, HH, camera, exp, floor, hypot, max, min, random, randomOf, renderer, scene, sin, sqrt } from './picture.js';
import { MODES, bomb, halfOf } from './fruit.js';
import { M, blotch, drawBlade, droplet, splash, spotMarks, stripes, tint, tr } from './effects.js';
import { state } from './state.js';

// Every player has a blade in their own color
const people = new Map();
export let timer = 0;
let roster = false;
function newPeople() {
  const list = api.players?.() ?? [{ id: 'self', tint: '#41c8ff' }],
    here = new Set(list.map((s) => s.id));
  for (const [id, p] of people)
    if (!here.has(id)) {
      for (const m of [...p.blade, p.point]) {
        scene.remove(m);
        m.geometry.dispose();
        m.material.dispose();
      }
      people.delete(id);
    }
  for (const s of list) {
    let p = people.get(s.id);
    if (!p) {
      const point = new T.Mesh(
        new T.CircleGeometry(0.17, 24),
        new T.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }),
      );
      point.renderOrder = 51;
      point.visible = false;
      scene.add(point);
      p = {
        id: s.id,
        blade: [stripes(s.tint, 0.6, 0.36), stripes('#ffffff', 1, 0.16)],
        point,
        swingPath: [],
        lastOne: null,
        points: 0,
        combo: 0,
        comboTime: 0,
        lastTime: -9,
      };
      people.set(s.id, p);
    }
    p.name = s.name;
    p.tint = s.tint;
    if (list.length > 1) p.point.material.color.set(s.tint);
  }
  roster = people.size > 1;
  $('.points').hidden = $('.best').hidden = roster;
  $('.hearts').style.display = roster ? 'none' : '';
  $('.scoreState').hidden = $('.time').hidden = !roster;
  showScore();
}
function showScore() {
  if (!roster) return;
  const e = $('.scoreState'),
    high = max(...[...people.values()].map((p) => p.points));
  e.innerHTML = '';
  for (const p of people.values()) {
    const d = document.createElement('div'),
      i = document.createElement('i');
    d.style.setProperty('--f', p.tint);
    d.classList.toggle('front', high > 0 && p.points === high);
    const b = api.faceOf?.(p.id);
    if (b) i.style.backgroundImage = `url(${b})`;
    d.append(i, p.points);
    e.append(d);
  }
}

/* ---------- Flow of the game ---------- */
const G = 11.5,
  BOTTOM_Y = -HH - 1.6,
  LATE_AT = 0.08; // LATE_AT: the picture people react to on the TV was this much earlier
let phase = 'ready',
  points = 0,
  hearts = 3,
  time = 0,
  next = 0,
  wobble = 0,
  best = 0,
  shoutTimer = 0,
  lockUntil = 0;
try {
  best = +localStorage.getItem('fruit.best') || 0;
} catch {}
const flyers = [],
  piecesOf = [],
  wait = [],
  $text = $('.text'),
  $shout = $('.shoutOut');
const report = () => {
    const self = people.get('self');
    api.showStatus({ points: roster ? (self?.points ?? 0) : points, hearts, phase, best: roster ? 0 : best, roster });
    if (roster) {
      showScore();
      for (const p of people.values())
        if (p.id !== 'self') api.sendToPhone({ type: 'points', points: p.points, phase }, p.id);
    }
  },
  sense = (p, effect) => {
    if (!p || p.id === 'self') api.haptics(effect);
    else api.sendToPhone({ type: 'haptics', effect }, p.id);
  };
const showHearts = () =>
  stage.querySelectorAll('.hearts svg').forEach((e, i) => e.classList.toggle('gone', i < 3 - hearts));
function call(t, small) {
  $shout.textContent = t;
  if (small) {
    const s = document.createElement('small');
    s.textContent = small;
    $shout.append(s);
  }
  $shout.getAnimations().forEach((a) => a.cancel());
  $shout.animate(
    [
      { opacity: 0, transform: 'scale(.4) rotate(-5deg)' },
      { opacity: 1, transform: 'scale(1.1) rotate(-5deg)', offset: 0.14 },
      { opacity: 1, transform: 'scale(1) rotate(-5deg)', offset: 0.22 },
      { opacity: 1, transform: 'scale(1) rotate(-5deg)', offset: 0.78 },
      { opacity: 0, transform: 'scale(1) translateY(-3vh) rotate(-5deg)' },
    ],
    { duration: 1150 },
  );
}
function throwUp(kind, x, vx, peakPoint) {
  const m = kind === 'bomb' ? bomb() : new T.Group(),
    a = MODES[kind];
  if (a) m.add(halfOf(a, 0), halfOf(a, 1));
  m.position.set(x, BOTTOM_Y, 0);
  m.rotation.set(random() * 6, random() * 6, random() * 6);
  if (kind === 'bomb') m.rotation.set(0.3, 0, 0);
  scene.add(m);
  const f = {
    m,
    kind,
    r: a ? a.r * (a.sy ? (1 + a.sy) / 2 : 1) : 0.95,
    vx,
    vy: sqrt(2 * G * (peakPoint - BOTTOM_Y)),
    wx: randomOf(-2.4, 2.4),
    wz: randomOf(-2.4, 2.4),
    alt: [],
  };
  if (kind === 'bomb') {
    f.wx = 0;
    f.wz = randomOf(-1.6, 1.6);
  }
  flyers.push(f);
  return f;
}
function wave() {
  const n = 1 + floor(random() * min(4.4, 2 + time / 11)),
    b = time > 9 && random() < min(0.55, 0.22 + time * 0.004),
    names = Object.keys(MODES);
  for (let i = 0; i < n + (b ? 1 : 0); i++)
    wait.push({
      u: timer + i * randomOf(0.1, 0.24),
      kind: b && i === n >> 1 ? 'bomb' : names[floor(random() * names.length)],
    });
  next = timer + max(0.85, 1.55 - time * 0.012) + n * 0.14;
}
function startMelon() {
  const f = throwUp('melon', 0, 0, 0);
  f.stands = true;
  f.m.position.set(0, -0.2, 0);
  f.m.scale.setScalar(0.01);
  f.r *= 1.3;
}
function ready() {
  newPeople();
  phase = 'ready';
  $('.time').textContent = '';
  $text.innerHTML = roster ? t('startTogether') : t('start');
  startMelon();
  report();
}
function start() {
  newPeople();
  for (const p of people.values()) p.points = p.combo = 0;
  phase = 'running';
  points = 0;
  hearts = 3;
  time = 0;
  next = timer + 0.5;
  $text.textContent = '';
  $('.points').textContent = '0';
  $('.best').textContent = best ? t('best', { points: best }) : '';
  showHearts();
  call(t('go'));
  api.playSound('begin');
  report();
}
function lose() {
  if (roster) return;
  hearts--;
  showHearts();
  wobble = 0.35;
  report();
  if (hearts <= 0) ending();
}
function ending() {
  phase = 'over';
  wait.length = 0;
  lockUntil = timer + 1.6;
  if (roster) {
    for (const f of flyers) f.anyway = true;
    const r = [...people.values()].sort((a, b) => b.points - a.points),
      isDraw = r[0].points === r[1].points;
    call(isDraw ? t('draw') : t('wins', { name: r[0].name }), t('points', { count: r[0].points }));
    api.playSound('record');
    for (const p of r) sense(p, 'strong');
    $('.time').textContent = '';
    return report();
  }
  const isNew = points > best;
  api.highscore?.(points);
  if (isNew) {
    best = points;
    try {
      localStorage.setItem('fruit.best', best);
    } catch {}
  }
  for (const f of flyers) f.anyway = true;
  call(isNew ? t('newRecord') : t('over'), t('points', { count: points }));
  api.playSound(isNew ? 'record' : 'over');
  api.haptics('strong');
  report();
}
function cut(f, d, who = people.get('self')) {
  const p = f.m.position,
    i = flyers.indexOf(f);
  flyers.splice(i, 1);
  scene.remove(f.m);
  if (f.kind === 'bomb') {
    splash(p.x, p.y, '#ffd84a', 34);
    splash(p.x, p.y, '#ff5a2e', 34);
    $('.flash').animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 480, easing: 'ease-out' });
    wobble = 1;
    who.combo = 0;
    api.playSound('bomb');
    sense(who, 'bomb');
    if (phase === 'running') {
      if (roster) {
        who.points = max(0, who.points - 3);
        call(t('bomb'), t('bombLoss', { name: who.name }));
        report();
      } else lose();
    }
    return;
  }
  const a = MODES[f.kind],
    l = hypot(d.x, d.y) || 1,
    dx = d.x / l,
    dy = d.y / l,
    nx = dy,
    ny = -dx,
    basis = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(new T.Vector3(nx, ny, 0), new T.Vector3(dx, dy, 0), new T.Vector3(0, 0, 1)),
    );
  for (const s of [0, 1]) {
    const h = halfOf(a, s),
      v = s ? -1 : 1;
    h.position.copy(p);
    h.scale.copy(f.m.scale);
    h.quaternion.copy(basis);
    scene.add(h);
    piecesOf.push({
      m: h,
      basis,
      v,
      u: timer,
      vx: f.vx * 0.6 + nx * v * randomOf(2.4, 3.6) + dx * 1.6,
      vy: max(f.stands ? 3 : 0, f.vy * 0.45) + ny * v * 3 + dy * 1.6 + 1.6,
      w: randomOf(-1.8, 1.8),
    });
  }
  splash(p.x, p.y, a.juice, 16, { x: dx, y: dy });
  blotch(p.x, p.y, a.juice);
  sense(who, 'slice');
  api.playSound('slice', who.combo);
  if (f.stands) return start();
  if (phase !== 'running') return;
  who.combo = timer - who.comboTime < 0.4 ? who.combo + 1 : 1;
  who.comboTime = timer;
  who.points++;
  if (roster) return report();
  points++;
  $('.points').textContent = points;
  $('.points').animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 180 });
  report();
}
function rateCombo(p) {
  if (p.combo && timer - p.comboTime > 0.4) {
    if (p.combo >= 3 && phase === 'running') {
      p.points += p.combo;
      if (!roster) {
        points += p.combo;
        $('.points').textContent = points;
      }
      call(t('combo', { count: p.combo }), (roster ? p.name + ' ' : '') + t('comboExtra', { count: p.combo }));
      api.playSound('combo');
      sense(p, 'strong');
      report();
    }
    p.combo = 0;
  }
}

/* ---------- Sword ---------- */
function spacing(px, py, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    t = max(0, min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return hypot(px - a.x - dx * t, py - a.y - dy * t);
}
function pointer(x, y, t, id = 'self', isNew = false) {
  const who = people.get(id);
  if (!who) return;
  who.lastTime = timer;
  if (isNew) who.lastOne = null;
  const p = { x: x * state.HW, y: y * HH, t, u: timer, s: 0 },
    v = who.lastOne;
  who.lastOne = p;
  if (!v || t - v.t > 120 || t <= v.t) return;
  p.s = hypot(p.x - v.x, p.y - v.y) / ((t - v.t) / 1000);
  who.swingPath.push(p);
  if (p.s < 8) return; // slow pointing does not cut
  for (const f of [...flyers]) {
    if (f.stands && f.m.scale.x < 1.2) continue;
    const q = f.m.position,
      alt = f.alt[0] || q,
      r = f.kind === 'bomb' ? f.r * 0.8 : f.r * 1.12;
    if (min(spacing(q.x, q.y, v, p), spacing(alt.x, alt.y, v, p)) < r) cut(f, { x: p.x - v.x, y: p.y - v.y }, who);
  }
}

/* ---------- Frame loop ---------- */
function step(dt) {
  timer += dt;
  if (phase === 'running') {
    time += dt;
    if (roster) {
      const rest = Math.ceil(60 - time),
        e = $('.time');
      if (e.textContent !== String(rest)) {
        e.textContent = max(0, rest);
        if (rest <= 5 && rest > 0) api.playSound('tick');
      }
      if (time >= 60) ending();
    }
    if (phase === 'running' && timer > next) {
      wave();
      if (roster) {
        wave();
        next -= 0.15;
      }
    }
  }
  while (wait.length && wait[0].u < timer) {
    const w = wait.shift(),
      x = randomOf(-0.72, 0.72) * state.HW;
    throwUp(w.kind, x, -x * randomOf(0.12, 0.42) + randomOf(-0.8, 0.8), randomOf(1.2, HH - 1.3));
  }
  for (const p of people.values()) rateCombo(p);
  for (const f of [...flyers]) {
    const p = f.m.position;
    if (f.stands) {
      const s = f.m.scale.x;
      f.m.scale.setScalar(s + (1.3 - s) * min(1, dt * 7));
      p.y = -0.2 + sin(timer * 2.2) * 0.14;
      f.m.rotation.set(0.35, timer * 0.9, 0.25);
      continue;
    }
    f.alt.push({ x: p.x, y: p.y, u: timer });
    while (timer - f.alt[0].u > LATE_AT) f.alt.shift();
    f.vy -= G * dt;
    p.x += f.vx * dt;
    p.y += f.vy * dt;
    f.m.rotation.x += f.wx * dt;
    f.m.rotation.z += f.wz * dt;
    if (f.m.userData.spark) f.m.userData.spark.scale.setScalar(0.8 + random() * 0.8);
    if (p.y < BOTTOM_Y && f.vy < 0) {
      scene.remove(f.m);
      flyers.splice(flyers.indexOf(f), 1);
      if (f.kind !== 'bomb' && !f.anyway && phase === 'running') {
        api.playSound('missed');
        api.haptics('nope');
        lose();
      }
    }
  }
  const turn = new T.Quaternion(),
    tipping = new T.Quaternion(),
    Y = new T.Vector3(0, 1, 0),
    Z = new T.Vector3(0, 0, 1);
  for (let i = piecesOf.length - 1; i >= 0; i--) {
    const s = piecesOf[i],
      t = timer - s.u;
    s.vy -= G * 1.15 * dt;
    s.m.position.x += s.vx * dt;
    s.m.position.y += s.vy * dt;
    s.m.quaternion
      .copy(s.basis)
      .multiply(turn.setFromAxisAngle(Y, s.v * 1.3 * (1 - exp(-7 * t))))
      .premultiply(tipping.setFromAxisAngle(Z, s.w * t));
    if (s.m.position.y < BOTTOM_Y - 1) {
      scene.remove(s.m);
      piecesOf.splice(i, 1);
    }
  }
  for (let i = tr.length - 1; i >= 0; i--) {
    const t = tr[i];
    t.l -= dt;
    if (t.l <= 0) {
      tr.splice(i, 1);
      continue;
    }
    t.vy -= G * 1.3 * dt;
    t.x += t.vx * dt;
    t.y += t.vy * dt;
  }
  droplet.count = tr.length;
  tr.forEach((t, i) => {
    const r = t.r * min(1, t.l * 3.5);
    M.makeScale(r, r, r).setPosition(t.x, t.y, t.z);
    droplet.setMatrixAt(i, M);
    droplet.setColorAt(i, tint.set(t.f));
  });
  droplet.instanceMatrix.needsUpdate = true;
  droplet.instanceColor.needsUpdate = true;
  for (const m of spotMarks)
    if (m.visible) {
      m.material.opacity -= dt * 0.085;
      if (m.material.opacity <= 0) m.visible = false;
    }
  if (phase === 'over' && timer > lockUntil && !flyers.some((f) => f.stands)) {
    startMelon();
    $text.innerHTML = t('again');
  }
  wobble = max(0, wobble - dt * 1.9);
  camera.position.x = (random() - 0.5) * wobble;
  camera.position.y = (random() - 0.5) * wobble;
  for (const p of people.values()) drawBlade(p);
  renderer.render(scene, camera);
}
function onResize() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setPixelRatio(min(devicePixelRatio || 1, 1920 / w));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  state.HW = HH * camera.aspect;
}
// Draw everything once in advance, so the first cut does not stutter
onResize();
for (const a of Object.values(MODES)) scene.add(...(a.trial = [halfOf(a, 0), halfOf(a, 1)]));
const pb = bomb();
scene.add(pb);
spotMarks[0].visible = true;
droplet.count = 1;
renderer.render(scene, camera);
for (const a of Object.values(MODES)) scene.remove(...a.trial);
scene.remove(pb);
spotMarks[0].visible = false;
droplet.count = 0;
ready();

export default {
  onPointer: (x, y, t) => pointer(x, y, t),
  onGuestInput: (id, m) => {
    if (m.topic === 'z') pointer(+m.x, +m.y, +m.t, id, !!m.isNew);
  },
  onPlayers() {
    if (phase !== 'running') {
      const alt = roster;
      newPeople();
      if (phase === 'ready' && alt !== roster) $text.innerHTML = roster ? t('startTogether') : t('start');
      report();
    }
  },
  onResize,
  onFrame: step,
  onTap() {
    if (phase === 'over' && timer > lockUntil) {
      const f = flyers.find((q) => q.stands);
      if (f) cut(f, { x: 1, y: 0.35 });
    }
  },
  dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        m?.map?.dispose();
        m?.dispose?.();
      }
    });
    renderer.dispose();
    renderer.forceContextLoss();
    stage.innerHTML = '';
  },
  _debug: {
    people,
    get time() {
      return time;
    },
    set time(z) {
      time = z;
    },
    flyers,
    throwUp,
    start,
    get points() {
      return points;
    },
    get phase() {
      return phase;
    },
    get hearts() {
      return hearts;
    },
    get HW() {
      return state.HW;
    },
    HH,
    canvas: renderer.domElement,
  },
};
