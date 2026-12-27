// The state of the match and the settings that all parts share.
import { t } from '@console/i18n';
import { api } from '@console/game';
import { clamp } from './graphics.js';
import { Director } from './director.js';
import { Score } from './rules.js';
import { AimScale, FREE, FREE_TIMED, LEVELS } from './shot.js';
import { receiver } from './players.js';

/* ---------- Game ----------
   Game time T in seconds (runs slower in slow motion).
   A shot is a fixed curve: hit, bounce, hitting point.
   What happens is decided by the director (director.js). */
export const GRAVITY = 9.8;
// What the game has learned about your swing stays stored in the browser.
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem('tennis.learned') || '{}');
} catch {}

// How late swings arrive depends on the TV, so it is remembered for each one. A TV that is not known yet starts with the last value.
let delays = {},
  tv = api.tv || '';
try {
  delays = JSON.parse(localStorage.getItem('tennis.delays')) || {};
} catch {}
const startDelay = () => clamp(Number(delays[tv] ?? saved.learned ?? 90) || 0, 0, 260);
export function useTv(name) {
  if (name === tv) return;
  remember();
  tv = name;
  for (const L of learning.values())
    Object.assign(L, { learned: startDelay(), timings: [], since: 0, raws: [], habit: 0 });
}

export const game = {
  get pts() {
    return game.score.pts;
  },
  set pts(v) {
    game.score.pts = v;
  },
  get gamesWon() {
    return game.score.gamesWon;
  },
  set gamesWon(v) {
    game.score.gamesWon = v;
  },
  T: 0,
  state: 'wait',
  shot: null,
  rally: 0,
  queued: null,
  tried: null,
  warm: 0,
  rate: 1,
  slow: 1,
  kick: 0,
  shake: 0,
  next: 0,
  replay: 0,
  serveBy: 1,
  firstOne: 1,
  serve: null,
  isOver: false,
  me: null, // the figure in front that takes the ball
  foe: null,
  hit: null, // last own hit
  cheer: 0, // how loud the crowd is, 0..1
  gameBreak: null, // set during the break between two games, for the music
  musicFresh: false,
  intro: null,
  score: new Score(), // points, games and who serves, see rules.js
  // Warmed up once is enough forever (until the next calibration). Whoever played before this flag existed counts as well.
  warmedUp: saved.warmedUp ?? Number.isFinite(saved.a),
  level: LEVELS.normal,
  warmUpHits: 10, // number of warm-up shots, more for two players
  rivals: 'normal', // strength in the menu, decides which rivals play
};
export const director = new Director();
export const aiming = new AimScale(saved);

export const remember = () => {
  const { learned: ms, since } = learned('self');
  saved.learned = Math.round(ms);
  try {
    if (tv && since >= 3) {
      delete delays[tv];
      delays = Object.fromEntries([...Object.entries(delays).slice(-19), [tv, saved.learned]]); // the last 20
      localStorage.setItem('tennis.delays', JSON.stringify(delays));
    }
    localStorage.setItem(
      'tennis.learned',
      JSON.stringify({ ...aiming.scoreState, warmedUp: game.warmedUp, learned: Math.round(learned('self').learned) }),
    );
  } catch {}
};
// How fast game time runs. 1 is natural, everything gets faster above it. It stays the same in long rallies.
export const tempo = 1,
  ringMode = 1;

export const delay = 0,
  autoCompensate = true;
// How late swings arrive is learned separately for every player. Guests start with the value of the host, they look at the
// same TV. Brand new: 90 ms, because AirPlay never arrives at once.
export const learning = new Map(),
  learned = (id) => {
    if (!learning.has(id))
      learning.set(id, {
        learned: id === 'self' ? startDelay() : learned('self').learned,
        timings: [],
        since: 0, // swings on this TV
        raws: [],
        habit: 0, // ms, see compensation in swing.js
        n: 0,
        target: id === 'self' ? aiming : new AimScale(),
      });
    return learning.get(id);
  };
export const current = () => learned((game.shot && receiver(game.shot)?.player) || 'self');

// Swings within this range count (real seconds). What the ball does then is in shot.js.
// Measured at the fastest point of the swing, that is where the racket hits the ball.
export const EARLY = 0.36,
  LATE = 0.25,
  PULLS = 0.46; // PULLS: a swing that has started may need this long to reach the hitting point
export const timingWindow = () => game.level.win * pressureFactor(),
  byTiming = () => setup.aimMode === 'time',
  freeWindow = () => (byTiming() ? FREE_TIMED : FREE),
  greenWindow = () => freeWindow() * timingWindow();
const pressureFactor = () => game.shot?.tight ?? 1;

/* ---------- Settings from the menu ---------- */
export const MODES = { '1-1': [1, 1], '2-2': [2, 2] },
  DIFFICULTIES = { relaxed: t('skills.relaxed'), normal: t('skills.normal'), proLevel: t('skills.proLevel') };
export const VENUES = ['stadium', 'beach'],
  onBeach = () => setup.venue === 'beach';
export const setup = {
    venue: 'stadium',
    mode: '2-2',
    aimMode: 'time',
    skill: 'normal',
    matchLength: 1,
    seats: { n1: null, f0: null, f1: null },
    cast: { n1: 'p1', f0: 'r0', f1: 'r1' },
  },
  menu = { open: false, headline: '' }; // seats: id or null for the computer. cast: which computer player stands there (see looks)
try {
  const g = JSON.parse(localStorage.getItem('tennis.menu')) || {};
  if (VENUES.includes(g.venue)) setup.venue = g.venue;
  if (MODES[g.mode] && g.v === 2) setup.mode = g.mode; // before version 2 doubles were something else, so everybody sees them once
  if (DIFFICULTIES[g.skill]) setup.skill = g.skill;
  if ([1, 2].includes(g.matchLength)) setup.matchLength = g.matchLength;
} catch {}
