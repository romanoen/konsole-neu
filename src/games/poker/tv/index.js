// Poker on the TV: table, opponents, chips. Your cards only go to the phone, see phone/index.js.
import { t } from '@console/i18n';
import { api, stage } from '@console/game';
import T from '@console/three';
import { Table, ponder, valuesOf } from '../shared/rules.js';
import { handName } from '../shared/hand-names.js';
import {
  $badge,
  $bet,
  $info,
  $speech,
  $topf,
  BLIND_BET,
  PEOPLE,
  PI,
  PLACE,
  POT,
  SELF,
  STAFF,
  alone,
  cos,
  max,
  min,
  putDown,
  random,
  seat,
  sin,
} from './people.js';
import { camera, renderer, scene } from './room.js';
import { frontMat, hands, plank, rear } from './cards.js';
import { button, pile, stake, tidyUp } from './chips.js';
import { changeOutfit, figures } from './figures.js';
import { call, money, nameTag, newDeck, onTurn, ongoing, plane, rideTo, softEdge, speech, steps } from './moves.js';
import { state } from './state.js';

/* ---------- Flow ---------- */
export let table;
export let readout = [];
let placed = [0, 0, 0, 0];
let inPot = 0;
let openBoard = [];
let phase = 'playing';
const on = (i, m) => {
    if (seat[i]) api.sendToPhone(m, seat[i]);
  },
  phone = (m) => seat.forEach((_, i) => on(i, m)),
  sense = (i, effect) => {
    if (i === SELF) api.haptics(effect);
    else on(i, { type: 'haptics', effect });
  };
