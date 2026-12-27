// The menu of the game: settings, seats and starting a match. menu.js draws it.
import { t } from '@console/i18n';
import { api } from '@console/game';
import { Athlete, board, movable, portrait, setVenue, warmUp } from './graphics.js';
import { looks } from './figures/types.js';
import { Score } from './rules.js';
import { Menu } from './menu.js';
import { LEVELS } from './shot.js';
import { $ } from './ui.js';
import { cheerFor, sounds } from './atmosphere.js';
import {
  FAR_TEAM,
  NEAR_TEAM,
  Z_FOE,
  Z_ME,
  duel,
  everyone,
  human,
  humans,
  removeFigure,
  roster,
  setLineup,
  shareFigures,
  updateNameTag,
  who,
} from './players.js';
import { bigScore, card, drawScore, tag } from './hud.js';
import { poses } from './movement.js';
import { DIFFICULTIES, MODES, VENUES, game, learned, menu, onBeach, setup } from './state.js';
import { endPoint } from './points.js';
import { turn } from './camera.js';
import { begin, guestDone, learners, ready } from './calibration.js';

// The sound changes with it: `audience` tells the phone several times per second where the game takes place
function showVenue() {
  setVenue(setup.venue);
  $('tennis').classList.toggle('beach', onBeach());
}
const seats = () => {
  const [n, f] = MODES[setup.mode];
  return [...(n > 1 ? ['n1'] : []), 'f0', ...(f > 1 ? ['f1'] : [])];
};
// lined up at the net while the menu is open
export function figureLooks(p) {
  const team = p.near ? NEAR_TEAM : FAR_TEAM,
    z = p.near ? 1 : -1;
  return menu.open
    ? [team.length > 1 ? p.homeX * 0.6 : 0, z * (team.length > 1 ? 3 + p.homeX : 2.3)]
    : [p.homeX * 2.2, p.near ? Z_ME : Z_FOE];
}
const guests = () =>
  roster()
    .filter((q) => q.id !== 'self' && !q.gone)
    .map((q) => q.id);
// Friends get a seat automatically: first as opponents, then as partners. The lineup stays, even when going from the pause back to the menu.
const knows = (api.tennis ||= { knows: new Set() }).knows;
if (api.tennis.seats) Object.assign(setup, { seats: api.tennis.seats, cast: api.tennis.cast });
else Object.assign(api.tennis, { seats: setup.seats, cast: setup.cast });
function fillSeats() {
  const here = guests(),
    P = setup.seats;
  for (const k in P) if (!here.includes(P[k]) || !seats().includes(k)) P[k] = null;
  for (const id of [...knows]) if (!here.includes(id)) knows.delete(id);
  for (const id of here) {
    if (knows.has(id) || Object.values(P).includes(id)) {
      knows.add(id);
      continue;
    }
    const free = ['f0', 'n1', 'f1'].find((k) => seats().includes(k) && !P[k]);
    if (free) {
      P[free] = id;
      knows.add(id);
    }
  }
  // every computer player only once
  const T = setup.cast,
    gone = new Set();
  for (const k of seats())
    if (!P[k]) {
      if (gone.has(T[k]))
        T[k] = (k[0] === 'n' ? ['p1', 'p0', 'r0', 'r1'] : ['r0', 'r1', 'p0', 'p1']).find((q) => !gone.has(q));
      gone.add(T[k]);
    }
}
function showMenu() {
  fillSeats();
  game.rivals = setup.skill;
  const [n, f] = MODES[setup.mode],
    P = setup.seats;
  setLineup({ near: ['self', P.n1].slice(0, n), distant: [P.f0, P.f1].slice(0, f) });
  const perKind = {},
    T = setup.cast,
    occupied = new Set(['self']);
  for (const [k, p] of seatsOf()) {
    const id = k === 'self' ? k : (P[k] ?? T[k]),
      w = p.player && who(p.player);
    occupied.add(id);
    perKind[k] = {
      id,
      name: w ? w.name : p.nickname,
      tint: w?.tint,
      picture: faces.get(p.blueprint) || lastTime.get(id + (w ? '' : game.rivals)),
    };
  }
  // whoever is not playing sits on the bench
  bench = [...guests(), 'r0', 'r1', 'p0', 'p1']
    .filter((id) => !occupied.has(id))
    .map((id) => {
      const w = who(id),
        o = looks(true, 1, w, game.rivals, w ? undefined : id);
      return { id, o, blueprint: 'bench' + JSON.stringify(o), name: w ? w.name : o.name, tint: w?.tint };
    });
  for (const q of bench) q.picture = faces.get(q.blueprint) || lastTime.get(q.id + (who(q.id) ? '' : game.rivals));
  $('menuHint').textContent = '';
  choice.showAll({
    venue: setup.venue,
    mode: setup.mode,
    skill: setup.skill,
    matchLength: setup.matchLength,
    headline: menu.headline,
    seats: perKind,
    bench,
    computer: everyone.some((p) => !p.player),
  });
  for (const id of guests()) tellRole(id);
}
export function tellRole(id) {
  const p = everyone.find((q) => q.player === id && !q.second),
    withOthers = p && (p.near ? NEAR_TEAM : FAR_TEAM).find((q) => q !== p);
  api.sendToPhone(
    {
      type: 'role',
      menu: menu.open,
      joined: !!p,
      near: !!p?.near,
      partner: withOthers ? withOthers.name : '',
      playsBoth: !!withOthers && (withOthers.second || !withOthers.player),
    },
    id,
  );
}
const seatsOf = () =>
  [
    ['self', NEAR_TEAM[0]],
    ['n1', NEAR_TEAM[1]],
    ['f0', FAR_TEAM[0]],
    ['f1', FAR_TEAM[1]],
  ].filter(([, p]) => p);
