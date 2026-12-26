// Haunted on the phone: it is the ghost's hand. Point, turn the wrist, hold it to the ear, the whole screen is the grab button.
// For the host all sound comes from the TV, for guests their own phone plays along.
// The browser has no motion sensor: there one finger moves the hand, the other one grabs.
import { t } from '@console/i18n';
import { stage, api } from '@console/game';
import { decodeBase64, loadAudioPack } from '@console/audio';
const K = Math.PI / 180,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const finger = !!api.guest && !api.app;
stage.innerHTML = `<style>
    #panel .ghost { position: relative; flex: 1; min-height: 0; border-radius: 34px; background: #050608; color: #d9dde2; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; font-family: Georgia, "Times New Roman", serif; --c: #9fd8ff; touch-action: none; }
    #panel .embers { position: absolute; inset: 0; background: radial-gradient(circle at var(--x, 50%) var(--y, 60%), var(--c), transparent 46%); opacity: 0; transition: opacity .25s; } #panel .ghost.grabbing .embers { opacity: .34; }
    #panel .role { position: relative; padding: 0 26px 34px; text-align: center; transition: opacity 1.2s; pointer-events: none; } #panel .role h2 { margin: 0; font: 400 30px/1.15 Georgia, serif; color: var(--c); } #panel .role p { margin: .5em auto 0; max-width: 20em; font: 400 18px/1.4 Georgia, serif; color: #b4bbc2; }
    #panel .think { position: absolute; left: 26px; right: 26px; top: 20%; margin: 0; max-width: none; text-align: center; font: italic 23px/1.4 Georgia, serif; opacity: 0; transition: opacity 1s; pointer-events: none; }
    #panel .seat p { flex: 1 0 100%; max-width: none; min-height: 0; text-align: center; font: 400 17px/1.3 Georgia, serif; color: #b4bbc2; } #panel .seat { position: relative; display: flex; flex-wrap: wrap; gap: 8px; padding: 16px 16px 0; margin-bottom: auto; } #panel .seat button { flex: 1; min-height: 50px; border-radius: 16px; border: 1px solid #4a535c; } #panel .seat button.isOn { border-color: var(--c); color: var(--c); }
    #panel .ghost.ear > * { opacity: 0 !important; transition: none; }
    #panel .keysOf { display: grid; grid-template-columns: 1fr 2fr 1fr; gap: 10px; } #panel .keysOf button { min-height: 84px; border-radius: 26px; background: #ffffff1f; font-weight: 650; touch-action: none; } #panel .keysOf .grabBtn { background: var(--orange); color: var(--navy); font-size: 22px; } #panel .keysOf .listenBtn { grid-column: 1 / 4; min-height: 54px; } #panel .keysOf button.isOn { background: #fff; color: var(--navy); }</style>
    <div class="ghost"><div class="embers"></div><div class="seat" hidden><p>${t('seat.question')}</p><button data-s="-1">${t('seat.left')}</button><button data-s="0" class="isOn">${t('seat.centre')}</button><button data-s="1">${t('seat.right')}</button></div><p class="think"></p><div class="role"><h2>${t('title')}</h2><p>${t('waking')}</p></div></div>
    <div class="keysOf" hidden><button class="leftSide">${t('buttons.turnLeft')}</button><button class="grabBtn">${t('buttons.grab')}</button><button class="rightSide">${t('buttons.turnRight')}</button><button class="listenBtn">${t('buttons.listen')}</button></div>`;
const $ = (q) => stage.querySelector(q),
  ghost = $('.ghost'),
  role = $('.role'),
  think = $('.think');
$('.keysOf').hidden = !finger;
$('.seat').hidden = !api.guest;
let seat = 0,
  x = 0,
  y = 0,
  rol = 0,
  below = 0,
  depth = 0,
  ear = false,
  earSince = 0,
  prior = null,
  tBefore = 0,
  fx = 0,
  fy = 0,
  trail = [],
  nick0 = 0,
  wait = 0,
  last = 0,
  dead = false,
  roundTimer = 0,
  dTimer = 0;
