// Where everything stands. The pose comes from the phone, see phone/index.js.
import { t } from '@console/i18n';
import GAMES from '@console/games';
import { $, clamp, emit, mix } from './bridge.js';
import { cards, labels, lineup, playedCount, scenes } from './lineup.js';
import { avatar, figure, gaze } from './avatar-view.js';
import { right } from './bar.js';
import { cursor } from './pointer.js';
import { hovered, peekEnd } from './index.js';
import { stage, suspendedGame } from './game-runner.js';
import { state } from './state.js';

/* ---------- Pose: comes from the phone, see phone/index.js ---------- */
export const pose = { place: 0, open: 0, rosterView: 0 },
  target = { place: 0, open: 0, rosterView: 0 };
export let W = 1;
export let H = 1;
export let CARD = 1;
let closeUp = 0;
export const greeting = {};
export function measure() {
  W = innerWidth;
  H = innerHeight;
  CARD = Math.min(W * 0.56, H * 0.98);
  document.body.style.setProperty('--b', CARD + 'px');
  greeting.wideness = $('greeting').offsetWidth;
  avatar?.onResize(W, H, Math.min(devicePixelRatio || 1, 1920 / W));
  (state.activeGame || suspendedGame?.runtime)?.onResize?.();
  state.idle = false;
  layOut(1);
}

const easeOut = (x) => 1 - (1 - clamp(x, 0, 1)) ** 4,
  ease = (x) => {
    x = clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  };