function showBet(i, isNew) {
  const from = placed[i],
    [x, z] = BLIND_BET[i];
  placed[i] = isNew;
  const alt = stake[i],
    g = (stake[i] = pile(isNew));
  const p = PLACE[i],
    sx = p.x * 0.92,
    sz = i === 0 ? 3.6 : p.z;
  api.playSound('chips');
  if (i === SELF) g.position.set(0, 0, 5);
  rideTo(
    0.34,
    (k) => {
      g.position.set(sx + (x - sx) * k, sin(k * PI) * 0.9, sz + (z - sz) * k);
    },
    { finished: () => tidyUp(alt) },
  );
  $bet[i].textContent = money(isNew);
  $bet[i].classList.add('isOn');
}
export const hostName = () => (api.players?.() ?? []).find((s) => s.id === 'self')?.name || t('host');
function handLabel(i) {
  const k = table.player[i].cards;
  return k.length ? handName(valuesOf([...k, ...openBoard])) : '';
}
function playSound(e) {
  for (const x of e) {
    if (x.kind === 'hand')
      plane(0.1, () => {
        state.tempo = 1;
        openBoard = [];
        for (const k of plank) k.g.visible = false;
        for (const h of hands) for (const k of h) k.g.visible = false;
        tidyUp(state.pot);
        state.pot = null;
        inPot = 0;
        $topf.classList.remove('isOn');
        $badge.forEach((s) => s.classList.remove('folded', 'victory'));
        figures.forEach((f) => {
          if (f) f.mood = 0;
        });
        table.player.forEach((_, i) => newDeck(i));
        table.player.forEach((_, i) => nameTag(i));
        $info.textContent = t('handInfo', { number: x.nr, small: x.blind / 2, big: x.blind });
        const a = button.position.clone(),
          b = [
            [-1.25, 2.35],
            [-3.6, -0.95],
            [0.95, -2.15],
            [3.6, -0.95],
          ][x.dealer];
        rideTo(0.5, (k) =>
          button.position.set(a.x + (b[0] - a.x) * k, 0.08 + sin(k * PI) * 0.5, a.z + (b[1] - a.z) * k),
        );
        phone({ type: 'isNew', nr: x.nr });
      });
    if (x.kind === 'blind')
      plane(0.35, () => {
        readout[x.i] -= x.betAmount;
        nameTag(x.i);
        newDeck(x.i);
        showBet(x.i, x.betAmount);
      });
    if (x.kind === 'dealOut')
      plane(1.15, () => {
        let n = 0;
        for (let r = 0; r < 2; r++)
          for (let q = 1; q <= 4; q++) {
            const i = (table.dealer + q) % 4;
            if (!table.player[i].cards.length) continue;
            const k = hands[i][r],
              p = PLACE[i],
              sideways = cos(p.w),
              lengthwise = sin(p.w),
              startAt = (r - 0.5) * 0.62,
              zx = p.x * 0.93 + startAt * sideways,
              zz = p.z * 0.98 + startAt * -lengthwise,
              d = n++ * 0.09;
            k.a.material = rear;
            k.open = 0;
            k.s = i ? 0.66 : 0.78;
            rideTo(
              0.32,
              (t) => {
                k.g.visible = true;
                k.x = zx * t;
                k.z = -1.6 + (zz + 1.6) * t;
                k.y = sin(t * PI) * 0.6 + r * 0.03;
                k.w = (1 - t) * 4 + p.w + (r - 0.5) * -0.16;
                k.placeBall();
              },
              { towards: d },
            );
            plane0(d, () => api.playSound('card'));
          }
        seat.forEach((_, i) => {
          if (table.player[i].cards.length) on(i, { type: 'cards', cards: table.player[i].cards, text: handLabel(i) });
        });
      });
    if (x.kind === 'actionFor')
      plane(x.what === 'folds' ? 0.45 : 0.6, () => {
        onTurn(-1);
        const s = x.betAmount || 0;
        if (x.what === 'folds') {
          $badge[x.i].classList.add('folded');
          for (const k of hands[x.i]) {
            const a = [k.x, k.z, k.w];
            rideTo(
              0.4,
              (t) => {
                k.x = a[0] * (1 - t);
                k.z = a[1] + (-1.9 - a[1]) * t;
                k.w = a[2] + t * 3;
                k.y = sin(t * PI) * 0.4;
                k.placeBall();
              },
              {
                finished: () => {
                  k.g.visible = false;
                },
              },
            );
          }
          api.playSound('card');
          if (seat[x.i]) {
            on(x.i, { type: 'waitFor', text: t('folded'), out: true });
            if (seat.every((s, i) => !s || table.player[i].folded)) state.tempo = 2.4;
          }
        } else if (x.what === 'checks') api.playSound('knock');
        if (s > placed[x.i]) {
          readout[x.i] -= s - placed[x.i];
          nameTag(x.i);
          newDeck(x.i);
          showBet(x.i, s);
        }
        speech(
          x.i,
          {
            folds: t('says.folds'),
            checks: t('says.checks'),
            calls: t('says.calls'),
            raises: t('says.raises', { amount: money(s) }),
            allIn: t('says.allIn'),
          }[x.what],
        );
        if (x.what === 'allIn')
          call(t('says.allIn'), x.i === SELF ? (alone() ? '' : hostName()) : PEOPLE[x.i].name, 1500);
      });
    if (x.kind === 'collect')
      plane(0.55, () => {
        placed.forEach((b, i) => {
          if (!b) return;
          inPot += b;
          placed[i] = 0;
          $bet[i].classList.remove('isOn');
          const g = stake[i],
            a = g.position.clone();
          stake[i] = null;
          rideTo(0.38, (k) => g.position.set(a.x + (POT[0] - a.x) * k, sin(k * PI) * 0.35, a.z + (POT[1] - a.z) * k), {
            finished: () => tidyUp(g),
          });
        });
        const value = inPot;
        rideTo(0.01, () => {}, {
          towards: 0.36,
          finished: () => {
            tidyUp(state.pot);
            state.pot = pile(value);
            state.pot.position.set(POT[0], 0, POT[1]);
            $topf.textContent = t('potAmount', { amount: money(value) });
            $topf.classList.add('isOn');
            api.playSound('chips');
          },
        });
      });
    if (x.kind === 'plank')
      plane(x.isNew === 3 ? 1.35 : 0.95, () => {
        openBoard = x.cards;
        const startAt = x.cards.length - x.isNew;
        for (let i = startAt; i < x.cards.length; i++) {
          const k = plank[i],
            zx = (i - 2) * 1.1,
            d = (i - startAt) * 0.14;
          k.a.material = frontMat(x.cards[i]);
          k.s = 0.98;
          k.open = 0;
          rideTo(
            0.36,
            (t) => {
              k.g.visible = true;
              k.x = zx * t;
              k.z = -2.4 + (0.28 + 2.4) * t;
              k.y = sin(t * PI) * 0.7;
              k.w = (1 - t) * 3;
              k.placeBall();
            },
            { towards: d },
          );
          rideTo(
            0.34,
            (t) => {
              k.open = t;
              k.y = sin(t * PI) * 0.6;
              k.placeBall();
            },
            { towards: 0.42 + d * 1.3 },
          );
          plane0(0.42 + d * 1.3, () => api.playSound('card'));
        }
        seat.forEach((_, i) => {
          if (!table.player[i].folded) on(i, { type: 'plank', cards: x.cards, text: handLabel(i) });
        });
      });
    if (x.kind === 'pointing')
      plane(1.7, () => {
        state.tempo = min(state.tempo, 1.4);
        x.who.forEach((w, n) =>
          w.cards.forEach((c, r) => {
            const k = hands[w.i][r];
            k.a.material = frontMat(c);
            const a = [k.x, k.z, k.w],
              p = PLACE[w.i],
              zx = w.i === 1 ? -3.75 : w.i === 3 ? 3.75 : 0,
              zz = w.i === 0 ? 2.2 : w.i === 2 ? -2.15 : -0.1;
            rideTo(
              0.42,
              (t) => {
                k.open = t;
                k.x = a[0] + (zx + (r - 0.5) * 0.74 - a[0]) * t;
                k.z = a[1] + (zz - a[1]) * t;
                k.w = a[2] * (1 - t);
                k.y = sin(t * PI) * 0.7 + r * 0.02;
                k.s = 0.74;
                k.placeBall();
              },
              { towards: n * 0.25 + r * 0.08 },
            );
            if (!r)
              plane0(n * 0.25, () => {
                api.playSound('card');
                speech(w.i, handName(w.hand), 3200);
              });
          }),
        );
      });
    if (x.kind === 'win')
      plane(2.5, () => {
        onTurn(-1);
        const self = x.winners.find((g) => g.i === SELF),
          n = x.winners;
        for (const g of n) {
          $badge[g.i].classList.add('victory');
          const h = pile(g.betAmount),
            p = PLACE[g.i];
          h.position.set(POT[0], 0, POT[1]);
          rideTo(
            0.6,
            (k) => h.position.set(POT[0] + (p.x * 0.95 - POT[0]) * k, sin(k * PI) * 0.8, POT[1] + (p.z - POT[1]) * k),
            {
              towards: 0.25,
              finished: () => {
                tidyUp(h);
                readout[g.i] += g.betAmount;
                nameTag(g.i);
                newDeck(g.i);
              },
            },
          );
        }
        tidyUp(state.pot);
        state.pot = null;
        $topf.classList.remove('isOn');
        figures.forEach((f, i) => {
          if (f) f.mood = n.some((g) => g.i === i) ? 1 : table.player[i].gone ? -1 : -0.35;
        });
        call(
          n.length > 1
            ? t('win.shared')
            : self
              ? alone()
                ? t('win.you')
                : t('win.name', { name: hostName() })
              : t('win.name', { name: PEOPLE[n[0].i].name }),
          (x.hand ? handName(x.hand) + ', ' : '') +
            t('chips', { amount: money(n.reduce((a, g) => a + g.betAmount, 0)) }),
          2400,
        );
        api.playSound(self ? 'win' : 'chips');
        seat.forEach((_, i) => {
          const g = n.find((q) => q.i === i);
          if (g) sense(i, 'perfect');
          on(i, {
            type: 'waitFor',
            text: g
              ? t('win.yours', { amount: money(g.betAmount) })
              : t('win.hand', { name: n[0].i === SELF ? hostName() : PEOPLE[n[0].i].name }),
            victory: !!g,
          });
        });
      });
    if (x.kind === 'leave')
      plane(1.1, () => {
        nameTag(x.i);
        on(x.i, { type: 'waitFor', text: t('out'), out: true });
        if (x.i !== SELF) {
          speech(x.i, t('says.out'), 1600);
          figures[x.i].mood = -1;
          figures[x.i].gone = true;
        }
      });
    if (x.kind === 'handDone')
      plane(0.2, () => {
        readout = table.player.map((s) => s.chips);
        playSound(table.newHand());
      });
    if (x.kind === 'over')
      plane(0.4, () => {
        phase = 'over';
        if (x.victory) api.highscore?.(1, true);
        if (alone())
          call(x.victory ? t('win.table') : t('win.youAreOut'), x.victory ? t('win.allYours') : t('win.again'), 5000);
        else
          call(
            x.winner < 0
              ? t('win.bank')
              : t('win.nameTable', { name: x.winner === SELF ? hostName() : PEOPLE[x.winner].name }),
            t('win.again'),
            5000,
          );
        api.playSound(x.victory ? 'record' : 'over');
        api.haptics(x.victory ? 'smashHit' : 'nope');
        seat.forEach((_, i) =>
          on(i, { type: 'over', victory: x.winner === i || (i === SELF && x.victory), guest: i !== SELF }),
        );
      });
    if (x.kind === 'tug') {
      if (seat[x.i])
        plane(0, () => {
          if (!seat[x.i]) return computer(x.i);
          onTurn(x.i);
          state.tempo = 1;
          waiting = true;
          sense(x.i, 'strong');
          tellTurn(x.i);
        });
      else {
        plane(0.4 + random() * 0.65, () => onTurn(x.i));
        plane(0, () => computer(x.i));
      }
    }
  }
}
const computer = (i) => {
  waiting = false;
  playSound(
    table.handle(i, ...ponder(table, i, STAFF[i].courage === undefined ? { courage: 0.5, relaxed: 0.5 } : STAFF[i])),
  );
};
function tellTurn(i) {
  const s = table.player[i];
  on(i, {
    type: 'tug',
    ...table.optionList(i),
    pot: table.pot,
    chips: s.chips,
    stake: s.stake,
    blind: table.blind,
    upright: table.upright,
    text: handLabel(i),
  });
}
function plane0(towards, act) {
  rideTo(0.001, () => {}, { towards, finished: act });
}
let waiting = false;
function newGame() {
  steps.length = 0;
  ongoing.length = 0;
  state.next = state.timer + 0.5;
  phase = 'playing';
  waiting = false;
  putDown();
  changeOutfit();
  table = new Table(
    PEOPLE.map((l) => l.name),
    { humans: seat.flatMap((s, i) => (s ? [i] : [])) },
  );
  readout = table.player.map((s) => s.chips);
  placed = [0, 0, 0, 0];
  stake.forEach((g, i) => {
    tidyUp(g);
    stake[i] = null;
    $bet[i].classList.remove('isOn');
  });
  figures.forEach((f) => {
    if (f) f.gone = false;
  });
  playSound(table.newHand());
}