const sendAll = (z) => {
    if (!dead) api.sendToTv({ type: 's', z });
  },
  hello = () => sendAll(['hello', seat]);
function condition(f) {
  const j = performance.now();
  if (!f && j - last < 14) return;
  last = j;
  sendAll(['s', +x.toFixed(4), +y.toFixed(4), +rol.toFixed(3), below, +depth.toFixed(3), ear ? 1 : 0]);
}
for (const b of stage.querySelectorAll('[data-s]'))
  b.onclick = () => {
    seat = +b.dataset.s;
    for (const o of stage.querySelectorAll('[data-s]')) o.classList.toggle('isOn', o === b);
    api.haptics('tick');
    hello();
  };

/* ---------- Sound, guests only ---------- */
let ac = null,
  champion = null,
  offset = 0,
  rtt = 1e9;
const buffers = {},
  ongoing = new Map(),
  ping = () => sendAll(['p', performance.now()]);
const beat = api.guest
  ? setInterval(() => {
      rtt *= 1.15;
      ping();
    }, 4000)
  : 0;
async function soundOn() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch {}
  ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  const k = ac.createDynamicsCompressor();
  k.threshold.value = -14;
  k.ratio.value = 6;
  k.connect(ac.destination);
  champion = ac.createGain();
  champion.connect(k);
  ac.resume();
  const pack = await loadAudioPack('haunted', 'effects');
  for (const [n, b] of Object.entries(pack)) {
    if (dead) return;
    try {
      buffers[n] = await ac.decodeAudioData(decodeBase64(b));
    } catch {}
  }
}
function playing(name, g, whenAt = 0, rate = 1, channel = 0, earSound = false) {
  const b = buffers[name];
  if (!b || !ac) return;
  if (ac.state !== 'running') ac.resume();
  let t = ac.currentTime,
    startAt = 0;
  if (whenAt) {
    const in_ = (whenAt - (performance.now() + offset)) / 1000 - (ac.outputLatency || 0.012);
    if (in_ > 0) t += in_;
    else startAt = -in_;
  }
  if (startAt >= b.duration) return;
  const s = ac.createBufferSource(),
    v = ac.createGain();
  s.buffer = b;
  s.playbackRate.value = rate;
  v.gain.value = g;
  s.connect(v);
  v.connect(champion);
  s.start(t, startAt * rate);
  if (channel) {
    ongoing.set(channel, { s, v, earSound });
    s.onended = () => ongoing.delete(channel);
  }
}
if (api.guest) soundOn().catch(() => {});

/* ---------- Vibration: patterns of the game mapped to the levels of the console ---------- */
const shake = (m) =>
  api.haptics(
    Array.isArray(m)
      ? m[0] > 150
        ? 'bomb'
        : m[2] > 85
          ? 'poor'
          : 'good'
      : m > 40
        ? 'strong'
        : m > 15
          ? 'swingHit'
          : 'tick',
    0.7,
  );