const show = (e, viewOf, form) => {
  e.style.visibility = viewOf > 0.004 ? 'visible' : 'hidden';
  if (viewOf > 0.004) {
    e.style.opacity = viewOf.toFixed(3);
    if (form !== undefined) e.style.transform = form;
  }
};
export function layOut(dt) {
  const { place: o, open: g, rosterView } = pose,
    whether = Math.max(0, o),
    R = lineup.length,
    where = (id) => lineup.indexOf(id),
    U = clamp(rosterView, 0, 1),
    I = clamp(-o, 0, 1),
    an1 = easeOut((state.switchOn - 1.25) / 1),
    full = Math.max(W / CARD, H / (CARD * 0.5625)) * 1.002;
  let movable = false;
  // feedShot: 1 while the game displaces the world. On start the card grows directly, the way back goes through the pause.
  const feedShot = state.wasOpen ? clamp(g * 2, 0, 1) : ease(g),
    stageReady = (1 - clamp(U * 1.7, 0, 1)) * (1 - clamp(I * 1.35, 0, 1)) * (1 - clamp(feedShot * 1.5, 0, 1)) * an1;
  scenes.forEach((e, i) => {
    const w = where(GAMES[i].id),
      d = w < 0 ? 9 : w - whether,
      a = Math.abs(d);
    show(
      e,
      stageReady * clamp(1.12 - a * 1.12, 0, 1),
      `translate3d(${(d * W * 0.1 + I * W * 0.35).toFixed(1)}px, 0, 0) scale(${(1 + (1 - an1) * 0.06).toFixed(4)})`,
    );
  });
  show($('history'), stageReady);
  $('darkness').style.opacity = Math.max(U * 0.66, feedShot * 0.62) * (1 - I);
  labels.forEach((e, i) => {
    const w = where(GAMES[i].id),
      d = w < 0 ? 9 : w - whether,
      a = Math.abs(d);
    show(
      e,
      stageReady * clamp(1 - a * 2.1, 0, 1),
      `translate3d(${(d * W * 0.2 + I * W * 0.5).toFixed(1)}px, ${((1 - an1) * H * 0.05 - U * H * 0.14).toFixed(1)}px, 0)`,
    );
  });
  // All games fit next to each other. The front card is a little wider, the others move closer together for it.
  const gap = 0.016,
    narrow = Math.min(0.14, (0.9 - 0.05 - gap * (R - 1) - (playedCount ? 0.016 : 0)) / R);
  let screenEdge = W * 0.05;
  const slot = lineup.map((id, i) => {
    const closeBy = 1 - Math.min(1, Math.abs(i - whether)),
      b = W * (narrow + closeBy * 0.05),
      x = screenEdge + b / 2;
    screenEdge += b + W * (gap + (playedCount && i === playedCount - 1 ? 0.016 : 0));
    return { x, y: H * 0.925 - b * 0.28125, s: b / CARD, closeBy };
  });
  const rt = stageReady,
    title = playedCount ? t('home.lastPlayed') : t('home.yourGames');
  if ($('rowHeading').textContent !== title) $('rowHeading').textContent = title;
  show(
    $('rowHeading'),
    rt,
    `translate3d(${(I * W * 0.5).toFixed(1)}px, ${(H * 0.925 - W * (narrow + 0.05) * 0.5625 - W * 0.038 + (1 - an1) * H * 0.05).toFixed(1)}px, 0)`,
  );
  const vr = clamp(U * 1.7 - 0.5, 0, 1),
    lg0 = 1 - clamp(feedShot * 2, 0, 1);
  show($('roster'), vr, `translate3d(0, ${((1 - U) * H * 0.42).toFixed(1)}px, 0)`);
  for (const k of cards) {
    const w = where(k.id),
      a = slot[w] || { x: W / 2, y: H * 1.3, s: 0.2, closeBy: 0 };
    let x = a.x + I * W * (1 + Math.max(0, w) * 0.06),
      y = a.y + (1 - an1) * H * 0.4 - U * H * 0.2,
      s = a.s;
    const viewOf = clamp(1 - U * 1.7, 0, 1);
    // under the pointer the card lifts
    const hz = k === hovered ? 1 : 0;
    if (k.lift !== hz || k.liftV) {
      k.liftV += ((hz - k.lift) * 420 - k.liftV * 30) * dt;
      k.lift += k.liftV * dt;
      if (Math.abs(hz - k.lift) < 0.002 && Math.abs(k.liftV) < 0.02) {
        k.lift = hz;
        k.liftV = 0;
      }
      movable = true;
    }
    s *= 1 + k.lift * 0.08;
    const playing = k.id === state.gameId && g > 0,
      halted = k.id === suspendedGame?.id,
      pitchDeg = halted ? 0 : Math.max(clamp(k.lift, 0, 1), cursor.here * 0.7);
    let grad = 0; // while pointing all cards tilt towards the cursor
    if (playing) {
      const px = W * 0.335,
        py = H * 0.51,
        ps = (W * 0.56) / CARD;
      if (state.wasOpen) {
        if (g >= 0.5) {
          const t = ease((g - 0.5) * 2) * 0.4 + (g - 0.5) * 1.2;
          x = mix(px, W / 2, t);
          y = mix(py, H / 2, t);
          s = mix(ps, full, t);
          grad = clamp((g - 0.86) / 0.14, 0, 1);
        } else {
          const t = ease(g * 2);
          x = mix(x, px, t);
          y = mix(y, py, t);
          s = mix(s, ps, t);
        }
      } else {
        const t = ease(g) * 0.4 + g * 0.6;
        x = mix(x, W / 2, t);
        y = mix(y, H / 2, t);
        s = mix(s, full, t);
        grad = clamp((g - 0.86) / 0.14, 0, 1);
      }
    }
    const here =
      x - CARD * s * 0.56 < W && x + CARD * s * 0.56 > 0 && y - CARD * s * 0.4 < H && (viewOf > 0.01 || playing);
    k.e.style.visibility = here ? 'visible' : 'hidden';
    if (halted) stage.style.visibility = here ? 'visible' : 'hidden';
    if (!here) continue;
    k.x = x;
    k.y = y;
    k.s = s;
    k.e.style.transform =
      `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(5)})` +
      (pitchDeg > 0.01 && !playing
        ? ` perspective(${CARD * 2.4}px) rotateX(${(k.rx * pitchDeg).toFixed(2)}deg) rotateY(${(k.ry * pitchDeg).toFixed(2)}deg)`
        : '');
    k.e.style.zIndex = playing ? 5 : k.lift > 0.02 ? 4 : 3;
    k.e.style.opacity = playing
      ? 1
      : (mix(GAMES[k.i].playable ? 0.72 : 0.42, 1, a.closeBy) * (1 - clamp(feedShot * 1.6, 0, 1)) * viewOf).toFixed(3);
    k.ring.style.opacity = playing ? 0 : Math.max(clamp(k.lift, 0, 1), a.closeBy).toFixed(3);
    const round = playing ? 3 * (1 - grad) : 3;
    if (round !== k.roundish) {
      k.roundish = round;
      k.frameBox.style.borderRadius = round.toFixed(3) + 'vw';
    }
    // The running game lies exactly on its card and turns into it while shrinking
    if ((playing && state.activeGame) || halted) {
      const m = (CARD * s) / W;
      stage.style.transform = `translate3d(${(x - (W * m) / 2).toFixed(2)}px, ${(y - (H * m) / 2).toFixed(2)}px, 0) scale(${m.toFixed(5)})`;
      stage.style.borderRadius = ((round * s * W) / 100 / m).toFixed(1) + 'px';
      stage.style.opacity = halted
        ? k.e.style.opacity
        : state.seamless
          ? 1
          : (state.done * clamp(g * 5 - 0.6, 0, 1)).toFixed(3);
    }
  }
  const pt = state.wasOpen ? clamp(1 - Math.abs(g - 0.5) * 4.5, 0, 1) : 0;
  show($('pauseText'), pt, `translate3d(${((1 - pt) * W * 0.03).toFixed(1)}px, 0, 0)`);
  // Self: the figure jumps in as soon as its side prevails. While editing the text makes room for the camera.
  const actual = I > 0.5;
  if (actual && !state.wasSelf && avatar) {
    peekEnd();
    avatar.f.jumpIn();
    avatar.lookAround(gaze);
    emit({ topic: 'soundKit', name: 'entrance' });
    state.landed = false;
  }
  state.wasSelf = actual;
  closeUp += ((gaze === 'everything' ? 0 : 1) - closeUp) * (1 - Math.exp(-dt * 9));
  if (I > 0 && Math.abs((gaze === 'everything' ? 0 : 1) - closeUp) > 0.002) movable = true;
  show(
    figure,
    avatar ? Math.max(clamp(I * 3 - 1.2, 0, 1), vr * lg0, state.peeking ? clamp(state.peek * 3, 0, 1) : 0) : 0,
    U > 0
      ? `translate3d(0, ${((1 - U) * H * 0.3).toFixed(1)}px, 0)`
      : state.peeking
        ? `translate3d(0, ${((1 - state.peek) * H * 0.5).toFixed(1)}px, 0)`
        : 'none',
  );
  show(
    $('selfText'),
    clamp(I * 2 - 1, 0, 1) * (1 - closeUp),
    `translate3d(${((1 - I) * W * -0.3 + closeUp * W * 0.06).toFixed(1)}px, 0, 0)`,
  );
  // bar
  const v = clamp(1 - U * 2.6, 0, 1) * clamp(1 - I * 2.5, 0, 1),
    w = 1 - easeOut((state.switchOn - 1.1) / 0.9),
    gs = 1 + w * 1.5,
    gx = w * (W / 2 - W * 0.05 - (greeting.wideness * gs) / 2),
    gy = w * (H * 0.47 - H * 0.05 - W * 0.02 * gs),
    lg = clamp(1 - feedShot * 2, 0, 1) * clamp(1 - U * 2, 0, 1);
  show($('bar'), lg);
  $('greeting').style.opacity = v * clamp(state.switchOn / 0.45, 0, 1);
  $('greeting').style.transform =
    `translate3d(${gx.toFixed(1)}px, ${(gy - (1 - v) * W * 0.016).toFixed(1)}px, 0) scale(${gs.toFixed(4)})`;
  if (state.switchOn < 2.8) right.style.opacity = clamp((state.switchOn - 1.6) / 0.6, 0, 1);
  return movable;
}