/* ---------- Picture ---------- */
function frameLoop(dt) {
  dt *= state.tempo;
  state.timer += dt;
  if (state.timer >= state.next && steps.length) {
    const s = steps.shift();
    state.next = state.timer + s.pause;
    s.act();
  }
  for (let i = ongoing.length - 1; i >= 0; i--) {
    const l = ongoing[i],
      t = (state.timer - l.from) / l.duration;
    if (t < 0) continue;
    l.act(softEdge(min(1, t)));
    if (t >= 1) {
      ongoing.splice(i, 1);
      l.finished?.();
    }
  }
  for (const e of $speech)
    if (e.until && state.timer > e.until) {
      e.classList.remove('isOn');
      e.until = 0;
    }
  figures.forEach((f, i) => {
    if (!f) return;
    if (f.guest) {
      f.guest.picture(dt);
      if (f.mood > 0.5 && !f.cheering) {
        f.cheering = true;
        f.guest.waveHand();
      }
      if (f.mood < 0.5) f.cheering = false;
      f.guest.hull.position.y = -1.18 - (f.gone ? 0.35 : 0);
      return;
    }
    f.t += dt;
    f.prior += (f.target - f.prior) * min(1, dt * 6);
    f.l = (f.l || 0) + (f.mood - (f.l || 0)) * min(1, dt * 5);
    f.blink -= dt;
    if (f.blink < 0) f.blink = 2 + random() * 3.5;
    const closed = f.blink < 0.12 ? 0.12 : 1,
      a = table.player[i];
    f.g.position.y = 0.1 + sin(f.t * 1.7) * 0.02 - (f.gone ? 0.5 : 0) + max(0, f.l) * Math.abs(sin(f.t * 7)) * 0.16;
    f.head.rotation.set(
      0.12 + f.prior * 0.12 - f.l * 0.1 + (a.folded && !f.gone ? 0.08 : 0),
      sin(f.t * 0.6 + i) * 0.16,
      sin(f.t * 0.9) * 0.03,
    );
    f.head.position.z = f.prior * 0.16;
    for (const o of f.eyeStyle) o.scale.y = 0.14 * closed;
    f.brows.forEach((b, q) => {
      b.rotation.z = (q ? -1 : 1) * (f.l < 0 ? f.l * 0.45 : 0.08);
      b.position.y = 0.32 + max(0, f.l) * 0.06;
    });
    f.mouth.rotation.z = f.l < -0.2 ? 0 : PI;
    f.mouth.position.y = PEOPLE[i].hairstyle === 'beard' ? -0.26 : f.l < -0.2 ? -0.36 : -0.24;
  });
  renderer.render(scene, camera);
}
const place = new T.Vector3(),
  spot = (e, x, y, z) => {
    place.set(x, y, z).project(camera);
    e.style.left = (place.x + 1) * 50 + '%';
    e.style.top = (1 - place.y) * 50 + '%';
  };
