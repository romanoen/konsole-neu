// Mood in the stadium, sounds and music. The phone plays all sound, this only says what and how loud.
import { api } from '@console/game';
import { $ } from './ui.js';
import { game, menu, setup } from './state.js';
import { matchPoint } from './hud.js';

// The phone makes the sounds. When mirroring they come out of the TV.
export const sounds = new Proxy(
  {},
  {
    get:
      (_, name) =>
      (...a) =>
        api.playSound('game', { name, a }),
  },
);

/* ---------- Mood in the stadium ----------
   blue and red are the two groups of fans (blue supports NEAR, red FAR), cheer is for everybody. graphics.js turns it into motion and
   light, the phone into sound. */
const ambience = {
  cheer: 0,
  blue: 0,
  red: 0,
  beatLoop: -1,
  wave: -1,
  sea: 0,
  show: 0,
  tint: 0x4a90ff,
  claps: 0,
  until: 0,
  nextOnes: 0,
  hears: 0,
};
export const cheerFor = (near, k) => {
  const q = near ? 'blue' : 'red';
  ambience[q] = Math.max(ambience[q], k);
};
export const mexicanWave = () => {
  if (ambience.wave < 0) ambience.wave = -0.1;
};
export function claps(n) {
  ambience.claps = performance.now() + 60;
  ambience.until = ambience.claps + n * 420;
  sounds.clapping(n, 0.42);
} // the stadium claps in time
export function feel(dt) {
  const st = ambience,
    now = performance.now(),
    s = game.shot,
    winner = game.celebration && game.celebration.p.near,
    playing = game.state === 'play',
    toss = playing && s && (s.type === 'holding' || s.type === 'toss');
  st.cheer = game.cheer;
  for (const q of ['blue', 'red']) st[q] = Math.max(0, st[q] - dt * 0.45);
  if (game.celebration) {
    cheerFor(winner, 1);
    st.tint = winner ? 0x3f86ff : 0xff3a4a;
  } else st.tint = 0x4a90ff;
  if (st.wave > -1) {
    st.wave += dt / 2.7;
    if (st.wave > 1.12) st.wave = -1;
  }
  st.beatLoop = now > st.claps && now < st.until ? (now - st.claps) / 420 : -1;
  st.sea = game.celebration || game.intro?.darkness || (playing && matchPoint()) ? 1 : 0;
  st.show = menu.open || game.celebration || game.flight ? 1 : 0;
  if (menu.open && !game.intro && now > st.nextOnes) {
    st.nextOnes = now + 9000;
    mexicanWave();
  }
  // Before the serve it gets quiet, during a long rally more and more restless
  if ((now > st.hears && game.state !== 'wait') || (menu.open && now > st.hears)) {
    st.hears = now + 450;
    sounds.audience(
      menu.open ? (game.intro ? 0.5 : 0.22) : toss ? 0.16 : playing ? Math.min(0.95, 0.3 + 0.06 * game.rally) : 0.6,
      setup.venue,
    );
  }
  music(now);
  return st;
}

/* ---------- Music ----------
   Loud in the intro and when celebrating, softer and duller in the menu, from the start in the break between two games, off during rallies. */
const soundsLike = { what: '', T: 0 };
function music(now) {
  const f = game.celebration,
    winsNow = f ? now - f.T : 0;
  let m = [0, 1, 2.2]; // level, brightness, transition in s
  if (game.intro) m = [game.intro.music ? 1 : 0, 1, 0.3];
  else if (!$('calibration').hidden) m = [menu.open ? 0.14 : 0, 0.3, 0.6];
  else if (menu.open) m = [menu.headline ? 0.85 : 0.75, menu.headline ? 0.9 : 0.75, 1.4];
  else if (game.state === 'pause' && game.isOver)
    m = game.won ? [winsNow > 700 || !f ? 1 : 0, 1, 0.3] : [winsNow > 1200 || !f ? 0.4 : 0, 0.3, 1];
  else if (game.state === 'pause' && game.gameBreak)
    m = now > game.gameBreak.from && now < game.gameBreak.until ? [0.9, 1, 0.3] : [0, 1, 1.1];
  const on = m[0] > 0,
    previous = soundsLike.isOn;
  if (on && !previous && !menu.open) game.musicFresh = true;
  soundsLike.isOn = on;
  const what = m.join();
  if (what === soundsLike.what && !game.musicFresh && now - soundsLike.T < 500) return;
  soundsLike.what = what;
  soundsLike.T = now;
  sounds.music(m[0], m[1], game.musicFresh && on, m[2]);
  if (on) game.musicFresh = false;
}
