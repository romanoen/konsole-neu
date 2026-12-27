import { translatePage } from '@console/i18n';
import GAMES from '@console/games';
import { $, clamp, emit, numberOf, quiet, radio } from './bridge.js';
import { cards, labels, lineup, playClip, running, sceneVideo, showLineup } from './lineup.js';
import { onRoster, playerOfConnection, tell, welcomeAll } from './party.js';
import { avatar, figure, gaze, loadAvatar, newAvatar } from './avatar-view.js';
import { CARD, H, W, layOut, measure, pose, target } from './layout.js';
import { battery, name, timeOfDay } from './bar.js';
import { logFrame } from './frame-log.js';
import { steady } from './steady-clock.js';
import { center, cursor, magnet, trail } from './pointer.js';
import { api, finishGame, launchGame, loading, pauseGame, resumeGame, stage, suspendedGame } from './game-runner.js';
import { state } from './state.js';

translatePage();

/* ---------- Pointing ---------- */
export let hovered = null;
const history = [];
const cardUnderPointer = () => cards.find((k) => k.id === magnet.f) || null;
function setHovered(k) {
  if (k === hovered) return;
  hovered = k;
  emit({ topic: 'hover', id: k ? k.id : null });
}
// The hand twitches when letting go. So the selection stays with what was under the cursor shortly before.
function pointEnd() {
  if (!state.pointing) return;
  const k = history[0]?.[1] || hovered;
  state.pointing = false;
  state.startCard = null;
  state.axes = null;
  if (k) emit({ topic: 'picked', id: k.id });
  state.idle = false;
}
// The figure jumps up behind the row and follows the cursor with its eyes
function peekStart() {
  if (state.peeking || !avatar || state.wasSelf) return;
  state.peeking = true;
  figure.classList.add('peeking');
  avatar.placeAt(-0.37);
  avatar.lookAround('peek', true);
  avatar.f.jumpIn();
}
export function peekEnd() {
  if (!state.peeking) return;
  state.peeking = false;
  state.peek = 0;
  figure.classList.remove('peeking');
  avatar.placeAt(0.21);
  avatar.lookAround(gaze, true);
  avatar.f.gazeAt(0, 0);
}
function wobble(k) {
  k.frameBox.animate(
    [
      { transform: 'none' },
      { transform: 'translateX(-2.5%)' },
      { transform: 'translateX(2%)' },
      { transform: 'translateX(-1%)' },
      { transform: 'none' },
    ],
    { duration: 340 },
  );
}

/* ---------- Sparks, pointer, frame loop ---------- */
const sparkCanvas = $('trail'),
  paper = sparkCanvas.getContext('2d'),
  SPARK_COLORS = ['#ffd84a', '#ffffff', '#ff7a1a', '#41d6ee'],
  sparkList = [];
export function sparks(x, y, n, k) {
  if (quiet) return;
  for (let i = 0; i < n && sparkList.length < 60; i++) {
    const a = Math.random() * 6.283,
      v = (0.12 + Math.random() * 0.5) * W * 0.3 * k;
    sparkList.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      r: (0.003 + Math.random() * 0.006) * W,
      d: Math.random() * 6,
      l: 1,
      s: 1.4 + Math.random() * 1.1,
      f: SPARK_COLORS[i % 4],
    });
  }
}
let lastFrame = performance.now(),
  wipe = false;