function onResize() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setPixelRatio(min(devicePixelRatio || 1, 1920 / w));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 1.7 ? 39 : 36;
  camera.position.set(0, 7.2, 9.7);
  camera.lookAt(0, 0.05, -0.35);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  [
    [-2.55, 0, 3.3],
    [-5.05, -0.4, 1.95],
    [2.75, 0.2, -3.65],
    [5.05, -0.4, 1.95],
  ].forEach((p, i) => spot($badge[i], ...p));
  [
    [-2.55, 0.45, 3.1],
    [-3.7, 2.1, -1.1],
    [-2.3, 1.05, -4.2],
    [3.7, 2.1, -1.1],
  ].forEach((p, i) => spot($speech[i], ...p));
  BLIND_BET.forEach(([x, z], i) => spot($bet[i], x, 0, z + 0.38));
  spot($topf, POT[0] + 1.35, 0, POT[1] - 0.05);
}
onResize();
renderer.compile(scene, camera);
newGame();
frameLoop(0.001);

export default {
  onResize,
  onFrame: frameLoop,
  onTap() {
    if (phase === 'over') newGame();
  },
  onMessage(m, from = 'self') {
    const i = seat.indexOf(from);
    if (m.type === 'again' && phase === 'over' && from === 'self') newGame();
    if (i < 0) return;
    if (
      m.type === 'actionFor' &&
      waiting &&
      table.onTurn === i &&
      ['foldHand', 'callBet', 'raiseBet'].includes(m.what)
    ) {
      waiting = false;
      playSound(table.handle(i, m.what, Number(m.betAmount) || 0));
    }
    if (m.type === 'hello') {
      const k = table.player[i].cards;
      if (k.length && !table.player[i].folded) on(i, { type: 'cards', cards: k, text: handLabel(i) });
      if (waiting && table.onTurn === i) tellTurn(i);
    } // comes back after a lost connection
  },
  // New friends sit down immediately before the first decision, otherwise in the next game. Whoever leaves for good is replaced by the computer.
  onPlayers() {
    const here = new Set((api.players?.() ?? []).map((s) => s.id));
    seat.forEach((s, i) => {
      if (s && s !== 'self' && !here.has(s)) {
        delete seat[i];
        table.humans.delete(i);
        if (waiting && table.onTurn === i) computer(i);
      }
    });
    if (
      table.nr === 1 &&
      !table.player.some((s) => s.hasActed) &&
      !table.plank.length &&
      (api.players?.() ?? []).some((s) => !s.gone && !seat.includes(s.id))
    )
      newGame();
  },
  dispose() {
    figures.forEach((f) => f?.guest?.freeSpot());
    scene.traverse((o) => {
      o.geometry?.dispose();
      for (const x of [o.material].flat()) {
        x?.map?.dispose();
        x?.dispose?.();
      }
    });
    renderer.dispose();
    renderer.forceContextLoss();
    stage.innerHTML = '';
  },
  _debug: {
    seat: seat,
    get table() {
      return table;
    },
    get phase() {
      return phase;
    },
    get waiting() {
      return waiting;
    },
    get readout() {
      return readout;
    },
    resample(x) {
      state.tempo = x;
    },
    ponder,
    canvas: renderer.domElement,
    PEOPLE,
  },
};