function receive(m) {
  if (m[0] === 'P') {
    const j = performance.now(),
      r = j - m[1];
    if (r < rtt) {
      rtt = r;
      offset = m[2] + r / 2 - j;
    }
  }
  if (m[0] === 'role') {
    ghost.style.setProperty('--c', m[1]);
    // m[2]: the powers of this ghost. Without a motion sensor (finger) the instructions are different
    const all = m[2].length === 4,
      how = finger ? 'drag' : 'hold',
      roles = all ? ['all'] : m[2];
    role.children[0].textContent = roles.map((r) => t(`roles.${r}.name`)).join(t('and'));
    role.children[1].textContent = [
      ...(finger ? [t('dragHint')] : []),
      ...roles.map((r) => t(`roles.${r}.${how}`)),
      ...(all ? [] : [t(`listen.${how}`)]),
    ].join(' ');
    role.style.opacity = 1;
    phase(m[3]);
  }
  if (m[0] === 'phase') phase(m[1]);
  if (m[0] === 'a' && (!ear || m[6])) playing(m[1], m[2], m[3], m[4], m[5], m[6]);
  if (m[0] === 'g') for (const [k, g] of m[1]) ongoing.get(k)?.v.gain.setTargetAtTime(g, ac.currentTime, 0.06);
  if (m[0] === 'v') {
    shake(m[1]);
    if (m[2] && !ear && api.guest) playing(m[2], m[3] || 0.15, 0, m[4] || 1);
  }
  if (m[0] === 'think') {
    think.textContent = t('thought', { text: m[1] });
    if (finger) {
      think.style.opacity = 0.85;
      clearTimeout(dTimer);
      dTimer = setTimeout(() => {
        think.style.opacity = 0;
      }, 6000);
    }
  }
}
// During the game the text disappears after a while: eyes on the TV
function phase(p) {
  clearTimeout(roundTimer);
  $('.seat').hidden = !api.guest || p === 'playing' || p === 'towards';
  if (p === 'playing')
    roundTimer = setTimeout(() => {
      role.style.opacity = 0;
    }, 9000);
  else role.style.opacity = 1;
}

/* ---------- Pointing: relative, slow is fine, fast is far. Drift disappears by itself at the edge of the screen. ---------- */
function pose(d) {
  const j = performance.now(),
    dt = clamp(d[15] - tBefore, 0.004, 0.1);
  tBefore = d[15];
  const yawDeg = Math.atan2(d[3], d[4]) / K,
    nick = Math.asin(clamp(d[5], -1, 1)) / K;
  rol = Math.atan2(-d[2], d[8]);
  // To the ear: the phone is upright. A short hold time, so pointing up does not trigger it.
  const steep = nick > (ear ? 42 : 56);
  if (steep !== ear) {
    earSince += dt;
    if (earSince > 0.22) {
      ear = steep;
      earSince = 0;
      if (ear) {
        const a = trail.find((s) => s[0] > j - 1100 && Math.abs(s[3] - nick) > 22) || trail[0];
        if (a) [, x, y, nick0] = a;
      } else wait = j + 1300;
      earSwitch();
    }
  } else earSince = 0;
  if (!ear) {
    trail.push([j, x, y, nick]);
    while (trail.length && trail[0][0] < j - 1100) trail.shift();
  }
  if (wait && (j > wait || Math.abs(nick - nick0) < 7)) wait = 0;
  if (prior && !ear && !wait && nick < 56) {
    let dg = yawDeg - prior[0];
    if (dg > 180) dg -= 360;
    if (dg < -180) dg += 360;
    const dn = nick - prior[1],
      v = Math.hypot(dg, dn) / dt,
      k = 1 - Math.exp(-dt * (14 + v * 1.1));
    fx += dg;
    fy += dn;
    const mx = fx * k,
      my = fy * k;
    fx -= mx;
    fy -= my;
    const u = clamp((v - 6) / 70, 0, 1),
      distance = (0.72 + 0.75 * u * u * (3 - 2 * u)) / 19;
    x = clamp(x + mx * distance, -1, 1);
    y = clamp(y + (my * distance * 16) / 9, -1, 1);
  }
  prior = [yawDeg, nick];
  condition();
}
function earSwitch() {
  ghost.classList.toggle('ear', ear);
  if (ac) champion.gain.setTargetAtTime(ear ? 0.3 : 1, ac.currentTime, 0.02); // much quieter at the ear
  for (const o of ongoing.values())
    if (ear ? !o.earSound : o.earSound)
      try {
        o.v.gain.setTargetAtTime(0, ac.currentTime, 0.06);
        o.s.stop(ac.currentTime + 0.3);
      } catch {}
  if (!finger) {
    if (ear) think.textContent = '';
    else if (think.textContent) {
      think.style.opacity = 0.8;
      clearTimeout(dTimer);
      dTimer = setTimeout(() => {
        think.style.opacity = 0;
      }, 5000);
    }
  }
  condition(true);
}