function frame(now) {
  requestAnimationFrame(frame);
  now = steady(now);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.activeGame && pose.open > 0.999 && target.open > 0.999) {
    if (state.done < 1) {
      state.wasOpen = true;
      state.done = Math.min(1, state.done + dt * 5);
      state.seamless = state.done === 1;
      layOut(dt);
      if (state.done === 1) {
        document.body.classList.add('playing');
        stage.style.transform = 'none';
        stage.style.borderRadius = '0';
      }
    }
    // Back from the start screen: count down briefly first, so there is time to get into position
    if (state.countingDown > 0) {
      state.countingDown -= dt;
      const n = Math.ceil(state.countingDown / 0.7),
        e = $('countdownBox');
      e.classList.toggle('isOn', n > 0);
      if (n > 0 && e.textContent !== String(n)) {
        e.textContent = n;
        e.classList.remove('isNew');
        void e.offsetWidth;
        e.classList.add('isNew');
        emit({ topic: 'haptics', effect: 'jolt', strength: 0.8 });
        emit({ topic: 'soundKit', name: 'tick' });
      }
      if (state.countingDown > 0) return;
      e.textContent = '';
    }
    const start = performance.now(),
      { activeGame, gameId } = state;
    activeGame.onFrame(dt, now);
    return logFrame(start, gameId, activeGame, performance.now() - start);
  }
  $('countdownBox').classList.remove('isOn');
  if (document.body.classList.contains('playing')) document.body.classList.remove('playing');
  let movable = false;
  if (state.awake && state.switchOn < 2.8) {
    if (state.switchOn === 0) emit({ topic: 'soundKit', name: 'start' });
    state.switchOn += dt;
    movable = true;
  }
  for (const k of ['place', 'open', 'rosterView'])
    if (pose[k] !== target[k]) {
      pose[k] += (target[k] - pose[k]) * (1 - Math.exp(-dt * 42));
      if (Math.abs(target[k] - pose[k]) < 0.0006) pose[k] = target[k];
      movable = true;
    }
  if (state.gameId && !state.activeGame && !loading && pose.open > 0.999) launchGame(state.gameId).catch(() => {});
  if (state.expectAim && pose.open > 0.985 && state.gameId) center(); // when the game fills the screen the phone points at the TV
  const k = 1 - Math.exp(-dt * 45);
  const [mx, my] = magnet.pull(
    cursor.zx,
    cursor.zy,
    !state.pointing ? [] : cards.map((q) => ({ id: q.id, x: q.x, y: q.y, b: CARD * q.s, h: CARD * q.s * 0.5625 })),
    dt,
  );
  cursor.x += (mx - cursor.x) * k;
  cursor.y += (my - cursor.y) * k;
  cursor.pressure *= Math.exp(-dt * 9);
  const active = state.pointing && state.axes && !state.gameId && pose.rosterView < 0.1 && pose.place > -0.1;
  cursor.here += ((active ? 1 : 0) - cursor.here) * Math.min(1, dt * 14);
  setHovered(active ? cardUnderPointer() : null);
  history.push([now, hovered]);
  while (now - history[0][0] > 90) history.shift();
  if (cursor.here > 0.02)
    for (const q of cards) {
      q.ry = clamp((cursor.x - q.x) / (CARD * q.s), -1, 1) * 14;
      q.rx = clamp((q.y - cursor.y) / (H * 0.4), -1, 1) * 12;
    }
  if (active) peekStart();
  if (state.peeking) {
    state.peek += ((active ? 1 : 0) - state.peek) * (1 - Math.exp(-dt * 14));
    avatar.f.gazeAt(
      clamp((cursor.x - W * 0.87) / W, -0.8, 0.13) * 1.1,
      clamp((H * 0.5 - cursor.y) / H, -0.5, 0.5) * 0.9,
    );
    if (!active && state.peek < 0.04) peekEnd();
  }
  if (movable || !state.idle || hovered || cursor.here > 0.02 || state.peeking) state.idle = !layOut(dt) && !movable;
  if (state.wasSelf && avatar) {
    avatar.picture(dt);
    if (!state.landed && avatar.f.landed) {
      state.landed = true;
      const x = W * 0.29,
        y = H * 0.9;
      sparks(x, y, 30, 0.8);
      emit({ topic: 'haptics', effect: 'strong' });
      setTimeout(() => avatar.f.waveHand(), 380);
    }
  } else if (avatar && pose.place < -0.3) avatar.picture(dt);
  else if (avatar && pose.rosterView > 0.02 && !state.gameId) avatar.imageGroup(dt);
  else if (state.peeking) avatar.picture(dt);
  // on the stage the picture only comes alive if you stay for two seconds
  {
    state.stillFor = movable ? 0 : state.stillFor + dt;
    const n = clamp(Math.round(pose.place), 0, lineup.length - 1),
      start = pose.open < 0.02 && pose.rosterView < 0.02 && pose.place >= 0;
    if (start && state.stillFor > 2 && state.switchOn > 2.8) playClip(sceneVideo, `games/${lineup[n]}/preview.mp4`);
    else if (running && (movable || !start)) playClip(null);
  }
  const what = sparkList.length || cursor.here > 0.02;
  if (what || wipe) {
    const d = Math.min(devicePixelRatio || 1, 1920 / W);
    if (sparkCanvas.width !== Math.round(W * d)) {
      sparkCanvas.width = Math.round(W * d);
      sparkCanvas.height = Math.round(H * d);
    }
    paper.setTransform(d, 0, 0, d, 0, 0);
    paper.clearRect(0, 0, W, H);
    wipe = what;
  }
  for (let i = sparkList.length - 1; i >= 0; i--) {
    const t = sparkList[i];
    t.l -= dt * t.s;
    if (t.l <= 0) {
      sparkList.splice(i, 1);
      continue;
    }
    t.vx *= Math.exp(-dt * 2.4);
    t.vy = t.vy * Math.exp(-dt * 2.4) + dt * H * 0.35;
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    t.d += dt * 3;
    const r = t.r * Math.sqrt(t.l);
    paper.fillStyle = t.f;
    paper.globalAlpha = Math.min(1, t.l * 1.6);
    paper.beginPath();
    for (let j = 0; j < 8; j++) {
      const a = t.d + (j * Math.PI) / 4,
        q = j % 2 ? r * 0.36 : r;
      paper.lineTo(t.x + Math.cos(a) * q, t.y + Math.sin(a) * q);
    }
    paper.fill();
    paper.globalAlpha = 1;
  }
  if (cursor.here > 0.02) {
    const R = W * 0.0135 * cursor.here;
    trail.push([cursor.x, cursor.y]);
    if (trail.length > 14) trail.shift();
    paper.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      paper.strokeStyle = `rgba(255,216,74,${(i / trail.length) * 0.6})`;
      paper.lineWidth = (R * 1.2 * i) / trail.length;
      paper.beginPath();
      paper.moveTo(...trail[i - 1]);
      paper.lineTo(...trail[i]);
      paper.stroke();
    }
    if (cursor.pressure > 0.03) {
      paper.strokeStyle = `rgba(255,255,255,${cursor.pressure})`;
      paper.lineWidth = R * 0.4;
      paper.beginPath();
      paper.arc(cursor.x, cursor.y, R * (1 + (1 - cursor.pressure) * 4), 0, 7);
      paper.stroke();
    }
    const r = R;
    paper.beginPath();
    paper.arc(cursor.x, cursor.y, r, 0, 7);
    paper.fillStyle = '#ff7a1a';
    paper.fill();
    paper.lineWidth = R * 0.34;
    paper.strokeStyle = '#fff';
    paper.stroke();
    paper.lineWidth = R * 0.12;
    paper.strokeStyle = '#0c2a54';
    paper.beginPath();
    paper.arc(cursor.x, cursor.y, r + R * 0.23, 0, 7);
    paper.stroke();
  }
}
measure();
name();
timeOfDay();
setInterval(timeOfDay, 5000);
addEventListener('resize', measure);
requestAnimationFrame(frame);
loadAvatar().catch(() => {});