// Faces for the panel: photographed from the figures themselves, each only once. Runs shortly before drawing, at most one per frame.
const faces = new Map(),
  lastTime = new Map();
let bench = [],
  calm = 0;
export function switchLight() {
  if (!game.intro && calm-- > 0) return;
  const remember = (id, blueprint, url) => {
    calm = 5;
    faces.set(blueprint, url);
    lastTime.set(id + (who(id) ? '' : game.rivals), url);
    if (faces.size > 40) faces.delete(faces.keys().next().value);
    choice.images(id, url);
  };
  const [k, p] = seatsOf().find(([, q]) => !faces.has(q.blueprint)) || [];
  if (p) {
    if (!p.readySet) return void (p.readySet = true);
    return remember(
      k === 'self' ? k : (setup.seats[k] ?? setup.cast[k]),
      p.blueprint,
      portrait(p, p.near ? 0x2a6fe8 : 0xc22a44),
    );
  } // it needs to have a pose once first
  // Whoever sits on the bench is not on the court: build briefly, take a photo, remove again
  const q = bench.find((e) => !faces.has(e.blueprint));
  if (!q) return;
  const f = new Athlete(movable, q.o);
  f.nameTag = { remove() {} };
  f.animate(0.016, { lean: 0, run: 0, kind: null, e: 0, T: 0, ball: new THREE.Vector3(0, 1.6, -8), near: 0 });
  const url = portrait(f, 0x5a74b5);
  removeFigure(f);
  remember(q.id, q.blueprint, url);
}
export const choice = new Menu({ $, emit: (m) => api.sendToPhone(m) });
// The ball comes flying from the phone, the match starts at the impact
let inFlight = false;
export function sendOff(extra) {
  if (!menu.open || inFlight) return;
  game.intro?.ending();
  inFlight = true;
  choice.fly(() => {
    inFlight = false;
    api.haptics('swingHit', 1);
    game.shake = Math.max(game.shake, 0.5);
    startMatch(extra);
    if (afterMatch) {
      afterMatch = false;
      onRoster();
    }
  });
}
let afterMatch = false;
export function openMenu(title = '') {
  poses.clear();
  Object.assign(game, {
    state: 'wait',
    shot: null,
    queued: null,
    isOver: false,
    pts: [0, 0],
    gamesWon: [0, 0],
    slow: 1,
  });
  clearTimeout(endPoint.t);
  clearTimeout(bigScore.a);
  $('large').classList.remove('isOn');
  Object.assign(menu, { open: true, headline: title });
  $('tennis').classList.add('inMenu');
  $('menu').hidden = false;
  $('calibration').hidden = true;
  tag(t('title'));
  board(t('titleLarge'));
  showMenu();
  game.celebration = null;
  game.serve = null;
  game.score.attempt = 1;
  for (const p of everyone) {
    const [x, z] = figureLooks(p);
    p.g.position.set(x, 0, z);
    p.act = null;
    p.mood = null;
    turn(p, p.near ? 0 : Math.PI);
  }
}
export function chooseItem(m) {
  if (!menu.open) return;
  game.intro?.ending();
  menu.headline = '';
  if (VENUES.includes(m.venue) && m.venue !== setup.venue) {
    setup.venue = m.venue;
    showVenue();
  }
  if (MODES[m.mode]) {
    setup.mode = m.mode;
    knows.clear();
  }
  if (DIFFICULTIES[m.skill]) setup.skill = m.skill;
  if ([1, 2].includes(m.matchLength)) setup.matchLength = m.matchLength;
  // A face was tapped: the next one gets a turn, from the bench or a friend who stands elsewhere
  if (m.goOn && seats().includes(m.goOn)) {
    const P = setup.seats,
      T = setup.cast,
      k = m.goOn,
      previous = P[k] ?? T[k],
      serveUp = new Map(seats().map((q) => [P[q] ?? T[q], q])),
      l = [...guests(), 'r0', 'r1', 'p0', 'p1'].filter(
        (id) => id === previous || !serveUp.has(id) || guests().includes(id),
      ),
      id = l[(l.indexOf(previous) + 1) % l.length];
    if (id !== previous) m = { swap: [k, serveUp.get(id) || 'b:' + id] };
  }
  // Swap two faces: seats (self, n1, f0, f1) or from the bench (b:id)
  if (m.swap) {
    const P = setup.seats,
      T = setup.cast,
      whom = (k) => (k.startsWith('b:') ? k.slice(2) : (P[k] ?? T[k])),
      put = (k, id) => {
        if (k.startsWith('b:')) return;
        if (guests().includes(id)) P[k] = id;
        else {
          P[k] = null;
          T[k] = id;
        }
      };
    let [a, b] = m.swap;
    for (const id of guests()) knows.add(id);
    // The host always stands on the left. If dragged to the opponents, the other opponent joins them instead: that gives the same teams.
    if (a === 'self' || b === 'self') {
      const k = a === 'self' ? b : a;
      if (k[0] !== 'f' || setup.mode !== '2-2') return showMenu();
      a = 'n1';
      b = k === 'f0' ? 'f1' : 'f0';
    }
    const x = whom(a),
      y = whom(b);
    put(a, y);
    put(b, x);
  }
  try {
    localStorage.setItem(
      'tennis.menu',
      JSON.stringify({
        venue: setup.venue,
        mode: setup.mode,
        skill: setup.skill,
        matchLength: setup.matchLength,
        v: 2,
      }),
    );
  } catch {}
  showMenu();
}
function startMatch(extra = false) {
  if (!menu.open) return;
  game.intro?.ending();
  menu.open = false;
  card(t('versus'), 1900, 450);
  game.gameBreak = null;
  game.hasRun = false;
  game.flight = performance.now();
  game.cheer = 1.1;
  cheerFor(true, 1.6);
  cheerFor(false, 1.6);
  sounds.cheer(1);
  ready.clear();
  $('menu').hidden = true;
  $('tennis').classList.remove('inMenu');
  game.level = LEVELS[setup.skill];
  shareFigures();
  for (const p of everyone) {
    const [x, z] = figureLooks(p);
    p.g.position.set(x, 0, z);
    p.charge = 0;
  }
  // Warm-up only if the game does not know somebody yet or somebody pressed the button for it (extra)
  game.firstOne = duel() ? game.firstOne ^ 1 : 0;
  game.opened = false;
  game.score = new Score({ matchLength: setup.matchLength, firstOne: game.firstOne });
  game.celebration = null;
  for (const p of everyone) p.mood = null; // against the computer you always start, among friends it alternates
  game.warmUpHits = duel() ? 14 : 10;
  game.warm =
    extra || humans().some((p) => (p.player === 'self' ? !game.warmedUp : learned(p.player).n < 3))
      ? 0
      : game.warmUpHits;
  game.warmDone = false;
  drawScore();
  for (const id of guests()) tellRole(id);
}
// Somebody joins or leaves. In the middle of a match their teammate or the computer takes over the figure.
export function onRoster() {
  for (const id of [...learners.keys()]) if (!guests().includes(id)) guestDone(id);
  if (inFlight) return void (afterMatch = true);
  if (menu.open) return showMenu();
  for (const p of everyone) {
    if (p.player && !p.second && !who(p.player)) p.player = null;
  }
  shareFigures();
  if (game.shot && game.shot.dir < 0) game.shot.waiting = human(game.foe) && !game.shot.winner;
  for (const id of guests()) tellRole(id);
  begin();
}
showVenue();
setLineup({ near: ['self'], distant: [null] });
warmUp();