/* ---------- Thumb ---------- */
let nr = null,
  x0 = 0,
  y0 = 0,
  onTap = 0;
const embers = (e) => {
  const r = ghost.getBoundingClientRect();
  ghost.style.setProperty('--x', e.clientX - r.left + 'px');
  ghost.style.setProperty('--y', e.clientY - r.top + 'px');
};
const center = () => {
    x = y = 0;
    fx = fy = 0;
    condition(true);
  },
  packUp = (on) => {
    below = on ? 1 : 0;
    if (on) depth = 0;
    ghost.classList.toggle('grabbing', !!on);
    $('.grabBtn').classList.toggle('isOn', !!on);
    if (ac && ac.state !== 'running') ac.resume();
    condition(true);
  };
ghost.addEventListener('pointerdown', (e) => {
  if (nr !== null || e.target.closest('button')) return;
  e.preventDefault();
  nr = e.pointerId;
  try {
    ghost.setPointerCapture(nr);
  } catch {}
  const j = performance.now();
  if (j - onTap < 300) {
    center();
    api.haptics('jolt', 0.6);
  }
  onTap = j;
  x0 = e.clientX;
  y0 = e.clientY;
  embers(e);
  if (!finger) packUp(true);
  else if (ac?.state !== 'running') ac?.resume();
});
ghost.addEventListener('pointermove', (e) => {
  if (e.pointerId !== nr) return;
  const r = ghost.getBoundingClientRect();
  if (finger) {
    x = clamp(x + ((e.clientX - x0) / r.width) * 2.4, -1, 1);
    y = clamp(y - ((e.clientY - y0) / r.height) * 2.4, -1, 1);
    x0 = e.clientX;
    y0 = e.clientY;
  } else depth = ((y0 - e.clientY) / innerHeight) * 2.4;
  embers(e);
  condition();
});
const start = (e) => {
  if (e.pointerId !== nr) return;
  nr = null;
  if (!finger) packUp(false);
};
ghost.addEventListener('pointerup', start);
ghost.addEventListener('pointercancel', start);
const holdBall = (q, on, out) => {
  const b = $(q);
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    on();
  });
  for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, out);
};
let turn = 0;
const turnTimer = finger
  ? setInterval(() => {
      if (turn) {
        rol += turn * 0.06;
        condition(true);
      }
    }, 30)
  : 0;
holdBall(
  '.grabBtn',
  () => packUp(true),
  () => packUp(false),
);
holdBall(
  '.leftSide',
  () => {
    turn = -1;
  },
  () => {
    turn = 0;
  },
);
holdBall(
  '.rightSide',
  () => {
    turn = 1;
  },
  () => {
    turn = 0;
  },
);
holdBall(
  '.listenBtn',
  () => {
    ear = true;
    earSwitch();
    ghost.classList.remove('ear');
    $('.listenBtn').classList.add('isOn');
  },
  () => {
    ear = false;
    earSwitch();
    $('.listenBtn').classList.remove('isOn');
  },
);
const here = () => {
  hello();
  if (api.guest) for (let i = 0; i < 6; i++) setTimeout(ping, i * 180);
};
here();

export default {
  onMotion(d) {
    if (!finger) pose(d);
  },
  onRecenter: center,
  onMessage(m) {
    if (m.type === 'here') here();
    if (m.type === 't') receive(m.z);
  },
  dispose() {
    dead = true;
    clearInterval(beat);
    clearInterval(turnTimer);
    clearTimeout(roundTimer);
    clearTimeout(dTimer);
    ac?.close().catch(() => {});
    ac = null;
    stage.innerHTML = '';
  },
  _debug: {
    get scoreState() {
      return { x, y, rol, below, depthOf: depth, ear, buffers: Object.keys(buffers).length, sound: ac?.state, rtt };
    },
  },
};