/* ---------- Messages from the phone ---------- */
window.receive = (m) => {
  if (m.topic === 'pose') {
    target.place = m.place;
    target.open = m.open;
    target.rosterView = m.rosterView || 0;
    if (m.directly) state.wasOpen = false;
    if (m.immediately) {
      Object.assign(pose, target);
      if (pose.open || pose.place < 0) state.switchOn = 9;
      state.awake = true;
      layOut(1);
    }
  }
  if (m.topic === 'name') name(m.name);
  if (m.topic === 'battery') battery(m);
  if (m.topic === 'avatar') newAvatar(m);
  if (m.topic === 'lineup') showLineup(m);
  if (m.topic === 'roster') onRoster(m);
  if (m.topic === 'welcomeAll') welcomeAll(m.id);
  if (m.topic === 'pointer') pointer(m.v, m.t);
  if (m.topic === 'recenter') {
    center();
    state.automatic = false;
    state.magnetOffUntil = performance.now() + 900;
    const e = $('focusFrame');
    e.classList.remove('isOn');
    void e.offsetWidth;
    e.classList.add('isOn');
  }
  if (m.topic === 'heat') {
    api.heat = m;
    (state.activeGame || suspendedGame?.runtime)?.onEnergy?.(m);
  } // Phone hot or in low power mode: games that can do so draw more economically
  if (m.topic === 'tvName') {
    api.tv = m.name;
    (state.activeGame || suspendedGame?.runtime)?.onTv?.(m.name);
  } // Which TV is it? Games can remember its delay
  if (m.topic === 'expectAim') {
    state.axes = null;
    state.latest = [];
    state.expectAim = state.automatic = true;
  }
  if (m.topic === 'leaving') {
    state.expectAim = false;
    state.axes = null;
  }
  if (m.topic === 'cursorMode') {
    if (m.isOn) {
      state.pointing = true;
      state.axes = null;
      state.startCard = m.id;
      history.length = 0;
      magnet.reset();
    } else pointEnd();
  }
  if (m.topic === 'suspend') pauseGame();
  if (m.topic === 'tell') tell(m.text);
  if (m.topic === 'game') {
    $('toast').classList.remove('isOn');
    api.again = false;
    if (m.resume && suspendedGame?.id === m.id) resumeGame(m);
    else {
      if (state.activeGame || suspendedGame) finishGame();
      state.gameId = m.id;
      state.wasOpen = false;
    }
    $('pauseText').lastChild.textContent = GAMES[numberOf(m.id)].name;
    state.idle = false;
  }
  if (m.topic === 'restart' && state.activeGame) {
    api.again = true;
    state.activeGame.dispose();
    state.activeGame = null;
    state.done = 0;
    state.idle = false;
  }
  if (m.topic === 'gameOver') {
    finishGame();
    state.idle = false;
  }
  if (m.topic === 'soon') {
    wobble(cards[numberOf(m.id)]);
    labels[numberOf(m.id)].lastChild.animate(
      [
        { transform: 'none' },
        { transform: 'translateX(-1vw)' },
        { transform: 'translateX(.8vw)' },
        { transform: 'none' },
      ],
      { duration: 340 },
    );
  }
  if (suspendedGame && m.topic === 'gameMessage') suspendedGame.runtime.onMessage?.(m.m, m.from || 'self');
  if (state.activeGame) {
    if (m.topic === 'gameMessage') state.activeGame.onMessage?.(m.m, m.from || 'self');
    if (m.topic === 'guest' && playerOfConnection[m.id] && pose.open > 0.98)
      state.activeGame.onGuestInput?.(playerOfConnection[m.id], m.m);
    if (m.topic === 'tap') state.activeGame.onTap?.();
  }
};
if (radio) {
  radio.onmessage = (e) => {
    if (e.data.sender === 'phone') {
      if (e.data.topic === 'phone-here') emit({ topic: 'tv-here' });
      else receive(e.data);
    }
  };
  addEventListener('pagehide', () => emit({ topic: 'tv-gone' }));
}
emit({ topic: 'tv-here' });
